import { QRCodeSVG } from 'qrcode.react'

function QRTokenBox({ claimUrl, expiresAt }) {
  if (!claimUrl) {
    return (
      <div className="qr-empty">
        <p>No active QR yet.</p>
      </div>
    )
  }

  return (
    <div className="qr-box">
      <div className="qr-box__code">
        <QRCodeSVG value={claimUrl} size={220} bgColor="#ffffff" fgColor="#111111" level="M" />
      </div>
      <p className="muted">Expires at {new Date(expiresAt).toLocaleTimeString()}</p>
      <a href={claimUrl} target="_blank" rel="noreferrer">
        Test claim link
      </a>
    </div>
  )
}

export default QRTokenBox
