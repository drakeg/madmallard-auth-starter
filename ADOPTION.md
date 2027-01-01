# Adopting the starter

For Vite + React apps on any PostgreSQL 15+: your own server, Docker or Neon. No outside login service.

## Steps

1. Copy `server/`, `api/`, `db/`, `src/starter/`, `src/starter.config.js`, `server.config.js`, `vite.config.js` and `vercel.json`. Put your own tables in later files, such as `db/migrations/0003_things.sql`.
2. `npm install pg bcryptjs nodemailer`, and set `DATABASE_URL` on the server. See `.env.example`.
3. Edit `src/starter.config.js` (app name, `appPath`, storage prefix, sign-up fields) and `server.config.js` (the tables and functions the browser may reach).
4. Wrap the app in `AuthProvider` and hand paths to the starter first:

   ```jsx
   const path = usePath()
   const page = starterRoute(path)
   if (page) return page
   if (path.startsWith('/app')) return <RequireAuth><YourApp /></RequireAuth>
   ```

5. Make sure the host rewrites unknown paths to `index.html` (`vercel.json` here does).
6. Call `recordView('/')` on your front page for the stats, and put `<RemovalForm />` on your privacy page.
7. Match your app's look by setting the `--st-*` variables on `:root` in your own CSS. Admins can change the name, logo and accent color at `/admin/settings`. If your repo has its own license, update `license` in the config.
8. Optional: set `SMTP_URL`, `MAIL_FROM` and `APP_URL` to confirm new addresses and let people reset their own password. Forms that send email take at least two seconds, so they don't reveal who has an account; allow for that in your own tests with `createApi(config, { pad: 0 })`. If mail can't be sent, the person sees the usual message and the server log has the reason.
9. Deploy, and create the admin at `/setup` immediately. Migrations run on the first request.

To update later, replace `server/`, `src/starter/` and the starter's own files in `db/` with the new version. Keep app changes out of them.

## Your own tables

Use `is_active()` in every policy, so the rule holds in the database too:

```sql
create policy "own notes" on public.notes for all to app_user
  using (user_id = (select app_auth.uid()) and public.is_active())
  with check (user_id = (select app_auth.uid()) and public.is_active());
```

Then grant the table to `app_user` and add it to `server.config.js`. Reference `app_auth.users (id) on delete cascade` so a removal request deletes the rows.

To create app rows at sign-up, add your own trigger on `public.profiles` rather than editing the starter's:

```sql
create function public.create_workspace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.workspaces (owner_id, name)
  select new.id, left(coalesce(u.raw_user_meta_data->>'workspace', ''), 120) from app_auth.users u where u.id = new.id;
  return new;
end $$;
revoke all on function public.create_workspace() from public;
create trigger create_workspace after insert on public.profiles
  for each row execute function public.create_workspace();
```

## Closing sign-ups

Turning off "Let new people sign up" makes the database refuse every new account, whatever creates it.

## Removal requests

"Delete data" deletes the account and calls `public.delete_email_data(email)`. By default that clears `public.leads` if the table exists. If you store emails anywhere else, replace the function in an app migration. Re-running the starter migration never overwrites your version.

## Extra admin pages

```jsx
starterRoute(path, { adminPages: [{ to: '/admin/founding', label: 'Founding list', Page: Founding }] })
```

Back each one with a policy or function that checks `public.is_admin()`.

## Admin recovery

Locked out, or email isn't set up? On any machine that can reach the database:

```bash
DATABASE_URL=postgres://... npm run reset-link -- you@example.com https://your-site.example
```

It prints a link that works once, for an hour. If the first admin mistyped their email, sign up normally with the right address and then run:

```sql
update public.profiles set is_admin = true, is_owner = true where email = 'you@example.com';
```

To add ordinary admins, the owner uses **Make admin** at `/admin`.

## Moving an app off Supabase Auth

The database can stay where it is. Supabase works as plain PostgreSQL.

1. Follow the steps above. Rewrite the app's old migrations for fresh installs: `auth.uid()` becomes `app_auth.uid()`, `auth.users` becomes `app_auth.users`, `authenticated` becomes `app_user` and `anon` becomes `app_anon`.
2. List those files in `db/supabase-baseline.json`. They're marked as applied on a converted database instead of running again.
3. Replace `supabase.from()` and `.rpc()` with `api.from()` and `api.rpc()`. Related rows inside `select()` aren't supported, so use a second query or an SQL function.
4. Back up the database.
5. Set `DATABASE_URL` for production and deploy. The first request copies the accounts, moves foreign keys, policies, functions, triggers and grants over, and marks the old migrations as applied, all in one transaction. If anything can't be converted, nothing changes and the server log says why.

People keep their password and sign in again once. Preview deployments refuse to convert, so they can't break the live site.

After that, Supabase's own API roles have no access to the app's tables, so the old version of the site stops working. To go back, restore the backup from step 4. `auth.users` isn't changed, apart from the app's own triggers moving off it. Once you're happy, you can delete its rows.

Edge Functions, Storage and Realtime are separate Supabase features and need their own replacement.
