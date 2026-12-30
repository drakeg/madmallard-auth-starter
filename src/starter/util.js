// Pure helpers, kept free of React and browser globals so node --test can run them.

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const MIN_PW = 8

// Only allow in-site redirects after sign-in. Browsers read "/\" as "//".
export function safeNext(next, fallback) {
  return next && /^\/(?![/\\])/.test(next) ? next : fallback
}

export const cleanTag = (v, max = 40) =>
  (v || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max) || null

// WCAG contrast of a #rrggbb color against white. Links and buttons need 4.5 or more.
export function contrastOnWhite(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

// One-time tokens arrive after the "#", as in /reset#token=abc.
export const hashToken = (hash) => new URLSearchParams((hash || '').replace(/^#/, '')).get('token')

// The server's messages for these codes are written for people. Anything else gets a plain one.
const READABLE = new Set(['bad_email', 'weak_password', 'email_taken', 'setup_done', 'bad_login', 'disabled', 'unconfirmed',
  'rate_limited', 'bad_token', 'no_mail', 'no_database', 'wrong_password', 'signed_out'])
export function friendly(err) {
  if (READABLE.has(err?.code)) return err.message
  if (err?.message?.includes('signups are closed')) return 'New accounts are closed right now.'
  return 'Something went wrong. Check your connection and try again.'
}
