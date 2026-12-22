// Demo app around the starter. Replace these three pages with your own.
import { useEffect } from 'react'
import { config } from './starter.config'
import { Link, RemovalForm, Shell, recordView, useAuth, useSettings, useTitle } from './starter'

export function Home() {
  const { session } = useAuth()
  const { settings } = useSettings()
  useTitle('Home')
  useEffect(() => recordView('/'), [])
  return (
    <Shell tabs={[{ to: '/privacy', label: 'Privacy' }]}>
      <div className="st-head">
        <h1>{settings.app_name}</h1>
        <p className="st-muted">Email and password accounts, first-run admin setup and an admin area for Supabase apps.</p>
      </div>
      <p className="st-row">
        {session
          ? <Link to={config.appPath} className="st-btn">Open the app</Link>
          : <><Link to="/signup" className="st-btn">Create account</Link><Link to="/login" className="st-btn st-btn--ghost">Sign in</Link></>}
      </p>
    </Shell>
  )
}

export function Dashboard() {
  const { profile, user } = useAuth()
  useTitle('Dashboard')
  return (
    <Shell>
      <div className="st-head">
        <h1>Hello{profile?.name ? `, ${profile.name}` : ''}</h1>
        <p className="st-muted">Signed in as {user.email}. Your app goes here.</p>
      </div>
    </Shell>
  )
}

export function Privacy() {
  useTitle('Privacy')
  const { settings } = useSettings()
  return (
    <Shell>
      <div className="st-head">
        <h1>Remove your data</h1>
        <p className="st-muted">Enter your email and we'll delete what's stored with it within {settings.removal_days} days.</p>
      </div>
      <div style={{ maxWidth: 440 }}><RemovalForm /></div>
    </Shell>
  )
}
