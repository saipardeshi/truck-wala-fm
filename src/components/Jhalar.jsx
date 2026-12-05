import { paint } from '../palette.js'

/** The hanging fringe (jhalar) strung along the top of a truck. */
export default function Jhalar() {
  return (
    <svg className="jhalar" width="100%" height="34" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="jhalar-pattern" width="56" height="34" patternUnits="userSpaceOnUse">
          <path d="M0 5 L14 25 L28 5 Z" fill={paint.pink} stroke={paint.ink} strokeWidth="1.5" />
          <path d="M28 5 L42 25 L56 5 Z" fill={paint.green} stroke={paint.ink} strokeWidth="1.5" />
          <circle cx="14" cy="11" r="2.2" fill={paint.cream} />
          <circle cx="42" cy="11" r="2.2" fill={paint.cream} />
          <line x1="14" y1="25" x2="14" y2="27" stroke={paint.ink} strokeWidth="1.5" />
          <line x1="42" y1="25" x2="42" y2="27" stroke={paint.ink} strokeWidth="1.5" />
          <circle cx="14" cy="29.5" r="3.5" fill={paint.marigold} stroke={paint.ink} strokeWidth="1.2" />
          <circle cx="42" cy="29.5" r="3.5" fill={paint.peacock} stroke={paint.ink} strokeWidth="1.2" />
          <rect width="56" height="5" fill={paint.marigold} />
          <rect y="4" width="56" height="1.5" fill={paint.ink} />
        </pattern>
      </defs>
      <rect width="100%" height="34" fill="url(#jhalar-pattern)" />
    </svg>
  )
}
