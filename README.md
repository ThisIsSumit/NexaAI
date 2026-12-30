# Nexa

An AI document workspace. Upload documents, ask questions, and get answers that cite the exact passage.

![Asking a question about a lease, then clicking the citations to see the highlighted passages](docs/demo.gif)

- Answers use only your documents. When the answer isn't there, Nexa says so.
- Every citation opens the page and highlights the quoted sentence. Quotes are copied from the file, never written by the model.
- Works with PDF, DOCX, TXT and MD, on computers and phones.

## Results

Measured with `pnpm eval` on 20 questions about two documents. [All questions and answers](evals/results.md).

| Measure                                                        | Result          |
| -------------------------------------------------------------- | --------------- |
| Retrieval hit rate: the expected page is in the top 8 passages | 100% (20 of 20) |
| Expected page ranked first                                     | 75% (15 of 20)  |
| Citation accuracy: citations that point to the expected page   | 100% (21 of 21) |
| Answers that cite the expected page. One answer cited nothing  | 95% (19 of 20)  |

This is a small test on short documents written for this project. Picking 8 passages at random would already reach a hit rate of 58%.

## How it works

```mermaid
flowchart LR
  browser([Browser])
  subgraph vercel [Vercel]
    web[Next.js app and API]
  end
  subgraph railway [Railway]
    worker[Ingest worker]
  end
  db[(Postgres and pgvector<br/>Neon)]
  redis[(Redis<br/>Upstash)]
  files[(Files<br/>Supabase Storage)]
  voyage{{Voyage AI<br/>embeddings}}
  gemini{{Gemini<br/>answers}}

  browser -- questions, live status --> web
  browser -- upload with a signed URL --> files
  web -- hybrid search --> db
  web -- jobs, limits --> redis
  web -- question --> voyage
  web -- passages and question --> gemini
  redis -- jobs --> worker
  worker -- reads --> files
  worker -- passages --> voyage
  worker -- chunks and vectors --> db
```

**Retrieval.** The worker splits each page into passages of about 500 tokens that overlap by 80, and remembers where each one sits on the page. A question runs two searches: the 30 closest passages by meaning (pgvector) and the 30 best by keyword (Postgres full-text search). Reciprocal Rank Fusion merges them, and the best 8 go to the model.

**Citations.** The model sees the passages as a numbered list and must cite each claim as `[n]`. The app then:

1. removes every number that has no matching passage;
2. finds the sentence of that passage that best matches the claim, and copies it from the document;
3. uses its character positions to highlight the same words in the viewer.

So a citation can never point to text that does not exist. The model can still cite a real passage that does not fully support its claim, or forget a citation, which is what the eval measures.

## What's here

| Path              | Purpose                                                       |
| ----------------- | ------------------------------------------------------------- |
| `apps/web`        | Next.js 15 app (App Router, Tailwind CSS) and API routes      |
| `apps/worker`     | Background jobs with BullMQ                                   |
| `packages/db`     | Drizzle ORM schema, client and migrations                     |
| `packages/shared` | Zod schemas and shared types                                  |
| `e2e`             | Playwright tests of the whole app                             |
| `evals`           | Questions, sample documents and the answer quality script     |
| `design`          | Screen designs. Tokens live in `apps/web/src/app/globals.css` |

## Setup

You need Node.js 22.13 or later, pnpm 10 and Docker.

```bash
pnpm install
cp .env.example .env   # then set AUTH_SECRET, see the comment in the file
pnpm infra:up          # Postgres, Redis and MinIO
pnpm db:migrate
pnpm db:seed           # optional: demo@example.com, prints its password
pnpm db:seed:demo      # optional: the public demo, needs EMBEDDING_API_KEY
pnpm dev               # web and worker
```

If `pnpm db:migrate` cannot connect, wait a few seconds for Postgres to finish starting and retry.

- App: http://localhost:3000
- Health: http://localhost:3000/api/health returns 200 when Postgres and Redis are up, and 503 otherwise
- MinIO console: http://localhost:9001 (log in with the `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` values)

With `pnpm dev` running, check the worker by sending it a job:

```bash
pnpm --filter @nexa/worker ping
```

Postgres uses host port 5433 so it does not clash with one already on 5432. To change it, update both `POSTGRES_PORT` and `DATABASE_URL` in `.env`.

## Signing in

Go to http://localhost:3000/signup and choose an email and a password. That creates the user and their workspace together. Nexa then emails a 6-digit code, and the account opens once it is entered. "Forgot password?" sends a code for choosing a new password, which signs the account out everywhere else.

Codes work once, for 10 minutes. Only a keyed hash is stored. Each account gets 5 tries in 10 minutes and 5 emails an hour. Brevo sends the emails: set `BREVO_API_KEY` and `EMAIL_FROM`. Without a key, `pnpm dev` prints the codes in the terminal, and production refuses to create accounts.

