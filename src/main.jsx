import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AuthProvider, RequireAuth, starterRoute, usePath } from './starter'
import { Dashboard, Home, Privacy } from './App'

function Routes() {
  const path = usePath()
  const page = starterRoute(path) // /signup /login /reset /setup /admin/*
  if (page) return page
  if (path === '/privacy') return <Privacy />
  if (path === '/app' || path.startsWith('/app/')) return <RequireAuth><Dashboard /></RequireAuth>
  return <Home />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider><Routes /></AuthProvider>
  </StrictMode>,
)
