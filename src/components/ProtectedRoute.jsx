import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getCurrentProfile } from '../lib/auth'

function ProtectedRoute({ children }) {
  const [state, setState] = useState({ loading: true, profile: null })
  const location = useLocation()

  useEffect(() => {
    let mounted = true

    async function loadProfile() {
      const { profile } = await getCurrentProfile()
      if (mounted) setState({ loading: false, profile })
    }

    loadProfile()

    return () => {
      mounted = false
    }
  }, [])

  if (state.loading) return <main className="center-screen">Loading...</main>

  if (!state.profile) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />
  }

  return children
}

export default ProtectedRoute
