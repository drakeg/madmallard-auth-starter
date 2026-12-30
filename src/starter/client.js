// Talks to this app's own server (server/api.js) on the same site. The session is an
// HttpOnly cookie, so no token is ever visible to JavaScript.

// Returns { data, error } and never throws; error has { code, message }.
async function call(route, body = {}, opts = {}) {
  try {
    const res = await fetch(`/api/${route}`, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...opts,
    })
    const out = await res.json()
    if (out.error?.code === 'signed_out') announce(null)
    return { data: out.data ?? null, error: out.error ?? null }
  } catch {
    return { data: null, error: { code: 'network', message: 'Couldn\'t reach the server.' } }
  }
}

const listeners = new Set()
const announce = (user) => listeners.forEach((fn) => fn(user))
const account = async (route, body) => {
  const out = await call(`auth/${route}`, body)
  if (out.data?.user) announce(out.data.user)
  return out
}

export const auth = {
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  session: () => call('auth/session'), // { user, mail }
  signUp: (b) => account('signup', b), // { email, password, meta, setup }
  signIn: (email, password) => account('login', { email, password }),
  signOut: async (everywhere = false) => { const out = await call('auth/logout', { everywhere }); if (!out.error) announce(null); return out },
  confirm: (token) => account('confirm', { token }),
  resend: (email) => call('auth/resend', { email }),
  forgot: (email) => call('auth/forgot', { email }),
  reset: (token, password) => account('reset', { token, password }),
  changePassword: (current, password) => call('auth/password', { current, password }),
  changeEmail: (email, password) => account('email', { email, password }),
}

// api.from('things').select('id, name').eq('id', 1).order('name').limit(10)
// api.from('things').insert(row) / .update(values).eq(...) / .delete().eq(...)
// Add .select() to a write to get the rows back, .single() or .maybeSingle() for one row.
class Query {
  constructor(table) { this.q = { table, op: 'select', filters: [], order: [] }; this.one = null }
  select(cols = '*') { this.q.select = cols; return this }
  insert(values) { Object.assign(this.q, { op: 'insert', values }); return this }
  update(values) { Object.assign(this.q, { op: 'update', values }); return this }
  delete() { this.q.op = 'delete'; return this }
  filter(op, col, v) { this.q.filters.push([op, col, v]); return this }
  eq(c, v) { return this.filter('eq', c, v) }
  neq(c, v) { return this.filter('neq', c, v) }
  gt(c, v) { return this.filter('gt', c, v) }
  gte(c, v) { return this.filter('gte', c, v) }
  lt(c, v) { return this.filter('lt', c, v) }
  lte(c, v) { return this.filter('lte', c, v) }
  ilike(c, v) { return this.filter('ilike', c, v) }
  in(c, v) { return this.filter('in', c, v) }
  is(c, v) { return this.filter('is', c, v) }
  notNull(c) { return this.filter('not_null', c) }
  order(col, { ascending = true } = {}) { this.q.order.push([col, ascending]); return this }
  limit(n) { this.q.limit = n; return this }
  asVisitor() { this.q.anon = true; return this }
  single() { this.one = 'required'; return this }
  maybeSingle() { this.one = 'optional'; return this }
  async run(opts) {
    const out = await call('db', this.q, opts)
    if (out.error || !this.one) return out
    if (out.data.length > 1 || (this.one === 'required' && !out.data.length)) return { data: null, error: { code: 'not_one', message: 'Expected one row.' } }
    return { data: out.data[0] ?? null, error: null }
  }
  then(ok, fail) { return this.run().then(ok, fail) }
}

export const api = {
  from: (table) => new Query(table),
  rpc: (name, args) => call(`rpc/${name}`, args),
}

// Insert as a visitor even when someone is signed in: those tables only accept visitors.
export async function anonInsert(table, row, opts) {
  await q(api.from(table).insert(row).asVisitor().run(opts))
}

export const saveRemovalRequest = (email) => anonInsert('removal_requests', { email })

// Throws on error so callers can use try/catch.
export async function q(promise) {
  const { data, error } = await promise
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return data
}
