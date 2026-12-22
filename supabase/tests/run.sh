#!/usr/bin/env bash
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
# Needs a disposable local Postgres 15+. Drops and recreates the database starter_test.
set -euo pipefail
cd "$(dirname "$0")"
export PGUSER="${PGUSER:-postgres}" PGOPTIONS="-c client_min_messages=warning"
P="psql -v ON_ERROR_STOP=1 -qX -d starter_test"
MIGRATION=../migrations/20261222000000_auth_admin_starter.sql
fresh() {
  psql -v ON_ERROR_STOP=1 -qX -d postgres -c 'drop database if exists starter_test' -c 'create database starter_test'
  $P -f stub.sql
}

# 1. Install over an existing app: a user and a leads table are already there.
fresh
$P -c "insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'Old@Example.com')" \
   -c "create table public.leads (id bigint generated always as identity primary key, email text)" \
   -c "insert into public.leads (email) values ('Lead@Example.com'), ('other@example.com')"
$P -f "$MIGRATION"
$P -o /dev/null -f starter.test.sql
echo "ok: rules, setup, admin and removal"

# 2. Running the migration again keeps the owner, the settings and an app's own delete_email_data().
$P -c "create or replace function public.delete_email_data(e text) returns void language sql as 'select null::void /* app version */'"
$P -f "$MIGRATION"
STATE=$($P -tA -c "select (select count(*) from public.profiles where is_owner) || ',' || (select app_name from public.app_settings) || ',' || (prosrc like '%app version%') from pg_proc where proname = 'delete_email_data'")
[ "$STATE" = "1,Acme,true" ] || { echo "re-run FAILED ($STATE)"; exit 1; }
echo "ok: safe to run twice"

# 3. Eight simultaneous /setup sign-ups produce exactly one admin.
fresh
$P -f "$MIGRATION"
pids=()
for i in $(seq 8); do
  $P -c "begin; insert into auth.users (email, raw_user_meta_data) values ('s$i@example.com', '{\"setup_admin\":\"true\"}'); select pg_sleep(0.2); commit;" -o /dev/null &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
STATE=$($P -tA -c "select count(*) filter (where is_admin) || ',' || count(*) from public.profiles")
[ "$STATE" = "1,8" ] || { echo "concurrency FAILED ($STATE)"; exit 1; }
echo "ok: concurrent setup has one winner"
echo "ALL DB TESTS PASSED"
