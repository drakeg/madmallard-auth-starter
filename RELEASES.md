# Releases

## Unreleased

- **Breaking:** authentication is now built in. Supabase Auth and `@supabase/supabase-js` are gone, and any PostgreSQL 15+ works. `sb` is now `api` and `auth`, and `useAuth()` returns `user` instead of `session`. See "Moving an app off Supabase Auth" in ADOPTION.md.
- First version, extracted from ChaseList: email and password auth pages, first-run setup, `RequireAuth`, owner and admin roles, admin area with settings and activity log, removal form and the migration.
