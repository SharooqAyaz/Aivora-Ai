# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**Aivora AI** — a multi-language personal AI assistant web app. It combines a chat
interface with todos, reminders, an expense tracker, PDF Q&A, and a simple
long-term memory, all driven through tool-calling by an LLM.

## Stack

- **Frontend**: Next.js (App Router) in `frontend-app/`, styled with Tailwind
  CSS. Single-page UI in `frontend-app/app/page.tsx`; root layout/metadata in
  `frontend-app/app/layout.tsx`.
- **Backend**: FastAPI, single file at `backend/main.py`.
- **Auth**: Clerk (`@clerk/nextjs` on the frontend). Every user has their own
  account and only ever sees their own data — see "Per-user data" below.
- **Database**: Neon Postgres, accessed via `psycopg` (v3) with short-lived
  connections per call (no global connection, since this runs on Vercel
  serverless). Connection string lives in `DATABASE_URL`. Tables: `todos`,
  `reminders`, `expenses`, `memories`, `chunks` (for PDF text), and `usage`
  (per-user daily counters for the web-search/travel-search caps). Every
  table except `usage` has a `user_id text not null default 'local'` column
  with an index on it; `user_id` is the Clerk user id (the JWT's `sub`
  claim), never trusted from the client. Tables are created with
  `create table if not exists` lazily on first request, so cold starts are
  safe.
