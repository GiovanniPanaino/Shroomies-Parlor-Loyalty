import { useCallback, useEffect, useState } from 'react'
import QRTokenBox from '../components/QRTokenBox'
import {
  createClient,
  createVisitToken,
  getClients,
  getProfile,
  isDemoMode,
  logout,
} from '../lib/dataService'

const emptyClient = {
  fullName: '',
  phone: '',
  email: '',
  password: '',
}

function claimUrlForToken(token) {
  const configuredBase = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL.replace(/\/$/, '')
  const runtimeBase = window.location.pathname === '/' ? '' : window.location.pathname.replace(/\/$/, '')
  const basePath = configuredBase || runtimeBase
  return `${window.location.origin}${basePath}/#/claim/${token}`
}

function OwnerPage() {
  const [profile, setProfile] = useState(null)
  const [clientForm, setClientForm] = useState(emptyClient)
  const [clientMessage, setClientMessage] = useState('')
  const [clients, setClients] = useState([])
  const [clientSearch, setClientSearch] = useState('')
  const [clientsLoading, setClientsLoading] = useState(false)
  const [clientsError, setClientsError] = useState('')
  const [qrToken, setQrToken] = useState(null)
  const [loadingClient, setLoadingClient] = useState(false)
  const [loadingToken, setLoadingToken] = useState(false)

  const loadClients = useCallback(async (searchTerm = '') => {
    setClientsLoading(true)
    setClientsError('')

    try {
      const loadedClients = await getClients(searchTerm)
      console.log('Clients loaded:', loadedClients.length)
      setClients(loadedClients)
    } catch (error) {
      console.log('Client load failed:', error.message)
      setClients([])
      setClientsError('Could not load clients. Please refresh or check owner permissions.')
    }

    setClientsLoading(false)
  }, [])

  useEffect(() => {
    async function loadProfile() {
      const currentProfile = await getProfile()
      setProfile(currentProfile)
    }

    loadProfile()
    const clientLoadTimer = setTimeout(() => {
      loadClients()
    }, 0)

    return () => clearTimeout(clientLoadTimer)
  }, [loadClients])

  async function handleCreateClient(event) {
    event.preventDefault()
    if (!profile) return

    setLoadingClient(true)
    setClientMessage('')

    try {
      const newClient = await createClient(clientForm)
      console.log('Client insert succeeded:', newClient.id)
      setClientMessage('Client created with an active loyalty card.')
      setClientForm(emptyClient)
      await loadClients(clientSearch)
    } catch (error) {
      setClientMessage(error.message)
    }

    setLoadingClient(false)
  }

  function handleSearch(event) {
    event.preventDefault()
    loadClients(clientSearch)
  }

  async function handleIssueToken() {
    if (!profile) return

    setLoadingToken(true)
    try {
      const token = await createVisitToken()
      setQrToken({
        claimUrl: claimUrlForToken(token.tokenCode),
        expiresAt: token.expiresAt,
      })
    } catch (error) {
      setQrToken(null)
      setClientMessage(error.message)
    }

    setLoadingToken(false)
  }

  async function handleSignOut() {
    await logout()
    window.location.hash = '#/login'
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Owner</p>
          <h1>Shroomies Loyalty</h1>
          {isDemoMode && <p className="demo-notice">DEMO MODE - local browser storage only</p>}
        </div>
        <button className="ghost-button" onClick={handleSignOut} type="button">
          Sign out
        </button>
      </header>

      <div className="owner-grid">
        <section className="panel">
          <h2>Add Client</h2>
          <form className="form-stack" onSubmit={handleCreateClient}>
            <label>
              Full name
              <input
                onChange={(event) => setClientForm({ ...clientForm, fullName: event.target.value })}
                required
                value={clientForm.fullName}
              />
            </label>
            <label>
              Phone number
              <input
                onChange={(event) => setClientForm({ ...clientForm, phone: event.target.value })}
                required
                value={clientForm.phone}
              />
            </label>
            <label>
              Email
              <input
                onChange={(event) => setClientForm({ ...clientForm, email: event.target.value })}
                required
                type="email"
                value={clientForm.email}
              />
            </label>
            <label>
              Temporary password
              <input
                minLength={6}
                onChange={(event) => setClientForm({ ...clientForm, password: event.target.value })}
                required
                type="password"
                value={clientForm.password}
              />
            </label>
            <button disabled={loadingClient} type="submit">
              {loadingClient ? 'Creating...' : 'Create client'}
            </button>
          </form>
          {clientMessage && <p className="alert">{clientMessage}</p>}
        </section>

        <section className="panel">
          <h2>Search Client</h2>
          <form className="search-row" onSubmit={handleSearch}>
            <input
              onChange={(event) => {
                const value = event.target.value
                setClientSearch(value)
                loadClients(value)
              }}
              placeholder="Name, phone, or email"
              value={clientSearch}
            />
            <button type="submit">Search</button>
            <button className="small-button" onClick={() => loadClients(clientSearch)} type="button">
              Refresh
            </button>
          </form>
          <div className="client-table-wrap">
            {clientsLoading && <p className="table-state">Loading clients...</p>}
            {!clientsLoading && clientsError && <p className="table-state table-state--error">{clientsError}</p>}
            {!clientsLoading && !clientsError && clients.length === 0 && (
              <p className="table-state">No clients found yet.</p>
            )}
            {!clientsLoading && !clientsError && clients.length > 0 && (
              <table className="client-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => (
                    <tr key={client.id}>
                      <td>{client.name}</td>
                      <td>{client.phone || '-'}</td>
                      <td>{client.email}</td>
                      <td>{client.active ? 'Active' : 'Inactive'}</td>
                      <td>
                        <button className="table-action" type="button">
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="panel">
          <h2>Issue Visit QR</h2>
          <button disabled={loadingToken} onClick={handleIssueToken} type="button">
            {loadingToken ? 'Issuing...' : 'Issue Visit QR'}
          </button>
          <QRTokenBox claimUrl={qrToken?.claimUrl} expiresAt={qrToken?.expiresAt} />
        </section>

        <section className="panel">
          <h2>Redeem Voucher</h2>
          <p className="muted">Voucher redemption will be added after the 1-month MVP test.</p>
        </section>
      </div>
    </main>
  )
}

export default OwnerPage
