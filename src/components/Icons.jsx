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
