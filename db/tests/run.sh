#!/usr/bin/env bash
# Usage: PGHOST=... PGPORT=... PGUSER=postgres npm run test:db
# Needs a disposable local Postgres 15+. Drops and recreates the database starter_test.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGUSER="${PGUSER:-postgres}" PGOPTIONS="-c client_min_messages=warning"
P="psql -v ON_ERROR_STOP=1 -qX -d starter_test"
OLD="'00000000-0000-0000-0000-000000000001', 'Old@Example.com'"
LEADS="create table public.leads (id bigint generated always as identity primary key, email text); insert into public.leads (email) values ('Lead@Example.com'), ('other@example.com')"
fresh() { psql -v ON_ERROR_STOP=1 -qX -d postgres -c 'drop database if exists starter_test' -c 'create database starter_test'; }
migrate() { node -e "
  const { migrate } = await import(process.cwd() + '/server/migrate.js'); const { default: pg } = await import('pg')
  const pool = new pg.Pool({ database: 'starter_test', host: process.env.PGHOST || '/var/run/postgresql' })
  try { await migrate(pool, { log() {} }) } finally { await pool.end() }" --input-type=module; }

# 1. New install on plain Postgres, with one account from before the admin tables.
fresh
$P -c 'create table public.app_migrations (name text primary key, applied_at timestamptz not null default now())' -f db/migrations/0001_auth.sql \
   -c "insert into public.app_migrations (name) values ('0001_auth.sql')" -c "insert into app_auth.users (id, email) values ($OLD)" -c "$LEADS"
migrate
$P -o /dev/null -f db/tests/starter.test.sql
echo "ok: new install"

# 2. Starting again changes nothing.
migrate
[ "$($P -tA -c 'select count(*) from public.profiles where is_owner')" = "1" ] || { echo "re-run FAILED"; exit 1; }
echo "ok: safe to start twice"

# 3. A database built on Supabase Auth converts in place and then passes the same rules.
fresh
$P -f db/tests/legacy/supabase-stub.sql -c "insert into auth.users (id, email, encrypted_password) values ($OLD, '\$2a\$10\$abc')" -c "$LEADS" -f db/tests/legacy/supabase-schema.sql
if VERCEL_ENV=preview migrate 2>/dev/null; then echo "preview must not convert FAILED"; exit 1; fi
migrate
STATE=$($P -tA -c "select (select password_hash = '\$2a\$10\$abc' and email = 'old@example.com' from app_auth.users)
  || ',' || (select count(*) from pg_constraint where confrelid = 'auth.users'::regclass)
  || ',' || (select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal)
  || ',' || (select count(*) from pg_policies where roles && '{anon,authenticated}')
  || ',' || (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosrc ~ '\mauth\.')
  || ',' || (select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated'))
  || ',' || (select count(*) from information_schema.role_routine_grants where routine_schema = 'public' and grantee in ('anon', 'authenticated'))")
[ "$STATE" = "true,0,0,0,0,0,0" ] || { echo "convert FAILED ($STATE)"; exit 1; }
$P -o /dev/null -f db/tests/starter.test.sql
echo "ok: converted from Supabase Auth"
echo "ALL DB TESTS PASSED"
