import { useCallback, useEffect, useState } from 'react'
import CardDisplay from '../components/CardDisplay'
import QRScannerModal from '../components/QRScannerModal'
import {
  claimVisitToken,
  getClientCard,
  getClientVouchers,
  isDemoMode,
  logout,
} from '../lib/dataService'

const SHOW_TEST_STICKER_COUNT = isDemoMode || import.meta.env.DEV

function ClientCardPage() {
  const [loading, setLoading] = useState(true)
  const [stampCount, setStampCount] = useState(0)
  const [voucher, setVoucher] = useState(null)
  const [message, setMessage] = useState('')
  const [scannerOpen, setScannerOpen] = useState(false)

  const loadCard = useCallback(async () => {
    const cardData = await getClientCard()
    const vouchers = await getClientVouchers()
    setStampCount(cardData.stampCount || 0)
    setVoucher(vouchers[0] || null)
    return cardData
  }, [])

  useEffect(() => {
    let mounted = true

    async function loadInitialCard() {
      try {
        const cardData = await getClientCard()
        const vouchers = await getClientVouchers()
        if (mounted) {
          setStampCount(cardData.stampCount || 0)
          setVoucher(vouchers[0] || null)
          setLoading(false)
        }
      } catch (error) {
        if (mounted) {
          setMessage(error.message)
          setLoading(false)
        }
      }
    }

    loadInitialCard()

    return () => {
      mounted = false
    }
  }, [])

  function extractToken(scannedValue) {
    const trimmedValue = scannedValue.trim()
    const claimMatch = trimmedValue.match(/\/claim\/([^/?#]+)/)
    if (claimMatch?.[1]) return decodeURIComponent(claimMatch[1])
    return trimmedValue
  }

  const handleScan = useCallback(
    async (scannedValue) => {
      const tokenCode = extractToken(scannedValue)
      setScannerOpen(false)
      setMessage('Claiming sticker...')

      try {
        await claimVisitToken(tokenCode)
        const cardData = await loadCard()
        setMessage(`Sticker added! You now have ${Math.min(cardData.stampCount || 0, 10)} / 10 stickers.`)
      } catch (error) {
        setMessage(error.message)
      }
    },
    [loadCard],
  )

  async function handleSignOut() {
    await logout()
    window.location.hash = '#/login'
  }

  if (loading) return <main className="center-screen">Loading your card...</main>

  return (
    <main className="client-shell">
      <button className="signout-chip" onClick={handleSignOut} type="button">
        Sign out
      </button>
      {isDemoMode && <p className="demo-notice">DEMO MODE - local browser storage only</p>}
      <CardDisplay stampCount={stampCount} />
      {SHOW_TEST_STICKER_COUNT && <p className="test-count">Test sticker count: {stampCount}/10</p>}
      <p className="progress-text">{Math.min(stampCount, 10)} / 10 stickers</p>
      <button className="scan-button" onClick={() => setScannerOpen(true)} type="button">
        Scan QR Code
      </button>
      {voucher && (
        <section className="voucher-message">
          <p>Voucher ready</p>
          <strong>{voucher.voucher_code}</strong>
        </section>
      )}
      {message && <p className="alert">{message}</p>}
      <QRScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleScan} />
    </main>
  )
}

export default ClientCardPage
