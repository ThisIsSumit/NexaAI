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

Set `LLM_API_KEY` in `.env` to an OpenAI key and restart the worker. Without it, documents stop at the embedding step with an error. Processing a document sends its text to OpenAI.

1. `POST /api/documents` creates the document and returns a presigned URL. The browser sends the file straight to storage.
2. `POST /api/documents/[id]/complete` checks that the file arrived, then queues an `ingest` job. Retry uses the same route.
3. The worker (`apps/worker/src/ingest`) parses, chunks and embeds the file, and publishes each status on Redis.
4. `GET /api/documents/[id]/events` streams those statuses to the browser.

In production, the storage bucket needs a CORS rule that allows `PUT` with a `Content-Type` header from the app's address. MinIO allows this by default.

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
