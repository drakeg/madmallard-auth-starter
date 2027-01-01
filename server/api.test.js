// End to end against a real database. Needs TEST_DATABASE_URL, a disposable one: it gets wiped.
import assert from 'node:assert/strict'
import http from 'node:http'
import { after, before, test } from 'node:test'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'
import pg from 'pg'
import config from '../server.config.js'

const URL_ = process.env.TEST_DATABASE_URL
const skip = URL_ ? false : 'TEST_DATABASE_URL is not set'
let base, server, handle, closePool, admin
const mails = []
const PAD = 300
let sendMail = async (m) => { mails.push(m) }
const sql = (q, p) => admin.query(q, p)

// One browser: keeps its cookie.
function browser() {
  let cookie = ''
  const call = async (route, body = {}, headers = {}) => {
    const res = await fetch(`${base}/api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie, ...headers }, body: JSON.stringify(body) })
    const set = res.headers.getSetCookie()[0]
    if (set) cookie = set.split(';')[0]
    return { status: res.status, set, ...(await res.json()) }
  }
  return Object.assign(call, { cookie: (v) => { if (v !== undefined) cookie = v; return cookie } })
}
const lastToken = () => mails.at(-1).text.match(/#token=(\S+)/)[1]
const mailOn = () => Object.assign(process.env, { SMTP_URL: 'smtp://test', MAIL_FROM: 'App <a@example.com>', APP_URL: base })
const mailOff = () => { delete process.env.SMTP_URL }
const clearLimits = () => sql('delete from app_auth.attempts')

before(async () => {
  if (skip) return
  process.env.DATABASE_URL = URL_
  nodemailer.createTransport = () => ({ sendMail: (m) => sendMail(m) })
  admin = new pg.Pool({ connectionString: URL_, max: 2 })
  await sql('drop schema if exists app_auth cascade; drop schema public cascade; create schema public')
  const { createApi } = await import('./api.js')
  const { nodeHandler } = await import('./node.js')
  ;({ closePool } = await import('./db.js'))
  handle = createApi(config, { pad: PAD })
  server = http.createServer(nodeHandler(handle))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { if (skip) return; server.close(); await closePool(); await admin.end() })

const PW = 'correct horse'
const boss = browser()

test('first run: simultaneous setups have one winner, signed in right away', { skip }, async () => {
  assert.equal((await boss('rpc/admin_exists')).data, false)
  const tries = await Promise.all(Array.from({ length: 6 }, (_, i) => { const b = browser(); return b('auth/signup', { email: `boss${i}@example.com`, password: PW, setup: true }).then((r) => ({ b, r })) }))
  const won = tries.filter((t) => t.r.status === 200)
  assert.equal(won.length, 1)
  assert.ok(tries.filter((t) => t !== won[0]).every((t) => t.r.error.code === 'setup_done'))
  assert.equal((await sql('select count(*)::int n from app_auth.users')).rows[0].n, 1, 'losers leave no account behind')
  assert.match(won[0].r.set, /HttpOnly; SameSite=Lax/)
  boss.cookie(won[0].b.cookie())
  assert.equal((await boss('rpc/admin_users', { q: '' })).data.length, 1)
})

test('sign-up without email set up, own data only, no self-made admins', { skip }, async () => {
  const amy = browser()
  const r = await amy('auth/signup', { email: ' Amy@Example.com ', password: PW, meta: { name: 'Amy', setup_admin: 'true' } })
  assert.equal(r.data.user.email, 'amy@example.com')
  const me = await amy('db', { table: 'profiles', op: 'select' })
  assert.deepEqual(me.data.map((p) => [p.name, p.is_admin]), [['Amy', false]])
  assert.equal((await amy('rpc/admin_users', {})).status, 403)
  assert.equal((await amy('db', { table: 'profiles', op: 'update', values: { is_admin: true }, filters: [['eq', 'id', r.data.user.id]] })).status, 403)
  const upd = await amy('db', { table: 'profiles', op: 'update', values: { name: 'Amy B' }, filters: [['eq', 'id', r.data.user.id]], select: 'name' })
  assert.deepEqual(upd.data, [{ name: 'Amy B' }])
  assert.equal((await browser()('auth/signup', { email: 'amy@example.com', password: PW })).error.code, 'email_taken')
  assert.equal((await browser()('auth/signup', { email: 'x@example.com', password: 'short' })).error.code, 'weak_password')
})

test('visitors reach only what is listed and granted', { skip }, async () => {
  const v = browser()
  assert.equal((await v('db', { table: 'app_settings', op: 'select' })).data.length, 1)
  assert.equal((await v('db', { table: 'removal_requests', op: 'insert', values: { email: 'amy@example.com' }, anon: true })).status, 200)
  assert.equal((await v('db', { table: 'removal_requests', op: 'select' })).status, 403)
  for (const table of ['app_migrations', 'admin_audit', 'users', 'app_auth.users', 'profiles"; drop table x; --', '__proto__']) assert.equal((await v('db', { table, op: 'select' })).status, 404, table)
  for (const fn of ['log_admin', 'delete_email_data', 'pg_sleep', 'constructor']) assert.equal((await v(`rpc/${fn}`, {})).status, 404, fn)
  for (const q of [{ select: 'app_name, (select 1)' }, { filters: [['eq', 'id) or (true', 1]] }, { filters: [['=', 'id', 1]] }, { order: [['id; drop table x', true]] }]) {
    assert.equal((await v('db', { table: 'app_settings', op: 'select', ...q })).status, 400, JSON.stringify(q))
  }
  assert.equal((await v('rpc/admin_exists', { 'a => 1) --': 1 })).status, 400)
  assert.equal((await boss('db', { table: 'profiles', op: 'delete' })).error.code, 'bad_request', 'a delete needs a filter')
})

test('cross-site requests are refused', { skip }, async () => {
  assert.equal((await boss('auth/logout', {}, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await boss('auth/logout', {}, { origin: 'null' })).status, 403)
  assert.equal((await boss('auth/logout', {}, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await fetch(`${base}/api/auth/session`)).status, 405)
  assert.ok((await boss('auth/session', {}, { origin: base })).data.user)
})

test('sign in, sign out, and revoked cookies stop working', { skip }, async () => {
  const a = browser()
  const bad = await a('auth/login', { email: 'amy@example.com', password: 'wrong password' })
  const nobody = await a('auth/login', { email: 'nobody@example.com', password: 'wrong password' })
  assert.deepEqual(bad.error, nobody.error)
  assert.equal((await a('auth/login', { email: 'AMY@example.com', password: PW })).status, 200)
  const stolen = a.cookie()
  await a('auth/logout')
  const thief = browser(); thief.cookie(stolen)
  assert.equal((await thief('auth/session')).data.user, null)
  assert.equal((await sql("select count(*)::int n from app_auth.sessions where token_hash = $1", [stolen.split('=')[1]])).rows[0].n, 0, 'raw tokens are never stored')
})

test('changing a password needs the old one and signs out other devices', { skip }, async () => {
  const a = browser(), b = browser()
  await a('auth/login', { email: 'amy@example.com', password: PW }); await b('auth/login', { email: 'amy@example.com', password: PW })
  assert.equal((await a('auth/password', { current: 'nope', password: 'new password 1' })).error.code, 'wrong_password')
  assert.equal((await a('auth/password', { current: PW, password: 'new password 1' })).status, 200)
  assert.ok((await a('auth/session')).data.user)
  assert.equal((await b('auth/session')).data.user, null)
})

test('disabling an account ends its sessions', { skip }, async () => {
  const a = browser()
  const { data: { user } } = await a('auth/login', { email: 'amy@example.com', password: 'new password 1' })
  assert.equal((await boss('rpc/admin_set_disabled', { target: user.id, disabled: true })).status, 200)
  assert.equal((await a('auth/session')).data.user, null)
  assert.equal((await a('auth/login', { email: 'amy@example.com', password: 'new password 1' })).error.code, 'disabled')
  await boss('rpc/admin_set_disabled', { target: user.id, disabled: false })
  assert.equal((await a('auth/login', { email: 'amy@example.com', password: 'new password 1' })).status, 200)
})

test('email on: confirm first, links work once, reset signs out everyone', { skip }, async () => {
  await clearLimits(); mailOn()
  try {
    const c = browser()
    const r = await c('auth/signup', { email: 'cat@example.com', password: PW })
    assert.deepEqual(r.data, { user: null, confirm: true })
    assert.equal((await c('auth/login', { email: 'cat@example.com', password: PW })).error.code, 'unconfirmed')
    const first = lastToken()
    await c('auth/resend', { email: 'cat@example.com' })
    assert.equal((await c('auth/confirm', { token: first })).error.code, 'bad_token', 'a new link cancels the old one')
    assert.ok(mails.at(-1).text.includes(`${base}/confirm#token=`))
    const token = lastToken()
    assert.equal((await c('auth/reset', { token, password: PW })).error.code, 'bad_token', 'a confirm link cannot reset a password')
    assert.equal((await c('auth/confirm', { token })).data.user.email, 'cat@example.com')
    assert.equal((await browser()('auth/confirm', { token })).error.code, 'bad_token')

    const n = mails.length
    assert.deepEqual((await browser()('auth/signup', { email: 'cat@example.com', password: 'attacker pw' })).data, r.data, 'same answer for a taken address')
    assert.equal((await browser()('auth/forgot', { email: 'nobody@example.com' })).status, 200)
    assert.equal(mails.length, n, 'and no email')
    assert.equal((await browser()('auth/login', { email: 'cat@example.com', password: 'attacker pw' })).error.code, 'bad_login')

    await c('auth/forgot', { email: 'cat@example.com' })
    const reset = lastToken()
    const d = browser()
    assert.equal((await d('auth/reset', { token: reset, password: 'brand new pw' })).status, 200)
    assert.equal((await c('auth/session')).data.user, null)
    assert.equal((await d('auth/reset', { token: reset, password: 'brand new pw 2' })).error.code, 'bad_token')

    assert.equal((await d('auth/email', { email: 'cat2@example.com', password: 'brand new pw' })).data.confirm, true)
    assert.equal((await d('auth/session')).data.user.email, 'cat@example.com', 'unchanged until confirmed')
    assert.equal((await d('auth/confirm', { token: lastToken() })).data.user.email, 'cat2@example.com')
    assert.equal((await d('db', { table: 'profiles', op: 'select', select: 'email' })).data[0].email, 'cat2@example.com')

    await d('auth/forgot', { email: 'cat2@example.com' })
    await sql("update app_auth.tokens set expires_at = now() - interval '1 second'")
    assert.equal((await d('auth/reset', { token: lastToken(), password: 'brand new pw 3' })).error.code, 'bad_token', 'expired')
  } finally { mailOff() }
})

