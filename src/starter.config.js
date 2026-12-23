// Per-app settings. This file belongs to the app: copying a newer src/starter/
// over the old one never touches it.
export const config = {
  name: 'Auth Starter', // default until an admin sets one at /admin/settings
  appPath: '/app', // where people land after signing in
  signupIntro: 'Create an account with your email and a password.',
  storagePrefix: 'mmas', // prefix for localStorage and sessionStorage keys
  removalDays: 7, // default; also editable at /admin/settings
  license: { label: 'MIT License', url: 'https://github.com/drakeg/madmallard-auth-starter/blob/main/LICENSE' },
  // Extra sign-up fields. Values land in the user's metadata; `name` is also
  // copied to profiles.name by the database trigger.
  signupFields: [{ key: 'name', label: 'Your name', autoComplete: 'name' }],
}
