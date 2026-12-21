# 星語塔羅

Next.js 前端 + FastAPI 後端 + Supabase（登入、資料庫）。架構見 [ARCHITECTURE.md](ARCHITECTURE.md)。

## Local setup

1. Start Docker Desktop, then start local Supabase (applies `supabase/migrations`):
   ```bash
   npx supabase start
   ```
   Copy `API URL` and `anon key` from the output.
2. Backend:
   ```bash
   cd backend
   uv venv --python 3.12 .venv && uv pip install --python .venv -r requirements.txt
   cp .env.example .env   # fill SUPABASE_URL, SUPABASE_ANON_KEY; LLM_PROVIDER=mock needs no AI key
   .venv/bin/uvicorn app.main:app --reload --port 8000        # macOS / Linux
   .venv\Scripts\uvicorn app.main:app --reload --port 8000    # Windows
   ```
3. Frontend:
   ```bash
   cd frontend
   npm install
   cp .env.example .env.local   # fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
   npm run dev
   ```
4. Open http://localhost:3000 and pick a spread. Guests can read right away (history stays in the browser);
   signed-in users' readings are saved to Supabase and listed at `/readings`.

## Sign-in

Users sign up with a username they choose (3–20 letters, digits or `_`, not case-sensitive) and a password;
no email is asked for. Supabase Auth needs an email, so each username is stored as
`<username>@star-tarot.example.com`, a reserved domain that never receives mail. A username can be registered
once. After signing in from the header the user goes to the home page; sign-in links on other pages
(history, collection, stats) return to that page.

## AI reader

The backend streams readings from an LLM (`/api/v1/ai/reading`, `/follow-up`, `/follow-up/suggestions`).
Set `LLM_PROVIDER` in `backend/.env`: `anthropic` (Claude, needs `ANTHROPIC_API_KEY`), `openai`, `groq`,
or `mock` for fake replies with no key and no cost. Keys stay on the server; see `backend/.env.example`.
Card, spread and reader data live in `backend/app/catalog/`; `frontend/src/data/catalog/` holds display copies
(copy the JSON over after editing it, `catalog.test.ts` checks they match). Card faces are drawn in code (`components/card/card-face.tsx`); there are no card images.

Daily limits (US-21, US-22): each visitor gets 10 readings a day (signed-in users by account, guests by IP) and the
whole site has a daily cap on AI calls (`AI_DAILY_LIMIT_PER_VISITOR`, `AI_DAILY_LIMIT_SITE`). Past a limit the AI
returns 429/503 with a friendly message while card meanings still show. Counts are kept in the backend process and
start over at midnight Taiwan time or on restart. Behind a hosting proxy set `TRUST_PROXY_HEADERS=true`. Everyone on
one network (a classroom) shares a guest count, so sign in for demos or raise the per-visitor limit.

## Pages

- `/reading/daily`: one card a day from the 22 major arcana, with a short guidance; reopening it the same
  Taiwan day shows that card again, whether the user has signed in or out since (US-25).
- Result pages: 「存成圖卡」 makes a 1080×1920 image without the question, shared through the phone's share
  sheet or downloaded (US-26).
- Question page: 「練習模式」 asks for your own reading first and the reader gives feedback before the full
  reading (US-27).
- `/collection`: the 78 tarot cards, unlocked as they come up in your readings (US-28).
- `/admin/stats`: daily visitors, returning visitors and readings per spread for the last 30 days (US-24).
  Only an anonymous browser id, the event and the spread are stored. To let an account see it, run in the
  Supabase SQL editor:
  `insert into public.stats_admins (user_id) select id from auth.users where email = '<username>@star-tarot.example.com';`

## Cloud Supabase

Create a project at supabase.com (region: Asia-Pacific), then:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

`db push` applies every migration, including the grant that lets signed-in users reach `readings`
(newer projects no longer grant table access by default; RLS still limits each user to their own rows).

Under Authentication > Sign In / Providers > Email, keep the Email provider **on** and turn **Confirm email off**:
usernames have no real mailbox, so a confirmation email could never arrive.

To point the app at the cloud project, put its URL and anon key (Project Settings > API) in `backend/.env`
(`SUPABASE_URL`, `SUPABASE_ANON_KEY`) and `frontend/.env.local` (`NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`), then restart both. Free projects pause after about a week without use;
restore them from the dashboard.

Google sign-in: enable the Google provider under Authentication > Providers and add
`http://localhost:3000/auth/callback` to the redirect URLs.

## Checks

- Backend: `ruff check . && ruff format --check . && mypy app && pytest`
- Frontend: `npm run lint && npm run typecheck && npm test && npx playwright test`
- After API changes: `npm run gen:api` in `frontend/`
- Full E2E locally (needs Docker): `npx supabase start -x studio,edge-runtime`, run the backend with `LLM_PROVIDER=mock AI_DAILY_LIMIT_PER_VISITOR=100000`,
  then `E2E_SUPABASE=1 npx playwright test` in `frontend/`.
  Local test users stay in the local database; `npx supabase db reset` clears them.

## Claude Code skills

Project skills live in [.claude/skills/](.claude/skills/); Claude Code loads them automatically (or type `/<name>`).

| Skill | Use it to |
| --- | --- |
| `ac-tests` | Write a story's Given-When-Then ACs in its issue and add one test per AC, named with the AC id |
| `pr-review` | Review a PR against the four gates (ACs, test alignment, real CI runs, decision) and ARCHITECTURE.md |
| `local-checks` | Run everything CI runs locally: lint, types, unit, RLS integration and E2E with local Supabase |

[.claude/launch.json](.claude/launch.json) tells Claude Code how to start the app (`frontend` on port 3000,
`backend` on port 8000 with `backend/.env`), so it can open a change in its built-in browser and check it.
The backend entry uses the macOS/Linux venv path; on Windows use `backend/.venv/Scripts/python.exe`.

## CI

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every pull request and push to `main`:

| Job | What it runs |
| --- | --- |
| Backend lint, types, unit tests | `ruff`, `mypy`, `pytest tests/unit` |
| Frontend lint, types, unit tests | `npm run lint`, `npm run typecheck`, `npm test` |
| RLS integration and Playwright E2E | `supabase start` in the runner (Supabase CLI 3.2.0, without Studio or mail), `pytest -m integration`, then Playwright against the production build |

The E2E job uses a throwaway Supabase inside the runner, so it needs no repository secrets and leaves no test data behind.
To block merging on failures, mark these three checks as required under Settings > Rules (or Branches) for `main`.
