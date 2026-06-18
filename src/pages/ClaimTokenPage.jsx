import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { claimVisitToken, getProfile, isDemoMode } from '../lib/dataService'

function ClaimTokenPage() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [message, setMessage] = useState('Checking your QR...')
  const [needsLogin, setNeedsLogin] = useState(false)

  useEffect(() => {
    let mounted = true

    async function claimToken() {
      const profile = await getProfile()

      if (!profile) {
        setNeedsLogin(true)
        return
      }

      try {
        await claimVisitToken(token)

        if (mounted) {
          setMessage('Sticker added. Taking you to your card...')
          setTimeout(() => navigate('/card', { replace: true }), 900)
        }
      } catch (error) {
        if (mounted) setMessage(error.message)
      }
    }

    claimToken()

    return () => {
      mounted = false
    }
  }, [navigate, token])

  if (needsLogin) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`/claim/${token}`)}`} replace />
  }

  return (
    <main className="center-screen">
      <section className="status-panel">
        <p className="eyebrow">Visit claim</p>
        {isDemoMode && <p className="demo-notice">DEMO MODE - local browser storage only</p>}
        <h1>{message}</h1>
      </section>
    </main>
  )
}

export default ClaimTokenPage