- **LLM**: Groq API (OpenAI-compatible `chat/completions` endpoint) using
  tool/function calling. Models offered: `openai/gpt-oss-120b` ("GPT-OSS
  120B") and `llama-3.3-70b-versatile` ("Llama 3.3 70B").
- **Deployment**: two separate Vercel projects from the same GitHub repo
  (`SharooqAyaz/Lumo-Ai`) — backend with root directory `backend`, frontend
  with root directory `frontend-app`.

## Running locally

**Backend** (from `backend/`):
```
# activate the venv first, then:
uvicorn main:app --reload --port 8000
```
Requires `backend/.env` with:
```
GROQ_API_KEY=your_key_here
DATABASE_URL=your_neon_connection_string_here
TAVILY_API_KEY=your_tavily_api_key_here
SERPAPI_API_KEY=your_serpapi_api_key_here
DEFAULT_CURRENCY=USD
CLERK_FRONTEND_API_URL=https://your-instance.clerk.accounts.dev
ALLOWED_ORIGINS=http://localhost:3000
```
`DATABASE_URL` is a Neon Postgres connection string (pooled). There is no
SQLite fallback — if it's missing, every DB-backed call raises a clear error
instead of silently using a local file.
`TAVILY_API_KEY` powers the `web_search` chat tool and the news part of
`/brief`; if it's missing, `web_search` returns an error string and
`/brief` just returns an empty news list instead of failing.
`SERPAPI_API_KEY` powers the `find_flights`/`find_hotels` chat tools (SerpApi
`google_flights`/`google_hotels` engines); if it's missing, both tools return
an error string instead of failing. `DEFAULT_CURRENCY` is the fallback
currency code (default `"USD"`) used when the user doesn't mention one.
`CLERK_FRONTEND_API_URL` is the Clerk instance's Frontend API origin (no
trailing slash needed — it's stripped); used to fetch the JWKS
(`<url>/.well-known/jwks.json`) and to check the JWT's `iss` claim. Derive it
from `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: strip the `pk_test_`/`pk_live_`
prefix, base64-decode the rest (`<domain>$`), drop the trailing `$`, prefix
with `https://`. `ALLOWED_ORIGINS` is a comma-separated CORS allowlist
(default `http://localhost:3000,http://127.0.0.1:3000`).

**Frontend** (from `frontend-app/`):
```
npm run dev
```
Runs on port 3000. Set `NEXT_PUBLIC_API_URL` if the backend isn't at the
default `http://127.0.0.1:8000` (see `API` constant in `page.tsx`). Requires
`frontend-app/.env.local` with:
```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_or_live_...
CLERK_SECRET_KEY=sk_test_or_live_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
```
You must be signed in to use the app at all — `proxy.ts` (Clerk middleware;
Next.js 16 renamed `middleware.ts` to `proxy.ts`) redirects signed-out
visitors to `/sign-in`.

## Architecture notes

- `POST /chat` — runs a tool-calling loop (up to 5 round-trips) against Groq.
  Available tools: `add_todo`, `list_todos`, `complete_todo`, `add_reminder`,
  `add_expense`, `expense_summary`, `remember`, `search_pdf`, `web_search`
  (Tavily), `get_weather` (Open-Meteo, no key needed). The system prompt
  injects known memories and asks the model to reply in the requested
  language, and tells it to use `web_search`/`get_weather` for current info
  and to cite source URLs when it does. `find_flights`/`find_hotels` search
  SerpApi's `google_flights`/`google_hotels` engines; the app never books
  anything — it only shows options and the user decides and books on the
  partner site. Identical searches are cached in memory for 30 minutes, and
  SerpApi calls are capped at 5/day per user (resets at midnight, cache hits
  don't count); past the cap the tool returns "daily travel search limit
  reached". `web_search` is capped at 30/day per user the same way. Both
  caps live in the `usage` table so they survive cold starts.
  The model only sees a short summary (count, cheapest/most expensive, top 3)
  of results, never the full list — the full normalized flight/hotel lists
  (max 10 each) are returned to the frontend as a separate `travel` field on
  the `/chat` response (`{flights: [...], hotels: [...], currency: "..."}`),
  alongside the unchanged `reply` field, for rendering as cards.
- `POST /translate` — translates the frontend's English UI strings into
  whatever language the user picks, via the same Groq model (JSON in, JSON
  out), with an in-memory cache per language.
- `GET /state` — feeds the UI: todos, open reminders, recent expenses,
  monthly total, memories, and uploaded doc names. Polled every 15s by the
  frontend, which also auto-completes reminders whose `due` time has passed.
- `GET /brief?city=<name>&language=<language name>` — feeds the "Today" view:
  weather (or `null` if no city / lookup failed), open todos, upcoming
  reminders, today's and this month's expense totals, and top news headlines.
  Every external call fails softly (missing piece → `null`/`[]`, rest of the
  response still returned). Weather and news are cached in memory per city
  for 10 minutes to save API quota.
- `POST /upload` — extracts PDF text, chunks it (200 words/chunk) into the
  `chunks` table for `search_pdf`.
- Data now persists in Neon Postgres across deployments and cold starts (no
  more `/tmp/app.db` special case for Vercel).

## Per-user data

- Every endpoint except `GET /models` depends on `current_user`, which reads
  the `Authorization: Bearer <token>` header, verifies it against Clerk's
  JWKS (`PyJWKClient`, RS256, checks `exp` and `iss == CLERK_FRONTEND_API_URL`),
  and returns the JWT's `sub` claim as `user_id`. A missing/invalid/expired
  token is a 401; tokens and their contents are never logged.
- **Every** query that reads, writes, updates, or deletes a row filters by
  `user_id` — `UPDATE`/`DELETE` statements include `AND user_id = %s`, never
  just `WHERE id = %s`. A user can never read or modify another user's row,
  even by guessing its id.
- `/chat`'s tool-calling loop injects `user_id` into every tool function
  server-side after stripping any `user_id` key the model's tool-call
  arguments might contain — the model/user can never supply their own.
- The frontend sends the Clerk session token on every backend request via
  the `apiFetch` helper in `page.tsx` (built on `useAuth().getToken()`); a
  401 response shows a short "session expired" message.
- `localStorage` keys (chat history, last-open chat, saved city) are suffixed
  with the Clerk user id (e.g. `lumo_chats_<userId>`) so two accounts on the
  same browser never see each other's chats.

## UI notes

- Dark theme: background `#0b0f0d`, panels `#161c19`, accent `#5fd0a0`.
- All English UI strings live in the `EN` object in `page.tsx`. When the user
  picks a non-English language, `EN` is sent to `/translate` and the result
  merged into state `T`.
- RTL languages (Urdu script, Arabic, Persian, Hebrew) are supported via the
  `dir` attribute on the root container, driven by each language's `rtl` flag
  in `LANGS`.
- `LANGS` lists ~30 languages (including Auto-detect and Roman Urdu).

## Rules for working on this repo

- **Never commit or print real API keys.** `backend/.env` must stay out of
  git (already covered by `.gitignore`). `backend/.env.example` must only
  ever contain placeholder values (e.g. `GROQ_API_KEY=your_groq_api_key_here`).
- **Before every commit, run:** `git grep "gsk_"`, `git grep "tvly-"`,
  `git grep "postgresql://"`, `git grep "sk_test_"`, and `git grep "sk_live_"`
  — all five must return nothing.
- Keep changes small and focused on the task given; do not refactor unrelated
  code.
- Every new UI text must be added to the `EN` object in `page.tsx` so it gets
  translated, and the layout must keep working in RTL.
- Keep the code simple and comment only where it is not obvious.
- Do not run `git push` — the user will push themselves.
- After each task, explain exactly how to test it locally.
