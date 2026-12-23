# Mad Mallard Auth Starter

<!-- madmallard-badges:start -->
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=white) ![React 19.3.1 (locked)](https://img.shields.io/badge/React%2019.3.1%20%28locked%29-149ECA?logo=react&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

[![ci](https://github.com/drakeg/madmallard-auth-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/drakeg/madmallard-auth-starter/actions/workflows/ci.yml) [![License](https://img.shields.io/github/license/drakeg/madmallard-auth-starter)](https://github.com/drakeg/madmallard-auth-starter/blob/HEAD/LICENSE) [![Issues](https://img.shields.io/github/issues/drakeg/madmallard-auth-starter)](https://github.com/drakeg/madmallard-auth-starter/issues) [![Pull requests](https://img.shields.io/github/issues-pr/drakeg/madmallard-auth-starter)](https://github.com/drakeg/madmallard-auth-starter/pulls)
<!-- madmallard-badges:end -->

Email and password accounts, first-run admin setup and an admin area for Vite + React apps on Supabase. Extracted from [ChaseList](https://github.com/drakeg/chaselist) so other apps can copy it.

## What you get

- `/signup`, `/login`, `/reset`: email and password through Supabase Auth, with email confirmation and password reset
- `/setup`: creates the first admin. No setup token. `/login` goes here on a fresh install, and the database closes it once an admin exists.
- `RequireAuth`: sends signed-out visitors to `/login` and back afterwards
- `/admin`: users (search, disable), stats (visits and registrations by channel and A/B version), removal requests (delete data or mark handled), settings (name, logo, color, support email, open or closed sign-ups) and an activity log
- Roles: the first account is the owner, who can add and remove admins
- A small history router, UTM capture and a removal-request form for your privacy page
- One migration with the `profiles` table, `is_admin()`, `is_active()`, row-level security and the admin functions

## Copy it into an app

See [ADOPTION.md](ADOPTION.md). In short: copy `src/starter/`, `src/starter.config.js` and the migration, then add two lines to your routes.

## Run the demo

```bash
npm install
cp .env.example .env.local   # add your Supabase URL and publishable key
npm run dev                  # http://localhost:5173
```

Apply `supabase/migrations/` to the Supabase project, open `/setup` and create your admin account right away. Until you do, anyone who finds the page can claim it, so keep the deployment private (Vercel's deployment protection works) until you've claimed it.

## Checks

```bash
npm run lint
npm test
npm run build
npm run test:db   # needs a disposable local Postgres 15+; see supabase/tests/run.sh
```

## Project docs

- [ADOPTION.md](ADOPTION.md): copying the starter into an app, with notes for PitchKit and Lost Plates
- [DEPLOYMENT_PORTABILITY.md](DEPLOYMENT_PORTABILITY.md): hosting requirements, branding and untested areas
- [AGENTS.md](AGENTS.md): instructions for coding agents
- [CONTRIBUTING.md](CONTRIBUTING.md), [SPRINTS.md](SPRINTS.md), [BACKLOG.md](BACKLOG.md), [RELEASES.md](RELEASES.md), [SECURITY.md](SECURITY.md)
