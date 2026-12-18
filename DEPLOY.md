# Deploying Aivora AI to Vercel

Two separate Vercel projects from this one GitHub repo (`SharooqAyaz/Lumo-Ai`):

| Project | Root directory | Framework preset | Build command |
|---|---|---|---|
| Backend | `backend` | Other (Python auto-detected from `requirements.txt` + `main.py`) | none (auto) |
| Frontend | `frontend-app` | Next.js | `next build` (auto) |

Vercel auto-detects the FastAPI app from `backend/requirements.txt` + `backend/main.py`
(`app = FastAPI()`) and builds it into a single serverless function — no `builds`/`routes`
config needed. `backend/vercel.json` only sets `maxDuration`.

## Environment variables

Set these in each project's **Settings → Environment Variables** in the Vercel dashboard.
Names only — never commit real values; `.env.example` files hold placeholders.

### Backend project

| Name | Purpose |
|---|---|
| `GROQ_API_KEY` | Groq API key for chat + translation (LLM calls) |
| `DATABASE_URL` | Neon Postgres pooled connection string |
| `TAVILY_API_KEY` | Powers `web_search` chat tool + `/brief` news (optional — missing just disables those) |
| `SERPAPI_API_KEY` | Powers `find_flights`/`find_hotels` (optional — missing just disables those) |
| `DEFAULT_CURRENCY` | Fallback currency code, e.g. `USD` |
| `CLERK_FRONTEND_API_URL` | Clerk instance's Frontend API origin, used to verify session JWTs |
| `ALLOWED_ORIGINS` | Comma-separated CORS allowlist — must be the frontend's real origin(s), never `*` |

### Frontend project

| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key |
| `CLERK_SECRET_KEY` | Clerk secret key (mark sensitive in the dashboard) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/` |
| `NEXT_PUBLIC_API_URL` | The backend project's deployed URL (no trailing slash) |
| `NEXT_PUBLIC_SITE_URL` | The frontend project's deployed URL (no trailing slash) — used in metadata, `robots.txt`, `sitemap.xml` |

## Deploy order

Deploy the backend first, then the frontend, then come back and fix up the backend's CORS.

1. **Create the backend Vercel project.** Import the repo, set root directory to `backend`,
   add all backend env vars above, deploy. `ALLOWED_ORIGINS` can temporarily be
   `http://localhost:3000` for this first deploy.
2. **Test the backend:**
   ```
   curl https://<backend-url>/health
   # {"status":"ok"}
   curl https://<backend-url>/models
   # {"GPT-OSS 120B": "...", "Llama 3.3 70B": "..."}
   curl -i https://<backend-url>/state
   # HTTP/1.1 401 (expected — no auth token)
   ```
3. **Create the frontend Vercel project.** Import the repo, set root directory to
   `frontend-app`, add all frontend env vars, set `NEXT_PUBLIC_API_URL` to the backend URL
   from step 1, deploy.
4. **Test the frontend:** open the deployed URL in a browser, sign up/sign in via Clerk,
   confirm the chat UI loads and `/models` populates the model dropdown (open devtools
   Network tab to confirm calls go to the backend URL, not localhost).
5. **Fix CORS.** Go back to the backend project's env vars, set `ALLOWED_ORIGINS` to the
   frontend's real deployed origin (comma-separate if you also keep a preview/staging
   origin), and redeploy the backend.
6. **Re-test end to end:** sign in on the frontend, send a chat message, add a todo/expense,
   upload a small PDF, ask a PDF question — confirm each round-trips through the backend
   without CORS errors in the browser console.

## Rollback

Vercel keeps every deployment. To roll back either project: **Deployments** tab → find the
last known-good deployment → **⋯ → Promote to Production**. This re-points the production
domain at that build instantly, no rebuild needed. Do this independently per project — rolling
back the backend doesn't affect the frontend and vice versa. If a bad env var caused the
issue, fix the env var first (new deployments pick it up automatically; promoting an old
deployment does not change its baked-in env vars for build-time values like
`NEXT_PUBLIC_*`, so a `NEXT_PUBLIC_API_URL` fix needs a new frontend deployment, not just a
promotion).

## Vercel platform limits that apply here

Checked against current Vercel docs (December 2026):

- **Function duration.** With Fluid compute (on by default), Hobby plan functions get
  **300 seconds** max duration by default — and 300s is also the hard ceiling on Hobby
  (Pro/Enterprise can go to 800s, or 1800s in beta). `backend/vercel.json` sets
  `maxDuration: 60` for `main.py` — generous for normal chat/tool-call traffic while
  bounding runaway requests well under the Hobby ceiling. Raise it (up to 300 on Hobby) in
  `vercel.json` if you see 504s from slow multi-round tool-calling chats.
- **Request body size.** Vercel Functions accept request bodies up to **4.5 MB** by default
  (a 20 MiB beta exists but requires extra config and a paid plan). `/upload` now rejects
  files over 4 MB with a friendly `413` before parsing, so large PDFs fail with a clear
  message from the app instead of an opaque platform error. There's no local file storage or
  `/tmp` dependency — nothing to configure there.
- **Graceful degradation already in place:** `/chat`'s Groq calls are wrapped in
  `try/except httpx.HTTPError`, returning a friendly reply instead of a 500 if Groq times
  out or is unreachable; `web_search`/`find_flights`/`find_hotels`/weather all fail soft
  (return an `"error: ..."` string the model relays) rather than crashing the request.

## Clerk for production

Moving from Clerk's development instance (shared `pk_test_`/`sk_test_` keys) to a
production instance changes several things — checked against current Clerk docs:

- **You need a custom domain you own** (e.g. `app.yourdomain.com`) — Clerk production
  instances cannot run on a bare `*.vercel.app` domain. Point it at the Vercel frontend
  deployment (Vercel project → Settings → Domains).
- **New keys.** Clerk issues a separate `pk_live_...` / `sk_live_...` pair for the production
  instance. Update `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` on the
  frontend Vercel project to the live values (mark `CLERK_SECRET_KEY` as a sensitive env var).
- **New `CLERK_FRONTEND_API_URL`.** The production instance has its own Frontend API origin
  (derived the same way as before: strip `pk_live_`, base64-decode, drop trailing `$`,
  prefix `https://`). Update it on the **backend** project — this is what the backend uses
  to fetch Clerk's JWKS and verify the `iss` claim, so an unchanged value will reject every
  production token with 401s.
- **DNS records.** Clerk gives you a handful of CNAME/TXT records (for `clerk.<domain>`,
  `accounts.<domain>`, and email auth records) to add at your DNS registrar. Propagation can
  take up to 24 hours — do this well before a planned cutover.
- **Allowed origins / redirect URLs.** In the Clerk dashboard's production instance settings,
  add the production frontend origin to the allowed origins and redirect URL lists so
  sign-in/sign-up redirects aren't rejected.
- **Google OAuth (if used).** Development instances use Clerk's shared Google OAuth
  credentials automatically. Production requires your own: create an OAuth client in Google
  Cloud Console, add your production domain as an authorized origin, paste Clerk's exact
  redirect URI into the Google client's authorized redirect URIs, then paste the resulting
  Google client ID/secret into Clerk's Google connection settings with "Use custom
  credentials" enabled.
- Also update `ALLOWED_ORIGINS` on the backend to the new production domain once it's live.
