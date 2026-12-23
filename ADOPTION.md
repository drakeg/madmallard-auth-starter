# Adopting the starter

For Vite + React apps on Supabase.

## Steps

1. Copy `src/starter/`, `src/starter.config.js` and `supabase/migrations/20261222000000_auth_admin_starter.sql`. If your newest migration is dated later, rename the copy so it runs last.
2. `npm install @supabase/supabase-js`, and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Edit `src/starter.config.js`: app name, `appPath`, storage prefix, sign-up fields.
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
8. In Supabase, under Authentication: turn on "Confirm email", set the Site URL, and allow redirects to `<appPath>`, `/admin` and `/reset`. Set up custom SMTP before launch, because the built-in mailer is for testing.
9. Apply the migration, deploy, and create the admin at `/setup` immediately.

To update later, replace `src/starter/` with the new version. Keep app changes out of that folder.

## Your own tables

Use `is_active()` in every policy, so a disabled user is shut out before their token expires:

```sql
create policy "own notes" on public.notes for all to authenticated
  using (user_id = (select auth.uid()) and public.is_active())
  with check (user_id = (select auth.uid()) and public.is_active());
```

Reference `auth.users (id) on delete cascade` so a removal request deletes the rows.

To create app rows at sign-up, add your own trigger on `public.profiles` rather than editing the starter's:

```sql
create function public.create_workspace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.workspaces (owner_id, name)
  select new.id, left(coalesce(u.raw_user_meta_data->>'workspace', ''), 120) from auth.users u where u.id = new.id;
  return new;
end $$;
revoke all on function public.create_workspace() from public, anon, authenticated;
create trigger create_workspace after insert on public.profiles
  for each row execute function public.create_workspace();
```

## Closing sign-ups

Turning off "Let new people sign up" makes the database refuse every new account, including ones created or invited from the Supabase dashboard.

## Removal requests

"Delete data" deletes the account and calls `public.delete_email_data(email)`. By default that clears `public.leads` if the table exists. If you store emails anywhere else, replace the function in an app migration. Re-running the starter migration never overwrites your version.

## Extra admin pages

```jsx
starterRoute(path, { adminPages: [{ to: '/admin/founding', label: 'Founding list', Page: Founding }] })
```

Back each one with a policy or function that checks `public.is_admin()`.

## Admin recovery

If the first admin mistyped their email or lost access, sign up normally with the right address, confirm it, then run this in the Supabase SQL editor:

```sql
update public.profiles set is_admin = true, is_owner = true where email = 'you@example.com';
```

To add ordinary admins, the owner uses **Make admin** at `/admin`.

## PitchKit

PitchKit already has accounts, a token-based `/setup` and a `public.admins` table. The migration applies cleanly on top of its schema.

- In the same migration, right after the starter's SQL, carry the admin over as owner. Otherwise `/setup` reopens:

  ```sql
  update public.profiles set is_admin = true, is_owner = true where id in (select user_id from public.admins);
  ```

- Replace `src/auth/` with the starter. This drops the setup token.
- PitchKit offers emailed sign-in links and the starter doesn't. Keep that option in PitchKit, or point those users to `/reset` to set a password.
- Turn `src/lib/supabase.js` into `export { sb as supabase } from '../starter/client'` so there's only one client.
- Its visits live in `page_visits` with a `ref` column. Either switch to `recordView()` or keep its own funnel view; `/admin/stats` reads `page_views`.
- Add `public.is_active()` to the `prospects` policy.

## Lost Plates

Lost Plates is static HTML with Vercel functions on Neon, so these files don't drop in. It already has first-run setup, sign-in and an admin page of its own. Adopting the starter means moving it to Vite, React and Supabase first, which is only worth doing if it needs public user accounts.
