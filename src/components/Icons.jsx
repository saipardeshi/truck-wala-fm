export function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M8 5.6v12.8a1.1 1.1 0 0 0 1.7.93l10-6.4a1.1 1.1 0 0 0 0-1.86l-10-6.4A1.1 1.1 0 0 0 8 5.6z"
      />
    </svg>
  )
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect fill="currentColor" x="6" y="5" width="4.5" height="14" rx="1.4" />
      <rect fill="currentColor" x="13.5" y="5" width="4.5" height="14" rx="1.4" />
    </svg>
  )
}

export function PrevIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect fill="currentColor" x="5" y="5.5" width="2.6" height="13" rx="1" />
      <path
        fill="currentColor"
        d="M19 6.4v11.2a1 1 0 0 1-1.55.84l-8.3-5.6a1 1 0 0 1 0-1.68l8.3-5.6A1 1 0 0 1 19 6.4z"
      />
    </svg>
  )
}

export function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M15.5 15.5 20 20" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

export function ShuffleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8C14.3 16 15.5 17 17.5 17H21M3 17h3.5c1.6 0 2.7-.6 3.6-1.7M14.4 8.7C15.3 7.6 16.3 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3"
      />
    </svg>
  )
}

export function TvIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3" y="6" width="18" height="12.5" rx="2.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M8.5 2.8 12 6l3.5-3.2M8 21.2h8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function SteeringIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
      <path d="M3.6 10.6c3 .9 5.6 1 8.4 1s5.4-.1 8.4-1M12 14.4V20.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M9 6.5h11M9 12h11M9 17.5h11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="4.6" cy="6.5" r="1.6" fill="currentColor" />
      <circle cx="4.6" cy="12" r="1.6" fill="currentColor" />
      <circle cx="4.6" cy="17.5" r="1.6" fill="currentColor" />
    </svg>
  )
}

export function RainIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 14.5a4.5 4.5 0 0 1-.6-8.96A5.6 5.6 0 0 1 17.2 7.1 3.7 3.7 0 0 1 17 14.5Z" fill="currentColor" />
      <path d="m8 17.5-1 2.6M12.4 17.5l-1 2.6M16.8 17.5l-1 2.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function SkyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12.4 3.2a8.8 8.8 0 1 0 8.4 11.6 7 7 0 0 1-8.4-11.6Z" fill="currentColor" />
    </svg>
  )
}

export function HeartIcon({ filled = false }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
        d="M12 20.3s-7.6-4.6-9.2-9.4C1.7 7.6 3.9 4.4 7.2 4.4c2 0 3.5 1.1 4.8 2.9 1.3-1.8 2.8-2.9 4.8-2.9 3.3 0 5.5 3.2 4.4 6.5-1.6 4.8-9.2 9.4-9.2 9.4z"
      />
    </svg>
  )
}

export function NextIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect fill="currentColor" x="16.4" y="5.5" width="2.6" height="13" rx="1" />
      <path
        fill="currentColor"
        d="M5 6.4v11.2a1 1 0 0 0 1.55.84l8.3-5.6a1 1 0 0 0 0-1.68l-8.3-5.6A1 1 0 0 0 5 6.4z"
      />
    </svg>
  )
}

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.1,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

export function RepeatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path {...LINE} d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3" />
    </svg>
  )
}

export function VolumeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M4 9.2h3.3L12 5v14l-4.7-4.2H4a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" />
      <path {...LINE} d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2" />
    </svg>
  )
}

export function MuteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M4 9.2h3.3L12 5v14l-4.7-4.2H4a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" />
      <path {...LINE} d="m16 9.5 5 5M21 9.5l-5 5" />
    </svg>
  )
}

export function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="18" cy="5.5" r="2.6" {...LINE} />
      <circle cx="6" cy="12" r="2.6" {...LINE} />
      <circle cx="18" cy="18.5" r="2.6" {...LINE} />
      <path {...LINE} d="m8.4 10.7 7.2-3.9M8.4 13.3l7.2 3.9" />
    </svg>
  )
}

export function HornIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path {...LINE} d="M3.5 10v4a1 1 0 0 0 1 1h2.2l8.8 4.2V4.8L6.7 9H4.5a1 1 0 0 0-1 1ZM6.7 15l1.1 4.4M18.5 9.2c.9.7 1.4 1.7 1.4 2.8s-.5 2.1-1.4 2.8" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path {...LINE} strokeWidth="2.4" d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.2" fill="currentColor" />
      <path {...LINE} d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
    </svg>
  )
}

/** The sun on the horizon: morning or evening. */
export function HorizonSunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M6.5 16.5a5.5 5.5 0 0 1 11 0Z" />
      <path {...LINE} d="M2.5 19.5h19M12 4.5v2.6M4.6 8.6l1.8 1.8M19.4 8.6l-1.8 1.8" />
    </svg>
  )
}

export function TruckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path {...LINE} d="M9 17.5h6M2.8 17.5V8.2a1 1 0 0 1 1-1h11v10.3M14.8 10.2h3.4l3 3.6v3.7h-1.4" />
      <circle cx="6.5" cy="17.8" r="2" {...LINE} />
      <circle cx="17.5" cy="17.8" r="2" {...LINE} />
    </svg>
  )
}
