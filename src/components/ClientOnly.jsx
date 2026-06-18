import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getCurrentProfile } from '../lib/auth'

function ClientOnly({ children }) {
  const [role, setRole] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    async function checkRole() {
      const { profile } = await getCurrentProfile()
      if (mounted) {
        setRole(profile?.role || null)
        setLoading(false)
      }
    }

    checkRole()

    return () => {
      mounted = false
    }
  }, [])

  if (loading) return <main className="center-screen">Checking access...</main>
  if (role !== 'client') return <Navigate to="/owner" replace />

  return children
}

export default ClientOnly
