import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, auth } from './client'
import { SettingsProvider } from './settings'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = still loading
  const [loaded, setLoaded] = useState(null) // { uid, profile } once fetched for that user
  const [server, setServer] = useState({ mail: false, error: null })

  const load = useCallback(async (u) => {
    if (!u) { setLoaded(null); return }
    const { data } = await api.from('profiles').select('id, email, name, is_admin, is_owner, disabled_at').eq('id', u.id).maybeSingle()
    setLoaded({ uid: u.id, profile: data ?? null })
  }, [])

  useEffect(() => {
    const change = (u) => { setUser(u); load(u) }
    const stop = auth.onChange(change)
    auth.session().then(({ data, error }) => { setServer({ mail: data?.mail ?? false, error }); change(data?.user ?? null) })
    return stop
  }, [load])

  const ready = !user || loaded?.uid === user.id
  const value = {
    user: user ?? null,
    profile: user && ready ? loaded.profile : null,
    loading: user === undefined || !ready,
    mail: server.mail, // can this site send email?
    serverError: server.error,
    signOut: () => auth.signOut(),
  }
  return <AuthCtx.Provider value={value}><SettingsProvider>{children}</SettingsProvider></AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
