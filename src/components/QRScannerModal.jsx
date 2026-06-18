import { useEffect, useRef, useState } from 'react'

const SCANNER_REGION_ID = 'shroomies-qr-scanner'

function QRScannerModal({ open, onClose, onScan }) {
  const scannerRef = useRef(null)
  const handledScanRef = useRef(false)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    let cancelled = false

    async function stopScanner() {
      const scanner = scannerRef.current
      if (!scanner) return

      try {
        if (scanner.isScanning) await scanner.stop()
        await scanner.clear()
      } catch {
        // Camera cleanup can fail if the browser already stopped the stream.
      } finally {
        scannerRef.current = null
      }
    }

    async function startScanner() {
      setError('')
      setStarting(true)
      handledScanRef.current = false

      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        const scanner = new Html5Qrcode(SCANNER_REGION_ID)
        scannerRef.current = scanner

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
          },
          async (decodedText) => {
            if (handledScanRef.current) return
            handledScanRef.current = true
            await stopScanner()
            onScan(decodedText)
          },
        )

        if (!cancelled) setStarting(false)
      } catch (scanError) {
        if (!cancelled) {
          setStarting(false)
          setError(
            scanError?.message ||
              'Camera permission denied or no camera was found. Please allow camera access and try again.',
          )
        }
      }
    }

    startScanner()

    return () => {
      cancelled = true
      stopScanner()
    }
  }, [onScan, open])

  if (!open) return null

  return (
    <div className="scanner-overlay" role="dialog" aria-modal="true" aria-label="Scan shop QR code">
      <section className="scanner-modal">
        <h2>Scan QR Code</h2>
        <p className="muted">Point your camera at the shop QR code</p>
        <p className="scanner-note">Camera access requires HTTPS in production. Localhost is okay for testing.</p>
        <div className="scanner-region" id={SCANNER_REGION_ID} />
        {starting && <p className="table-state">Starting camera...</p>}
        {error && <p className="alert">{error}</p>}
        <button className="ghost-button scanner-close" onClick={onClose} type="button">
          Cancel
        </button>
      </section>
    </div>
  )
}

export default QRScannerModal
