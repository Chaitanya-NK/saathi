# Saathi

An AI assistant that answers from **your documents**, **the live web**, or **its own knowledge**, cites every source, and understands **Indian languages by voice**. It runs entirely on free tiers.

- **AI router**: the model decides per message whether to search your Spaces, search the web, read a link, or just answer.
- **Spaces**: upload PDFs and text, or add web pages and YouTube links. Answers cite the exact passage and page.
- **Hybrid retrieval**: dense + BM25 search reranked by ColBERT, all inside Qdrant in one query, embedded server-side for free.
- **Voice**: speak in Hindi, Tamil, Bengali and more (Sarvam), with Groq Whisper as a fallback. Answers can be read aloud.
- **Built to stay free**: per-user rate limits, provider budgets with automatic failover, and Redis caching protect every free quota.

## Architecture

```
Browser (Next.js app)
   │
   ▼
API routes on Vercel ──► Groq (LLM)  ⇄ Gemini (fallback)
   │                ──► Qdrant Cloud (embed + hybrid search + rerank)
   │                ──► Tavily (web search)
   │                ──► Sarvam (speech) ⇄ Groq Whisper (fallback)
   ├─► Neon Postgres (users, chats, Spaces, sources)
   └─► Upstash Redis (rate limits, provider budgets, caches, job progress)
```

| Path                      | What lives there                                                   |
| ------------------------- | ------------------------------------------------------------------ |
| `src/app`                 | Routes: pages under `(app)`, `(auth)`, `share`; API under `api/`   |
| `src/components`          | UI: `chat/`, `spaces/`, `voice/`, `layout/`, `ui/` primitives      |
| `src/server`              | Server-only code (each file imports `server-only`)                 |
| `src/server/ai`           | Chat orchestration, model routing and failover, prompts, tools     |
| `src/server/rag`          | Extraction, chunking, ingestion jobs, vector store, retrieval      |
| `src/server/cache`        | Redis: rate limits, provider health, jobs, cache keys              |
| `src/server/repositories` | All database access, always scoped by user id                      |
| `src/server/http`         | Route wrappers, typed errors, SSRF-safe fetching                   |
| `src/lib`                 | Code shared by client and server: API contracts, chat types, utils |

### Request flow for one message

1. `POST /api/chat` checks the session and the per-user daily limit (Redis).
2. The chat is created or loaded, and history is compacted (old tool output dropped, last 8 messages).
3. The model router picks Groq, or Gemini if Groq is cooling down after an error or near its daily budget.
4. `streamText` runs with `searchDocs`, `webSearch` and `readUrl`; every source gets a unique number for `[n]` citations.
5. The answer streams to the browser; on completion the turn is saved to Neon and a title is generated in the background.

## Free services you need

| Service              | Used for                   | Sign up                                |
| -------------------- | -------------------------- | -------------------------------------- |
| Neon                 | Postgres database          | https://console.neon.tech              |
| Groq                 | Main LLM, Whisper fallback | https://console.groq.com               |
| Google AI Studio     | Fallback LLM               | https://aistudio.google.com/apikey     |
| Qdrant Cloud         | Vectors and embeddings     | https://cloud.qdrant.io                |
| Upstash              | Redis                      | https://console.upstash.com            |
| Tavily               | Web search                 | https://app.tavily.com                 |
| Sarvam AI (optional) | Indian-language voice      | https://dashboard.sarvam.ai            |
| GitHub OAuth app     | Sign-in                    | https://github.com/settings/developers |

**Qdrant setup:** create a **free cluster in a US region**, then open the cluster's **Inference** tab and enable Cloud Inference. Check that the model names in `.env.example` (`QDRANT_DENSE_MODEL`, `QDRANT_SPARSE_MODEL`, `QDRANT_RERANK_MODEL`) match the free models listed there, and update them if they differ.

## Run it in GitHub Codespaces

1. Push this folder to a new GitHub repository.
2. Add each variable from `.env.example` as a **Codespaces secret** (GitHub → Settings → Codespaces → Secrets), scoped to the repository. Set `APP_URL` to your codespace's forwarded URL for port 3000.
3. Create a GitHub OAuth app with callback `{APP_URL}/api/auth/callback/github`.
4. Open the repository in a codespace. Dependencies install automatically.
5. Create the database tables and the Qdrant collection:
   ```bash
   pnpm setup
   ```
6. Start the app:
   ```bash
   pnpm dev
   ```

Stop the codespace when you are done to save your free hours.

## Deploy to Vercel (free)

1. Import the repository at https://vercel.com/new.
2. Add the same environment variables, with `APP_URL` set to your Vercel domain.
3. Create a second GitHub OAuth app (or edit the first) with callback `https://<your-domain>/api/auth/callback/github`.
4. Deploy. Every push to `main` redeploys; pull requests get preview URLs.
5. Optional: add a repository variable `APP_URL` so `.github/workflows/keep-alive.yml` pings `/api/health` every 3 days, keeping free-tier services from being suspended.

## Scripts

| Command                                | What it does                                              |
| -------------------------------------- | --------------------------------------------------------- |
| `pnpm dev`                             | Start the dev server                                      |
| `pnpm check`                           | Type-check, lint and run unit tests                       |
| `pnpm test`                            | Unit tests (Vitest)                                       |
| `pnpm build`                           | Production build                                          |
| `pnpm db:push`                         | Sync the Drizzle schema to Neon (development)             |
| `pnpm db:generate` / `pnpm db:migrate` | Versioned migrations (production)                         |
| `pnpm qdrant:init`                     | Create the Qdrant collection and indexes (safe to re-run) |
| `pnpm setup`                           | `db:push` + `qdrant:init`                                 |

## Engineering notes

- **Security**: every query is scoped by the signed-in user on the server (database rows and Qdrant `user_id` filter). URLs the server fetches pass an SSRF guard that re-checks every redirect hop and blocks private networks. Retrieved text is treated as untrusted data in the prompt. Security headers are set in `next.config.ts`.
- **Resilience**: Redis is cache-only. If it is down, reads behave as misses and rate limits fail open. Groq errors (429/5xx) trigger a 60-second cooldown and automatic failover to Gemini. Sarvam quota errors fall back to Whisper.
- **Free-tier efficiency**: tool output is capped (~1K tokens per search) because free LLM tiers limit tokens per minute. Web results are cached for 6 hours and retrieval for 10 minutes, with Space versions in the cache key so new uploads take effect immediately.
- **Ingestion**: `POST /api/spaces/:id/sources` returns `202` with a job id at once; the work finishes in the same function via `after()`, and the UI polls `/api/jobs/:id` (Redis) for progress.
- **Messages** are stored in AI SDK `UIMessage` form, so chats reload with their tool calls and citations intact.
- **Health**: `GET /api/health` checks the database, Redis and Qdrant and returns `503` if any is down.

## Free-tier limits to know

Limits change; check each provider's dashboard. In late 2026: Groq's free plan allowed around 1,000 requests and 8K tokens per minute for some models; Tavily gives 1,000 searches a month; Upstash 500K commands a month; Qdrant's free cluster has 1 GB RAM (about 1M 384-dimension vectors); Neon gives 1 GB per project. Sarvam gives one-time signup credits.

## Next steps

- An evaluation set of real questions with expected sources, run before every change to chunking or prompts.
- Answer caching for repeated first questions.
- Gemini embeddings for Spaces in Indian languages (MiniLM is English-focused).