Whoever runs the app can also set a password:

```bash
pnpm auth:set-password you@example.com
```

This works for new and existing accounts, including those made with the older email links. It also signs the account out everywhere, and confirms the address, which `ADMIN_EMAILS` requires.

Passwords are stored as scrypt hashes in their own table. Each account allows 10 tries in 10 minutes, whoever is trying.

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
2. `POST /api/documents/[id]/complete` checks the size and the first bytes of the file, then queues an `ingest` job. Retry uses the same route.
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
```

With `pnpm dev` running, open http://localhost:3000/app in Chrome on the phone.

## Landing page

The public page at `/` lives in `apps/web/components/landing`. It is static, and complete without JavaScript. GSAP, Lenis and Framer Motion load after the page itself: when it is idle on computers, and at the first touch on phones. All scroll effects are in `effects.ts`. Under reduced motion there is no smooth scroll, drift, tilt or pinning, and sections only fade in.

## Access rules

- `apps/web/src/middleware.ts` requires a session, or the demo cookie, for `/app` and every API route. The exceptions are `/api/auth/*` and `/api/health`.
- Pages and API routes read data with `getWorkspaceContext().data`, which limits every query to the signed-in user's workspace. ESLint stops the web app from importing the tables directly.
- To add a query, add it to `packages/db/src/workspace.ts` and cover it in the isolation test. If it changes something, wrap it in `write()`.
- `apps/web/src/app/api/routes.test.ts` calls every API route as the owner, as another user, signed out and as a demo visitor. It fails when a route is added without a case.
- `apps/web/src/lib/rate-limit.ts` holds the limits: 30 questions in 10 minutes, 40 new files an hour, and 60 processing runs an hour. It also limits sign-in tries and new accounts.
- `pnpm check:client` fails when a secret is in the code sent to browsers. Run it after `pnpm build`.

## Public demo

"Try the workspace" on the landing page opens `/demo`, which needs no account. `pnpm db:seed:demo` creates that workspace from the two PDFs in `evals/fixtures`. Until then, the button leads to the sign-in page.

- Visitors can read and ask, and nothing else. Both the API and the database layer refuse changes.
- Questions are not saved, because all visitors share the workspace. So a follow-up question does not know the one before it.
- Each visitor gets 10 questions in 10 minutes, and all visitors together 200 a day. Without Redis, the demo stops answering instead of running without limits.

## Watching the worker

- The worker writes one JSON object per line: each job's start, status changes, duration and result, with the document's id. File names and text are never logged.
- `/app/admin/jobs` lists failed jobs with their reasons, and can retry them. Set `ADMIN_EMAILS` to the addresses that may open it, and make sure each one has confirmed their email, by signing up or with `pnpm auth:set-password`. Everyone else gets a 404.
- Set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` to send unexpected errors to Sentry. Requests, cookies, addresses and database values are removed first. Problems with a user's file are logged, but not sent.

## Checks

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
```

The end-to-end tests sign up, upload a PDF, ask, and check that the cited words are highlighted. They need `pnpm infra:up`, and use their own database and stand-ins for the AI services:

```bash
pnpm --filter @nexa/e2e exec playwright install chromium   # once
pnpm build
pnpm test:e2e
```

`pnpm eval` measures answer quality with the real models and writes `evals/results.md`. It needs only the two API keys. The first run takes about 6 minutes on the free limits.

GitHub Actions:

| Workflow     | When                                  | What                                                              |
| ------------ | ------------------------------------- | ----------------------------------------------------------------- |
| `ci.yml`     | Pull requests, and pushes to `main`   | All checks, the end-to-end tests, and a build of the worker image |
| `deploy.yml` | After CI passes on `main`, if enabled | Migrations, then the web app and the worker                       |
| `evals.yml`  | By hand                               | `pnpm eval`, with the report in the run's summary                 |

## Deploying

Create the services first, then the settings, then turn on the workflow.

**1. Services**

- **Neon**: create a Postgres 17 project. Copy both connection strings, the pooled one and the direct one. The first migration turns on pgvector.
- **Upstash**: create a Redis database with eviction **off**, because evicted keys would lose jobs. Copy the `rediss://` address.
- **Neon Object Storage**: `neon deploy` creates the private `assets` bucket from `neon.ts` and writes its `AWS_*` settings to `.env`. On the hosts, enter those values under the `S3_*` names, because some hosts reserve the `AWS_*` ones: `AWS_ENDPOINT_URL_S3` as `S3_ENDPOINT`, `AWS_REGION` as `S3_REGION`, and so on, with `S3_FORCE_PATH_STYLE=true`. Browser uploads work without a CORS rule.
- **Supabase Storage (alternative)**: create a private bucket, enable the S3 protocol in Storage settings, and create an S3 access key and secret. These credentials have broad storage access and bypass RLS, so keep them server-side. Copy the S3 endpoint and region from the Supabase Storage S3 settings. Use the direct storage hostname, for example `https://<project-ref>.storage.supabase.co/storage/v1/s3`.

  The browser uploads directly to storage, so its endpoint must allow cross-origin `PUT` requests with a `Content-Type` header from your app's address. Supabase's S3-compatible API does not currently implement `PutBucketCors`; verify the endpoint's CORS behavior with your deployed app. R2 remains an alternative if you need to set the bucket CORS policy explicitly.

- **Cloudflare R2 (alternative)**: create a private bucket and an API token that can read and write its objects. Add this CORS policy with your own address:

  ```json
  [
    {
      "AllowedOrigins": ["https://your-app.vercel.app"],
      "AllowedMethods": ["PUT"],
      "AllowedHeaders": ["Content-Type"],
      "MaxAgeSeconds": 3600
    }
  ]
  ```

- **Brevo**: verify a sender under Senders & Domains, and create an API key. Authenticate your own domain, or codes are likely to land in spam. Under Security > Authorized IPs, turn off blocking of unknown addresses, because Vercel's change.
- **Sentry**: one project is enough. Its DSN goes in both Sentry settings.
- **Vercel**: import the repository and set the root directory to `apps/web`. Choose a region near the database. `vercel.json` turns off Vercel's own deployments, because GitHub Actions makes them.
- **Railway**: create a project with an empty service named `worker`. `railway.json` points it to `apps/worker/Dockerfile`. The same Dockerfile works as a background worker on Render.

**2. Settings for the running apps**

| Variable                                                       | Web | Worker | Value                                                              |
| -------------------------------------------------------------- | --- | ------ | ------------------------------------------------------------------ |
| `DATABASE_URL`                                                 | ✓   | ✓      | Neon's **pooled** address                                          |
| `REDIS_URL`                                                    | ✓   | ✓      | Upstash's `rediss://` address                                      |
| `S3_ENDPOINT`                                                  | ✓   | ✓      | Supabase S3 endpoint or R2 endpoint                                |
| `S3_REGION`, `S3_FORCE_PATH_STYLE`                             | ✓   | ✓      | Supabase values from S3 settings, `true`; or `auto`, `true` for R2 |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`        | ✓   | ✓      | Bucket and S3 credentials from the selected provider               |
| `EMBEDDING_API_KEY`, `EMBEDDING_API_URL`, `EMBEDDING_MODEL`    | ✓   | ✓      | As in `.env.example`                                               |
| `EMBEDDING_REQUESTS_PER_MINUTE`, `EMBEDDING_TOKENS_PER_MINUTE` |     | ✓      | Your account's limits                                              |
| `LLM_API_KEY`                                                  | ✓   |        | Gemini key. `CHAT_MODEL` is optional                               |
| `AUTH_SECRET`, `AUTH_URL`                                      | ✓   |        | A **new** secret, and the app's public address                     |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`                         | ✓   |        | Optional. Add the redirect URI for the public address              |
| `BREVO_API_KEY`, `EMAIL_FROM`                                  | ✓   |        | Brevo key, and a sender verified there                             |
| `ADMIN_EMAILS`                                                 | ✓   |        | Your own address. Then run `pnpm auth:set-password`                |
| `SENTRY_DSN`                                                   | ✓   | ✓      | Optional                                                           |
| `NEXT_PUBLIC_SENTRY_DSN`                                       | ✓   |        | Optional                                                           |

**3. Settings for GitHub Actions**

Add these under Settings > Secrets and variables > Actions:

| Name                                                 | Kind     | Value                                          |
| ---------------------------------------------------- | -------- | ---------------------------------------------- |
| `MIGRATION_DATABASE_URL`                             | Secret   | Neon's **direct** address                      |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Secret   | From Vercel's account and project settings     |
| `RAILWAY_TOKEN`                                      | Secret   | A project token for the production environment |
| `EMBEDDING_API_KEY`, `LLM_API_KEY`                   | Secret   | Only for `evals.yml`                           |
| `RAILWAY_SERVICE`                                    | Variable | Only if the service is not named `worker`      |
| `DEPLOY_ENABLED`                                     | Variable | `true`, once everything else is set            |

The next push to `main` that passes CI is deployed. The worker is a separate long-running service; Railway or another worker host may charge, so free database, Redis, and object-storage tiers do not guarantee that the entire app runs at no cost.

**4. The demo**

Put the worker's settings in a file named `.env.production`, which git ignores, and run this once:

```bash
set -a; source .env.production; set +a
pnpm db:seed:demo
```

Then check `/api/health`, "Try the workspace", and an upload of your own.

## Changing the database

Edit `packages/db/src/schema.ts`, then:

```bash
pnpm db:generate   # writes a new SQL migration
pnpm db:migrate
```

`pnpm infra:down` stops the services and keeps their data.