test('email forms answer the same, in the same time, whether or not there is an account', { skip }, async () => {
  await clearLimits(); mailOn()
  const ok = sendMail
  try {
    await browser()('auth/signup', { email: 'known@example.com', password: PW })
    const ask = async (route, body) => {
      const start = performance.now()
      const { status, data } = await browser()(route, body)
      assert.ok(performance.now() - start >= PAD - 5, `${route} waits`)
      return { status, data }
    }
    for (const broken of [false, true]) {
      if (broken) sendMail = async () => { throw Object.assign(new Error('down'), { code: 'ECONNECTION' }) }
      for (const route of ['auth/forgot', 'auth/resend']) {
        assert.deepEqual(await ask(route, { email: 'known@example.com' }), await ask(route, { email: 'nobody@example.com' }), route)
      }
      await sql("update app_auth.users set email_confirmed_at = now() where email = 'known@example.com'")
      assert.deepEqual(await ask('auth/signup', { email: 'known@example.com', password: PW }), await ask('auth/signup', { email: `new${broken}@example.com`, password: PW }))
      await clearLimits()
    }
  } finally { sendMail = ok; mailOff() }
})

test('accounts from Supabase keep their password and get rehashed', { skip }, async () => {
  await sql('insert into app_auth.users (email, password_hash, email_confirmed_at) values ($1, $2, now())', ['old@example.com', await bcrypt.hash(PW, 10)])
  assert.equal((await browser()('auth/login', { email: 'old@example.com', password: 'nope nope' })).status, 401)
  for (let i = 0; i < 2; i++) assert.equal((await browser()('auth/login', { email: 'old@example.com', password: PW })).status, 200)
  assert.match((await sql("select password_hash h from app_auth.users where email = 'old@example.com'")).rows[0].h, /^scrypt\$/)
})

test('guessing is rate limited, even in parallel', { skip }, async () => {
  await clearLimits()
  const all = await Promise.all(Array.from({ length: 15 }, () => browser()('auth/login', { email: 'old@example.com', password: 'guess guess' })))
  assert.equal(all.filter((r) => r.status === 401).length, 10)
  assert.equal(all.filter((r) => r.status === 429).length, 5)
})

test('over HTTPS the cookie is Secure and host-locked; expired sessions end', { skip }, async () => {
  await clearLimits()
  const req = (route, body, cookie = '') => handle(new Request(`https://app.example.com/api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body) }), { ip: '1.1.1.1' })
  const res = await req('auth/login', { email: 'old@example.com', password: PW })
  const set = res.headers.getSetCookie()[0]
  assert.match(set, /^__Host-session=.*Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/)
  await sql("update app_auth.sessions set expires_at = now() - interval '1 second'")
  assert.equal((await (await req('auth/session', {}, set.split(';')[0])).json()).data.user, null)
})
