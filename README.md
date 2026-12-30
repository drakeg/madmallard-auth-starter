# Mad Mallard Auth Starter

<!-- madmallard-badges:start -->
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=white) ![React 19.3.1 (locked)](https://img.shields.io/badge/React%2019.3.1%20%28locked%29-149ECA?logo=react&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

[![ci](https://github.com/drakeg/madmallard-auth-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/drakeg/madmallard-auth-starter/actions/workflows/ci.yml) [![License](https://img.shields.io/github/license/drakeg/madmallard-auth-starter)](https://github.com/drakeg/madmallard-auth-starter/blob/HEAD/LICENSE) [![Issues](https://img.shields.io/github/issues/drakeg/madmallard-auth-starter)](https://github.com/drakeg/madmallard-auth-starter/issues) [![Pull requests](https://img.shields.io/github/issues-pr/drakeg/madmallard-auth-starter)](https://github.com/drakeg/madmallard-auth-starter/pulls)
<!-- madmallard-badges:end -->

Email and password accounts, first-run admin setup and an admin area for Vite + React apps, built in and running on any PostgreSQL. No auth vendor. Extracted from [ChaseList](https://github.com/drakeg/chaselist) so other apps can copy it.

## What you get

- `/signup`, `/login`, `/reset`: email and password, with confirmation and reset emails over any SMTP provider. Email is optional: without it, accounts work right away
- `/setup`: creates the first admin. No setup token. `/login` goes here on a fresh install, and the database closes it once an admin exists.
- `RequireAuth`: sends signed-out visitors to `/login` and back afterwards
- `/admin`: users (search, disable), stats (visits and registrations by channel and A/B version), removal requests (delete data or mark handled), settings (name, logo, color, support email, open or closed sign-ups) and an activity log
- Roles: the first account is the owner, who can add and remove admins
- A small history router, UTM capture and a removal-request form for your privacy page
- Its own server in `server/`: scrypt password hashes, revocable sessions in HttpOnly cookies, rate limits, and database access limited by row-level security
- Migrations that run by themselves on the first request, and a converter that moves an app off Supabase Auth with its accounts and passwords intact

## Copy it into an app

See [ADOPTION.md](ADOPTION.md). In short: copy `server/`, `api/`, `db/`, `src/starter/` and the two config files, then add two lines to your routes.

## Run the demo

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL to any PostgreSQL 15+
npm run dev                  # site and API on http://localhost:5173
```

To host it anywhere: `npm run build`, then `npm start` (set `DATABASE_URL`). On Vercel, set `DATABASE_URL` and deploy.

Open `/setup` and create your admin account right away. Until you do, anyone who finds the page can claim it, so keep the deployment private (Vercel's deployment protection works) until you've claimed it.

## Checks

```bash
npm run lint
npm test
npm run build
npm run test:db   # needs a disposable local Postgres 15+; see db/tests/run.sh
TEST_DATABASE_URL=postgres://... npm run test:api   # wipes that database
```

## Project docs

- [ADOPTION.md](ADOPTION.md): copying the starter into an app, with notes for PitchKit and Lost Plates
- [DEPLOYMENT_PORTABILITY.md](DEPLOYMENT_PORTABILITY.md): hosting requirements, branding and untested areas
- [AGENTS.md](AGENTS.md): instructions for coding agents
- [CONTRIBUTING.md](CONTRIBUTING.md), [SPRINTS.md](SPRINTS.md), [BACKLOG.md](BACKLOG.md), [RELEASES.md](RELEASES.md), [SECURITY.md](SECURITY.md)
