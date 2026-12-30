// Per-app server settings. Like src/starter.config.js, this belongs to the app.
// Only the tables and SQL functions named here can be reached from the browser, and the
// database still checks grants and row-level security on every request.
export default {
  name: 'Auth Starter', // used in emails until an admin sets a name
  tables: ['profiles', 'registrations', 'page_views', 'removal_requests', 'app_settings'],
  functions: ['admin_exists', 'admin_users', 'admin_set_disabled', 'admin_set_admin', 'admin_save_settings',
    'admin_activity', 'admin_stats', 'admin_handle_removal'],
}
