# Nexa

An AI document workspace. Upload documents, ask questions, and get answers that cite the exact passage.

## What's here

| Path              | Purpose                                                       |
| ----------------- | ------------------------------------------------------------- |
| `apps/web`        | Next.js 15 app (App Router, Tailwind CSS) and API routes      |
| `apps/worker`     | Background jobs with BullMQ                                   |
| `packages/db`     | Drizzle ORM schema, client and migrations                     |
| `packages/shared` | Zod schemas and shared types                                  |
| `design`          | Screen designs. Tokens live in `apps/web/src/app/globals.css` |

## Setup

You need Node.js 22.13 or later, pnpm 10 and Docker.

```bash
pnpm install
cp .env.example .env   # then set AUTH_SECRET, see the comment in the file
pnpm infra:up          # Postgres, Redis, MinIO and Mailpit
pnpm db:migrate
pnpm db:seed           # optional: demo@example.com with a "Demo workspace"
pnpm dev               # web and worker
```

If `pnpm db:migrate` cannot connect, wait a few seconds for Postgres to finish starting and retry.

- App: http://localhost:3000
- Health: http://localhost:3000/api/health returns 200 when Postgres and Redis are up, and 503 otherwise
- Email inbox: http://localhost:8025 catches every email sent locally
- MinIO console: http://localhost:9001 (log in with the `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` values)

With `pnpm dev` running, check the worker by sending it a job:

```bash
pnpm --filter @nexa/worker ping
```

Postgres uses host port 5433 so it does not clash with one already on 5432. To change it, update both `POSTGRES_PORT` and `DATABASE_URL` in `.env`.

## Signing in

Go to http://localhost:3000/app, enter any email address, and open the link that arrives at http://localhost:8025. To use the seeded data, sign in as `demo@example.com`. The first sign-in creates the user and their workspace together.

To enable Google, create an OAuth client at https://console.cloud.google.com/apis/credentials with the redirect URI `http://localhost:3000/api/auth/callback/google`, then set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

## Uploading documents

Uploads are at http://localhost:3000/app/upload. Files must be PDF, DOCX, TXT or MD, up to 50 MB and 500 pages. Scanned PDFs are not supported yet, because they contain no text.

Embeddings come from MongoDB's Voyage AI, which includes 200 million free tokens. To set it up:

1. Sign in at https://cloud.mongodb.com, open your organization, and choose Model API Keys under Services.
2. Create a key and leave the cloud provider and geography on "any".
3. Set `EMBEDDING_API_KEY` in `.env` and restart the worker.

A key from voyageai.com works too. For that, also set `EMBEDDING_API_URL=https://api.voyageai.com/v1`.

Without a payment method, the service allows 3 requests and 10,000 tokens a minute. It refuses single requests well below that, so the worker aims for 7,000 and a 30-page document takes about 6 minutes. Adding a payment method raises the limits and keeps the free tokens. Then set `EMBEDDING_REQUESTS_PER_MINUTE=2000` and `EMBEDDING_TOKENS_PER_MINUTE=8000000`.

Processing a document sends its text to MongoDB, which can use it to improve its models. You can manage that in your MongoDB organization settings.

1. `POST /api/documents` creates the document and returns a presigned URL. The browser sends the file straight to storage.
2. `POST /api/documents/[id]/complete` checks that the file arrived, then queues an `ingest` job. Retry uses the same route.
3. The worker (`apps/worker/src/ingest`) parses, chunks and embeds the file, and publishes each status on Redis.
4. `GET /api/documents/[id]/events` streams those statuses to the browser.

In production, the storage bucket needs a CORS rule that allows `PUT` with a `Content-Type` header from the app's address. MinIO allows this by default.

## Search

`search(workspaceId, question, { documentIds, k })` in `apps/web/lib/retrieval` finds the passages an answer may use. It takes the 30 closest chunks by meaning and the 30 best by keyword, and merges them with Reciprocal Rank Fusion. Question embeddings are cached in Redis for 24 hours.

To see what it finds, run `pnpm dev`, sign in, and open:

```
http://localhost:3000/api/debug/search?q=how much notice must the tenant give
```

Add `&k=20` for more results, or `&documentId=...` to search one document. The route answers 404 outside development.

## Chat

Chat uses Gemini. Create a free key at https://aistudio.google.com/apikey and set `LLM_API_KEY` in `.env`. `CHAT_MODEL` is optional.

`POST /api/chat` takes `{ question, documentId, conversationId? }` and streams the events in `packages/shared/src/chat.ts`:

1. It counts the question against the limit of 30 per user in 10 minutes, then runs the search on that document.
2. Gemini gets the numbered passages and the last 6 messages, and may answer only from the passages.
3. When the answer ends, or the user presses Stop, markers without a matching passage are removed. The question and answer are saved with one citation per marker. Quotes are copied from the document, never written by the model.

Each question sends those passages to Google and the question to the embedding service. On Gemini's free tier, Google may use the data to improve its products.

## Viewer

Clicking a citation scrolls the document to the passage and marks it. Escape clears it. The code is in `apps/web/components/viewer`.

- PDFs are drawn with react-pdf, and only the pages near the screen exist at any time. The viewer reads them from `GET /api/documents/[id]/file`, which checks access and supports partial downloads.
- The quoted words are found through the character offsets saved with the citation. The worker and the viewer share `packages/shared/src/page-text.ts` for this, so `pdfjs-dist` must be the same version in both apps, and must match react-pdf.
- DOCX, TXT and MD files show the text that was read from them, rebuilt from the chunks.
- `pnpm dev` and `pnpm build` copy the files pdf.js needs to `apps/web/public/pdfjs`, which git ignores.

## Phones

Below 768 px the app shows one screen at a time: the library, the chat, and the document at the cited page. A citation opens a sheet with the passage and the sentences around it, which come from `GET /api/documents/[id]/context`. The document itself only loads when it is opened.

To try it on an Android phone, turn on USB debugging, connect the phone, and run:

```bash
adb reverse tcp:3000 tcp:3000   # the app
adb reverse tcp:9000 tcp:9000   # uploads
adb reverse tcp:8025 tcp:8025   # sign-in emails
```

With `pnpm dev` running, open http://localhost:3000/app in Chrome on the phone.

## Landing page

The public page at `/` lives in `apps/web/components/landing`. It is static, and complete without JavaScript. GSAP, Lenis and Framer Motion load after the page itself: when it is idle on computers, and at the first touch on phones. All scroll effects are in `effects.ts`. Under reduced motion there is no smooth scroll, drift, tilt or pinning, and sections only fade in.

## Access rules

- `apps/web/src/middleware.ts` requires a session for `/app` and every API route. The exceptions are `/api/auth/*` and `/api/health`.
- Pages and API routes read data with `getWorkspaceContext().data`, which limits every query to the signed-in user's workspace. ESLint stops the web app from importing the tables directly.
- To add a query, add it to `packages/db/src/workspace.ts` and cover it in the isolation test.

## Checks

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
```

GitHub Actions runs the same checks on pull requests and on pushes to `main`.

## Changing the database

Edit `packages/db/src/schema.ts`, then:

```bash
pnpm db:generate   # writes a new SQL migration
pnpm db:migrate
```

`pnpm infra:down` stops the services and keeps their data.
