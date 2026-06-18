import cardImage from '../assets/shroomies-card.png'
import stickerImage from '../assets/sticker.png'

const SHOW_SLOT_GUIDES = true

const slotPositions = [
  { id: 1, x: 20.8, y: 65.7, size: 12.9 },
  { id: 2, x: 35.2, y: 65.7, size: 12.9 },
  { id: 3, x: 49.9, y: 65.7, size: 12.9 },
  { id: 4, x: 64.5, y: 65.7, size: 12.9 },
  { id: 5, x: 79.1, y: 65.7, size: 12.9 },
  { id: 6, x: 20.8, y: 83.7, size: 12.9 },
  { id: 7, x: 35.2, y: 83.7, size: 12.9 },
  { id: 8, x: 49.9, y: 83.7, size: 12.9 },
  { id: 9, x: 64.5, y: 83.7, size: 12.9 },
  { id: 10, x: 79.1, y: 83.7, size: 12.9 },
]

function CardDisplay({ stampCount = 0 }) {
  const visibleStampCount = Math.max(0, Math.min(stampCount, 10))

  return (
    <div
      className="loyalty-card-wrapper"
      aria-label={`Loyalty card with ${visibleStampCount} of 10 stickers`}
    >
      <img className="loyalty-card-image" src={cardImage} alt="Shroomies loyalty card" />

      {slotPositions.map((slot, index) => (
        <div
          data-slot={index + 1}
          className={`sticker-slot sticker-slot-${index + 1} ${SHOW_SLOT_GUIDES ? 'debug' : ''}`}
          key={slot.id}
          style={{
            left: `${slot.x}%`,
            top: `${slot.y}%`,
            width: `${slot.size}%`,
            height: `${slot.size}%`,
          }}
        >
          {index < visibleStampCount && (
            <img src={stickerImage} className="earned-sticker" alt={`Sticker ${index + 1}`} />
          )}
        </div>
      ))}
    </div>
  )
}

export default CardDisplay
