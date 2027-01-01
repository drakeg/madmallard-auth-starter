# Instructions for coding agents

Read this before changing anything in this repo.

## What this is

A copyable auth and admin starter for Mad Mallard apps (Vite, React, Node, PostgreSQL). `src/starter/`, `server/` and `db/` are the product. Everything else in `src/` is a demo.

## Standards

Follow the Mad Mallard Development Standards in https://github.com/drakeg/madmallard-repository-standards unless this file says otherwise. In short: build, deploy, test, fix and redeploy quickly; keep SPRINTS.md, BACKLOG.md and RELEASES.md current; open reviewable PRs and include the PR link in every progress update.

## Layout

- `src/starter.config.js`: per-app settings. The only starter file an app edits.
- `src/starter/index.js`: the public API. Apps import from here only.
- `src/starter/client.js`: calls to the app's own API: `auth`, `api.from()`, `api.rpc()`, `q()`
- `src/starter/auth.jsx`: `AuthProvider` and `useAuth` (user, profile with `is_admin`, whether email works)
- `src/starter/AuthPages.jsx`: sign up, sign in, reset, confirm, first-run setup, `RequireAuth`
- `src/starter/Admin.jsx`: users, stats, removal requests, settings, activity, plus app pages passed in as `adminPages`
- `src/starter/settings.jsx`: branding and settings from `app_settings`, over the config defaults
- `src/starter/routes.jsx`: `starterRoute(path)`, which returns a page or null
- `src/starter/router.jsx`: small history router. No router dependency.
- `src/starter/track.js`: UTM capture, A/B version, `recordView()`
- `src/starter/util.js`: pure helpers with tests
- `src/App.jsx`, `src/main.jsx`: the demo app
- `server.config.js`: the tables and functions a browser may reach. Belongs to the app.
- `server/api.js`: accounts, sessions, rate limits and data access. `password.js`, `mail.js`, `data.js` and `migrate.js` support it.
- `server/index.js` (Node), `api/index.js` (Vercel) and `vite.config.js` (development) all run the same API
- `db/migrations/`: schema, RLS and functions, applied once each by `server/migrate.js`
- `db/convert-supabase.sql`: moves an existing Supabase Auth app over
- `db/tests/`, `server/api.test.js`: database rules and end-to-end API tests

## Rules for the starter folder

- Nothing app-specific goes in `src/starter/`. Add a config option, a parameter or a database hook instead.
- Authentication stays in this repo's own code and tables. Never add a vendor's auth service.
- Every CSS class and variable starts with `st-`, so it can't clash with an app's styles.
- No new runtime dependencies without a strong reason.
- Once an app has applied a migration, don't edit it. Add a new one.

## Data and security rules

- Every table has RLS. Never add a policy without a `to app_user` or `to app_anon` role and an owner or admin check.
- PostgreSQL lets everyone execute new functions. Revoke by name, then grant only what's needed to `app_anon` or `app_user`.
- Browser requests only ever run through `asUser()`. Nothing in `app_auth` is granted to those roles except `app_auth.uid()`.
- Session cookies and emailed tokens are stored as hashes. Never log a token, password or email address. Writes use column-level grants.
- Admin is checked server-side with `public.is_admin()` in every admin function and policy. Hiding a page in React is not a security control.
- Anything that answers about an email address goes through `quietly()` in `server/api.js`, so time and errors don't reveal who has an account.
- `is_admin`, `is_owner` and `disabled_at` are never writable from the browser.
- First admin: `/setup` signs up with `setup_admin=true`, which only counts while no admin exists. An advisory lock makes simultaneous attempts take turns. No setup token, by design.
- Only the owner can change roles or disable an admin. Being an admin doesn't make someone the owner.
- Every admin function that changes something calls `log_admin()`. Never write an email address or a secret into the log.
- `app_settings` is public. Don't add anything private to it.
- No secret belongs in the browser: never prefix one with `VITE_`.
- Any SQL change needs a matching check in `db/tests/starter.test.sql`, and any API change a check in `server/api.test.js`.

## Portability and branding

Follow DEPLOYMENT_PORTABILITY.md. No Mad Mallard name in headers or titles; credit goes in the footer only. Update its checklist when something is tested.

## Review before merge

After tests pass, review the final diff with OpenCodeReview delegation, or an equivalent documented review if it isn't available, as set out in the [central review policy](https://github.com/drakeg/madmallard-repository-standards/blob/main/CODE_REVIEW.md). Fix verified security and correctness problems, retest, and record the reviewed SHA and findings in the PR.

## Copy

Plain and specific. No em dashes, no "not X but Y" lines, no stock AI words.

## Pace

Work in large batches. A PR can and should cover several sprint items at once.

## Checks before a PR

```bash
npm run lint
npm test
npm run build
npm run test:db
TEST_DATABASE_URL=postgres://... npm run test:api
```

Check every UI change at 1360px and 390px wide, including `/setup` and `/admin`.
