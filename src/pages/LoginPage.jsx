import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getCurrentProfile } from '../lib/auth'
import { isDemoMode, login, roleHome } from '../lib/dataService'

function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let mounted = true

    async function redirectIfLoggedIn() {
      const { profile } = await getCurrentProfile()
      if (!mounted || !profile) return

      const redirect = searchParams.get('redirect')
      if (redirect?.startsWith('/claim/')) {
        navigate(redirect, { replace: true })
        return
      }

      navigate(roleHome(profile.role), { replace: true })
    }

    redirectIfLoggedIn()

    return () => {
      mounted = false
    }
  }, [navigate, searchParams])

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const profile = await login(email, password)
      const redirect = searchParams.get('redirect')
      navigate(redirect?.startsWith('/claim/') ? redirect : roleHome(profile.role), { replace: true })
    } catch (error) {
      setMessage(error.message)
      setLoading(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <p className="eyebrow">Shroomies Loyalty</p>
        <h1>Sign in</h1>
        <form className="form-stack" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          <button disabled={loading} type="submit">
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        {isDemoMode && (
          <p className="alert">
            DEMO MODE - local browser storage only. Try mickey@bots.local / 1234 or
            shroomes@gaborone.local / 1234.
          </p>
        )}
        {message && <p className="alert">{message}</p>}
        <p className="muted">
          Scanned a QR? Sign in here and the claim will continue automatically.
        </p>
        <Link className="text-link" to="/card">
          Go to card
        </Link>
      </section>
    </main>
  )
}

export default LoginPage
