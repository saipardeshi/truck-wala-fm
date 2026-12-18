import { useEffect, useState } from 'react'

// Not a live count: the radio has no server to count listeners with. This is
// a believable number for the time of day (most people tune in late at night,
// fewest before dawn) that drifts up and down a little every few seconds.
// Two people who open the radio at the same minute see about the same number.

// Listeners at the start of each hour, midnight to 11 pm.
const BY_HOUR = [
  980, 820, 640, 470, 360, 330, 410, 540, 620, 680, 720, 760, 820, 790, 760, 790, 870, 990, 1130,
  1260, 1380, 1460, 1420, 1210,
]

/** A steady pseudo-random number in [0, 1) for a whole number. */
function hash(n) {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function expectedAt(date) {
  const hour = date.getHours()
  const into = date.getMinutes() / 60
  const base = BY_HOUR[hour] + (BY_HOUR[(hour + 1) % 24] - BY_HOUR[hour]) * into
  // A wobble that changes every 10 minutes, the same for everyone.
  const slot = Math.floor(date.getTime() / 600_000)
  return base * (0.93 + hash(slot) * 0.14)
}

export function useListeners() {
  const [count, setCount] = useState(() => Math.round(expectedAt(new Date())))

  useEffect(() => {
    let timer
    const tick = () => {
      setCount((now) => {
        const pull = (expectedAt(new Date()) - now) * 0.08
        const jitter = (Math.random() - 0.5) * 12
        return Math.max(24, Math.round(now + pull + jitter))
      })
      timer = setTimeout(tick, 2500 + Math.random() * 4500)
    }
    timer = setTimeout(tick, 3000)
    return () => clearTimeout(timer)
  }, [])

  return count
}
