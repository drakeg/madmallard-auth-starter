# Independent deployment and branding

This repo follows the [Mad Mallard portability standard](https://github.com/drakeg/madmallard-repository-standards/blob/main/DEPLOYMENT_PORTABILITY.md). This page records how it applies here and what's still missing.

## What an operator needs

- Node 20 or later
- PostgreSQL 15 or later, from any provider, with a user that owns the database and can create roles
- Either a machine to run `npm start` on, or Vercel
- Optional: any SMTP provider, for confirmation and reset emails

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Server only. Never prefix it with `VITE_`. |
| `APP_URL` | For email, or HTTPS behind a proxy | Public address of the site |
| `SMTP_URL`, `MAIL_FROM` | No | Without them, accounts work right away and resets use `npm run reset-link` |
| `TRUST_PROXY` | Behind your own proxy | `1` if it sets `X-Forwarded-For` and `X-Forwarded-Proto` |
| `PORT`, `DATABASE_POOL_MAX`, `AUTO_MIGRATE` | No | Defaults: 3000, 5, on |

Nothing here calls a Mad Mallard service.

## Authentication

Built in, as the [central standard](https://github.com/drakeg/madmallard-repository-standards) requires. Accounts, sessions and tokens live in the `app_auth` schema and `server/` does the rest, using Node's own scrypt. The database must be PostgreSQL because access rules use row-level security.

## Branding

Admins set the app name, logo, accent color and support email at `/admin/settings`, with no rebuild. Defaults are neutral. Developer credit appears only in the footer. Emails use the app name set there.

## Data

All data stays in the operator's database. Back up with `pg_dump`, which includes the `app_auth` schema. To roll back the app, redeploy the previous build.

## Release checklist

| Item | Status |
| --- | --- |
| Clean install, setup, repeat and concurrent setup | Tested on PostgreSQL 16, through the API and in a browser |
| Install over existing users, and re-run | Tested the same way |
| Converting a Supabase Auth database | Tested against a stand-in for Supabase's schema, not a live project |
| Vercel deployment, Neon, real SMTP | Not tested |
| Backup and restore | Not tested |
| Custom, missing and invalid branding | Tested in a browser |
| Container image and Compose example | Not provided; see BACKLOG.md |
