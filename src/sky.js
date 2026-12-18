import { useEffect, useState } from 'react'

// The skies of the highway scene, in the order the sky button steps through.
export const SKIES = ['subah', 'din', 'shaam', 'raat']
export const SKY_NAME = { subah: 'Subah', din: 'Din', shaam: 'Shaam', raat: 'Raat' }

const SKY_KEY = 'truck-wala-fm:sky'

/** The sky for a time of day: dawn 5–7 am, day till 5 pm, sunset till 7:30 pm, then night. */
export function skyAt(date) {
  const minutes = date.getHours() * 60 + date.getMinutes()
  if (minutes >= 5 * 60 && minutes < 7 * 60) return 'subah'
  if (minutes >= 7 * 60 && minutes < 17 * 60) return 'din'
  if (minutes >= 17 * 60 && minutes < 19 * 60 + 30) return 'shaam'
  return 'raat'
}

function savedChoice() {
  try {
    const saved = localStorage.getItem(SKY_KEY)
    return SKIES.includes(saved) ? saved : 'auto'
  } catch {
    return 'auto'
  }
}

/**
 * The sky to paint: the one the clock says (`auto`) or one the listener
 * picked. `next` steps Auto → Subah → Din → Shaam → Raat → Auto.
 */
export function useSky() {
  const [choice, setChoice] = useState(savedChoice)
  const [clockSky, setClockSky] = useState(() => skyAt(new Date()))

  useEffect(() => {
    const timer = setInterval(() => setClockSky(skyAt(new Date())), 60_000)
    return () => clearInterval(timer)
  }, [])

  const next = () => {
    const order = ['auto', ...SKIES]
    const following = order[(order.indexOf(choice) + 1) % order.length]
    setChoice(following)
    try {
      localStorage.setItem(SKY_KEY, following)
    } catch {
      // Private mode: the choice lasts until the tab is closed.
    }
  }

  return { sky: choice === 'auto' ? clockSky : choice, auto: choice === 'auto', next }
}
