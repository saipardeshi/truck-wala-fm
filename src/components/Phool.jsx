import { paint } from '../palette.js'

const PETALS = Array.from({ length: 8 }, (_, i) => i * 45)

/** An eight-petal painted flower, used on the corners of the player panel. */
export default function Phool({ className }) {
  return (
    <svg className={className} viewBox="-22 -22 44 44" aria-hidden="true" focusable="false">
      {PETALS.map((angle, i) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <ellipse
            cx="0"
            cy="-11"
            rx="5.5"
            ry="9.5"
            fill={i % 2 ? paint.peacock : paint.pink}
            stroke={paint.ink}
            strokeWidth="1.6"
          />
          <circle cx="0" cy="-14" r="1.5" fill={paint.cream} />
        </g>
      ))}
      <circle r="6.5" fill={paint.marigold} stroke={paint.ink} strokeWidth="1.6" />
      <circle r="2.4" fill={paint.red} />
    </svg>
  )
}
