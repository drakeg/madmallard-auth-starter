# Sprints

## Sprint 0: extract the starter from ChaseList

- [x] Auth pages, `RequireAuth`, router and first-run `/setup` in one copyable folder
- [x] Admin area: users, stats, removal requests, and a slot for app pages
- [x] Migration: `profiles`, `is_admin()`, RLS, admin functions; safe on projects that already have users
- [x] `/login` goes to `/setup` on a fresh install; simultaneous setups can't both win
- [x] Owner and admin roles, settings and branding in the browser, activity log
- [x] Database tests on plain Postgres, unit tests, CI
- [x] Adoption guide
- [x] Portability notes and neutral default branding
- [ ] Run it against a live Supabase project, including real confirmation and reset emails

Done when: a fresh Supabase project plus this repo gives a working admin in a few minutes.

## Sprint 1: first adoption

- [ ] Move PitchKit onto the starter (see ADOPTION.md)
- [ ] Decide whether Lost Plates needs user accounts, and so a move to this stack
