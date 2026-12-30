import { useEffect, useState } from 'react'
import { config } from '../starter.config'
import { useAuth } from './auth'
import { api, auth } from './client'
import { Link, navigate, param } from './router'
import { useSettings } from './settings'
import { signupMeta } from './track'
import { Brand, Field, Footer, FormError, useTitle } from './ui'
import { EMAIL_RE, MIN_PW, friendly, hashToken, safeNext } from './util'

const nextPath = () => safeNext(param('next'), config.appPath)

function AuthLayout({ title, intro, children, foot }) {
  const { serverError } = useAuth()
  useTitle(title)
  return (
    <div className="st st-auth">
      <header className="st-nav"><Brand /></header>
      <main className="st-auth__main">
        <div className="st-card">
          <h1>{title}</h1>
          {serverError
            ? <p className="st-error" role="alert">{serverError.code === 'no_database' ? serverError.message : 'The server isn\'t responding. Try again in a minute.'}</p>
            : <>{intro && <p className="st-muted">{intro}</p>}{children}</>}
        </div>
        {!serverError && foot && <p className="st-small st-muted">{foot}</p>}
      </main>
      <Footer />
    </div>
  )
}

function SignupForm({ setupAdmin = false }) {
  const [f, setF] = useState({ email: '', password: '' })
  const [errs, setErrs] = useState({})
  const [error, setError] = useState('')
  const [status, setStatus] = useState('idle')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const home = setupAdmin ? '/admin' : config.appPath

  async function onSubmit(e) {
    e.preventDefault()
    const v = {}
    for (const s of config.signupFields) {
      if (s.required && !f[s.key]?.trim()) v[s.key] = `Enter ${s.label.toLowerCase()}.`
    }
    if (!EMAIL_RE.test(f.email.trim())) v.email = 'Enter an email address like you@example.com.'
    if (f.password.length < MIN_PW) v.password = `Use at least ${MIN_PW} characters.`
    setErrs(v)
    if (Object.keys(v).length) return
    setError('')
    setStatus('sending')
    const extra = Object.fromEntries(config.signupFields.map((s) => [s.key, (f[s.key] || '').trim()]))
    const { data, error: err } = await auth.signUp({ email: f.email.trim().toLowerCase(), password: f.password, meta: signupMeta(extra), setup: setupAdmin })
    if (err) { setStatus('idle'); setError(friendly(err)); return }
    // Without email set up on the server, the account is ready straight away.
    if (data.user) { navigate(home, { replace: true }); return }
    setStatus('done')
  }

  if (status === 'done') {
    return <p className="st-notice" role="status"><b>Check your email.</b> We sent a confirmation link to {f.email.trim()}. Open it to finish.</p>
  }
  return (
    <form className="st-form" onSubmit={onSubmit} noValidate>
      {config.signupFields.map((s) => (
        <Field key={s.key} label={s.label} autoComplete={s.autoComplete} maxLength={120} value={f[s.key] || ''} onChange={set(s.key)} error={errs[s.key]} />
      ))}
      <Field label="Email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={set('email')} error={errs.email} />
      <Field label="Password" type="password" autoComplete="new-password" hint={`At least ${MIN_PW} characters.`} value={f.password} onChange={set('password')} error={errs.password} />
      <FormError>{error}</FormError>
      <button className="st-btn st-btn--block" type="submit" disabled={status === 'sending'}>{setupAdmin ? 'Create admin account' : 'Create account'}</button>
    </form>
  )
}

export function Signup() {
  const { settings } = useSettings()
  return (
    <AuthLayout title="Create your account" intro={config.signupIntro} foot={<>Already have an account? <Link to="/login">Sign in</Link></>}>
      {settings.signups_enabled ? <SignupForm /> : <p>New accounts are closed right now.</p>}
    </AuthLayout>
  )
}

