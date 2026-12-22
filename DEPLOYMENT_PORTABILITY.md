# Independent deployment and branding

This repo follows the [Mad Mallard portability standard](https://github.com/drakeg/madmallard-repository-standards/blob/main/DEPLOYMENT_PORTABILITY.md). This page records how it applies here and what's still missing.

## What an operator needs

- Node 22 or later to build
- A Supabase project of their own, hosted or [self-hosted](https://supabase.com/docs/guides/self-hosting)
- Any static host that rewrites unknown paths to `index.html`. `vercel.json` does this for Vercel.
- An SMTP provider set in Supabase, for confirmation and reset emails

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Read at build time and bundled into the page |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Public by design. Never a secret or service-role key. |

Nothing here calls a Mad Mallard service.

## Why Supabase is required

The starter relies on Supabase Auth and on row-level security with `auth.uid()`. That keeps password hashing, sessions and email flows in a maintained service and access rules in the database. The limit is that other databases and auth providers aren't supported. Self-hosted Supabase is the route for operators who don't want the managed service.

## Branding

Admins set the app name, logo, accent color and support email at `/admin/settings`, with no rebuild. Defaults are neutral. Developer credit appears only in the footer. Supabase sends its own emails, so brand those under Authentication, Email templates.

## Data

All data stays in the operator's Supabase project. Back up with `supabase db dump` or the project's backups, and include the `auth` schema, since `profiles` depends on it. To roll back the app, redeploy the previous build.

## Release checklist

| Item | Status |
| --- | --- |
| Clean install, setup, repeat and concurrent setup | Tested on plain Postgres with a stand-in for Supabase's `auth` schema |
| Install over existing users, and re-run | Tested the same way |
| Live hosted Supabase project, real emails | Not tested |
| Self-hosted Supabase | Not tested |
| Backup and restore | Not tested |
| Custom, missing and invalid branding | Tested in a browser |
| Container image and Compose example | Not provided; see BACKLOG.md |