// First-run setup: only shown while no admin exists. The database decides, not this page.
export function Setup() {
  const [state, setState] = useState('checking')
  const { settings } = useSettings()
  useEffect(() => {
    api.rpc('admin_exists').then(({ data, error }) => setState(error ? 'error' : data ? 'taken' : 'open'))
  }, [])
  return (
    <AuthLayout title={`Set up ${settings.app_name}`} intro="Create the first admin account. This page closes once an admin exists.">
      {state === 'checking' && <p className="st-muted">Checking…</p>}
      {state === 'error' && <FormError>Setup can't reach the database. Check DATABASE_URL and the server log.</FormError>}
      {state === 'taken' && <p>Setup is already done. <Link to="/login">Sign in</Link>.</p>}
      {state === 'open' && <SignupForm setupAdmin />}
    </AuthLayout>
  )
}

export function Login() {
  const { user } = useAuth()
  const [f, setF] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [status, setStatus] = useState('idle')
  const [resent, setResent] = useState(false)

  useEffect(() => { if (user) navigate(nextPath(), { replace: true }) }, [user])

  // Fresh install: show owner setup before normal sign-in.
  useEffect(() => {
    api.rpc('admin_exists').then(({ data }) => { if (data === false) navigate('/setup', { replace: true }) })
  }, [])

  async function onSubmit(e) {
    e.preventDefault()
    if (!EMAIL_RE.test(f.email.trim()) || !f.password) { setError('Enter your email and password.'); return }
    setStatus('sending')
    setError('')
    const { error: err } = await auth.signIn(f.email.trim().toLowerCase(), f.password)
    setStatus('idle')
    setUnconfirmed(err?.code === 'unconfirmed')
    if (err) setError(friendly(err))
  }

  async function resend() {
    const { error: err } = await auth.resend(f.email.trim().toLowerCase())
    if (err) setError(friendly(err))
    else setResent(true)
  }

  return (
    <AuthLayout title="Sign in" foot={<>New here? <Link to="/signup">Create an account</Link></>}>
      <form className="st-form" onSubmit={onSubmit} noValidate>
        <Field label="Email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Password" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <FormError>{error}</FormError>
        {unconfirmed && !resent && <button type="button" className="st-link" onClick={resend}>Send the confirmation email again</button>}
        {resent && <p className="st-small st-muted" role="status">Sent. Check your inbox.</p>}
        <button className="st-btn st-btn--block" type="submit" disabled={status === 'sending'}>Sign in</button>
        <p className="st-small"><Link to="/reset">Forgot your password?</Link></p>
      </form>
    </AuthLayout>
  )
}

export function Reset() {
  const { mail } = useAuth()
  const { settings } = useSettings()
  // The emailed link carries a one-time token.
  const [token, setToken] = useState(() => hashToken(window.location.hash))
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('idle')
  useEffect(() => { if (token) window.history.replaceState(null, '', '/reset') }, [token])

  async function request(e) {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) { setError('Enter the email you signed up with.'); return }
    setStatus('sending')
    setError('')
    const { error: err } = await auth.forgot(email.trim().toLowerCase())
    if (err) { setStatus('idle'); setError(friendly(err)); return }
    setStatus('done')
  }

  async function choose(e) {
    e.preventDefault()
    if (pw.length < MIN_PW) { setError(`Use at least ${MIN_PW} characters.`); return }
    setStatus('sending')
    const { error: err } = await auth.reset(token, pw)
    if (err) {
      setStatus('idle')
      setError(friendly(err))
      if (err.code === 'bad_token') setToken(null)
      return
    }
    navigate(config.appPath, { replace: true })
  }

  if (token) {
    return (
      <AuthLayout title="Choose a new password">
        <form className="st-form" onSubmit={choose} noValidate>
          <Field label="New password" type="password" autoComplete="new-password" hint={`At least ${MIN_PW} characters.`} value={pw} onChange={(e) => setPw(e.target.value)} />
          <FormError>{error}</FormError>
          <button className="st-btn st-btn--block" type="submit" disabled={status === 'sending'}>Save password</button>
        </form>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title="Reset your password" intro="We'll email you a link to choose a new one." foot={<Link to="/login">Back to sign in</Link>}>
      {!mail
        ? <><FormError>{error}</FormError><p>This site can't send email yet. Contact {settings.support_email || 'the person who runs it'} to reset your password.</p></>
        : status === 'done' ? <p className="st-notice" role="status">If an account uses {email.trim()}, a reset link is on its way.</p>
        : (
          <form className="st-form" onSubmit={request} noValidate>
            <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <FormError>{error}</FormError>
            <button className="st-btn st-btn--block" type="submit" disabled={status === 'sending'}>Send reset link</button>
          </form>
        )}
    </AuthLayout>
  )
}

// Lands here from a confirmation email. A button press, not the page load, uses the
// token, because mail scanners open links too.
export function Confirm() {
  const [token] = useState(() => hashToken(window.location.hash))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { window.history.replaceState(null, '', '/confirm') }, [])
  async function go() {
    setBusy(true)
    const { error: err } = await auth.confirm(token)
    if (err) { setBusy(false); setError(friendly(err)); return }
    navigate(config.appPath, { replace: true })
  }
  return (
    <AuthLayout title="Confirm your email" foot={<Link to="/login">Back to sign in</Link>}>
      <FormError>{error || (token ? '' : 'This link is incomplete. Open it again from the email.')}</FormError>
      {token && !error && <button className="st-btn st-btn--block" onClick={go} disabled={busy}>Confirm and sign in</button>}
    </AuthLayout>
  )
}

// Route guard: send signed-out visitors to /login and back afterwards. This is for
// people, not security: the server and the database enforce access.
export function RequireAuth({ children }) {
  const { user, profile, loading, signOut } = useAuth()
  const { settings } = useSettings()
  useEffect(() => {
    if (!loading && !user) navigate(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`, { replace: true })
  }, [loading, user])
  if (loading || !user) return <p className="st st-loading st-muted">Loading…</p>
  if (profile?.disabled_at) {
    return (
      <AuthLayout title="Account disabled">
        <p>This account is disabled. Email {settings.support_email || 'support'} if you think that's a mistake.</p>
        <button className="st-btn st-btn--ghost" onClick={signOut}>Sign out</button>
      </AuthLayout>
    )
  }
  return children
}
