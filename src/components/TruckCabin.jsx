import { useEffect, useRef, useState } from 'react'
import { honk } from '../horn.js'
import { curveAt } from '../road.js'
import {
  HeartIcon,
  ListIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RainIcon,
  ShuffleIcon,
  SkyIcon,
} from './Icons.jsx'
import Jhalar from './Jhalar.jsx'
import RoadView from './RoadView.jsx'
import './TruckCabin.css'

// ─── The trip: Pune to Junnar on the Pune–Nashik highway ─────────────────
// Distances are rounded so the whole trip is 100 km.

const TOWNS = [
  { name: 'Pune', hi: 'पुणे', km: 0 },
  { name: 'Chakan', hi: 'चाकण', km: 30 },
  { name: 'Rajgurunagar', hi: 'राजगुरुनगर', km: 42 },
  { name: 'Manchar', hi: 'मंचर', km: 64 },
  { name: 'Narayangaon', hi: 'नारायणगाव', km: 85 },
  { name: 'Junnar', hi: 'जुन्नर', km: 100 },
]
const TRIP_KM = 100
const TRIP_M = TRIP_KM * 1000
const CRUISE = 60 // km/h, so the trip takes 1 h 40 min of music

// Stops of each leg with `at`: km from that leg's start.
const LEGS = {
  jaana: TOWNS.map((town) => ({ ...town, at: town.km })),
  wapsi: [...TOWNS].reverse().map((town) => ({ ...town, at: TRIP_KM - town.km })),
}

const TRIP_KEY = 'truck-wala-fm:trip'

function loadTrip() {
  try {
    const saved = JSON.parse(localStorage.getItem(TRIP_KEY))
    if (saved && LEGS[saved.leg] && Number.isFinite(saved.meters)) {
      return { leg: saved.leg, meters: Math.min(Math.max(saved.meters, 0), TRIP_M) }
    }
  } catch {
    // Nothing saved, or storage is blocked: start a new trip.
  }
  return { leg: 'jaana', meters: 0 }
}

function saveTrip(trip) {
  try {
    localStorage.setItem(TRIP_KEY, JSON.stringify(trip))
  } catch {
    // Private mode: the trip just isn't remembered.
  }
}

// ─── Time of day ──────────────────────────────────────────────────────────

const SKIES = ['din', 'shaam', 'raat']
const SKY_NAME = { din: 'Din', shaam: 'Shaam', raat: 'Raat' }

function skyAt(date) {
  const hour = date.getHours()
  if (hour >= 6 && hour < 17) return 'din'
  if (hour >= 17 && hour < 19) return 'shaam'
  return 'raat'
}

function useClockSky() {
  const [sky, setSky] = useState(() => skyAt(new Date()))
  useEffect(() => {
    const timer = setInterval(() => setSky(skyAt(new Date())), 60_000)
    return () => clearInterval(timer)
  }, [])
  return sky
}

// ─── Small helpers ────────────────────────────────────────────────────────

function travelTime(km) {
  const minutes = Math.round((km / CRUISE) * 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const h = `${hours} ${hours === 1 ? 'ghanta' : 'ghante'}`
  return rest ? `${h} ${rest} min` : h
}

// Speedometer: 0 km/h points 120° left of straight up, 120 km/h 120° right.
const gaugePoint = (kmh, radius) => {
  const angle = ((-120 + kmh * 2) * Math.PI) / 180
  return `${(Math.sin(angle) * radius).toFixed(1)} ${(-Math.cos(angle) * radius).toFixed(1)}`
}
const GAUGE_RED = `M${gaugePoint(100, 84)} A84 84 0 0 1 ${gaugePoint(120, 84)}`

const GAUGE_TICKS = Array.from({ length: 13 }, (_, i) => {
  const angle = ((-120 + i * 20) * Math.PI) / 180
  const major = i % 2 === 0
  const inner = major ? 70 : 76
  return {
    value: i * 10,
    major,
    x1: Math.sin(angle) * inner,
    y1: -Math.cos(angle) * inner,
    x2: Math.sin(angle) * 84,
    y2: -Math.cos(angle) * 84,
    lx: Math.sin(angle) * 57,
    ly: -Math.cos(angle) * 57 + 5,
  }
})

/** Nimbu-mirchi: the lemon and chillies that keep the evil eye off the truck. */
function NimbuMirchi() {
  return (
    <svg className="charm" viewBox="-20 0 40 120" aria-hidden="true" focusable="false">
      <path d="M0 0 V104" stroke="#1a0b2e" strokeWidth="1.4" />
      <ellipse cx="0" cy="20" rx="9" ry="11" fill="#f7e03c" stroke="#1a0b2e" strokeWidth="1.5" />
      <ellipse cx="-3" cy="16" rx="2.5" ry="3.5" fill="#fff8b0" />
      {[34, 50, 66, 82].map((y, i) => (
        <path
          key={y}
          d={`M0 ${y} q${i % 2 ? 5 : -5} 6 ${i % 2 ? 1 : -1} 13 q${i % 2 ? -3 : 3} -6 ${i % 2 ? -1 : 1} -13Z`}
          fill="#3fbf4a"
          stroke="#1a0b2e"
          strokeWidth="1.2"
        />
      ))}
      <ellipse cx="0" cy="106" rx="4" ry="6" fill="#1a0b2e" />
    </svg>
  )
}

/**
 * The radio seen from the driver's seat: the road ahead through the
 * windshield, and a dashboard with the stereo (its screen is where the
 * YouTube player sits), the trip to Junnar, a speedometer and the horn.
 *
 * The truck drives only while a song plays: pause the song and it stops.
 */
export default function TruckCabin({
  screenRef,
  song,
  statusText,
  moving,
  isPlaying,
  ready,
  hasSongs,
  canShuffle,
  shuffle,
  isFavourite,
  error,
  onPrevious,
  onTogglePlay,
  onNext,
  onToggleShuffle,
  onToggleFavourite,
}) {
  const [trip, setTrip] = useState(loadTrip)
  const [rain, setRain] = useState(false)
  const [skyChoice, setSkyChoice] = useState('auto')
  const [honking, setHonking] = useState(false)
  const [toast, setToast] = useState(null)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const clockSky = useClockSky()
  const sky = skyChoice === 'auto' ? clockSky : skyChoice

  // The engine works on refs; React state follows in 100 m steps.
  const distanceRef = useRef(trip.meters)
  const legRef = useRef(trip.leg)
  const movingRef = useRef(moving)
  const roadRef = useRef(null)
  const needleRef = useRef(null)
  const speedRef = useRef(null)
  const wheelRef = useRef(null)
  const passedRef = useRef(-1)

  useEffect(() => {
    movingRef.current = moving
  }, [moving])

  const stops = LEGS[trip.leg]
  const start = stops[0]
  const destination = stops.at(-1)
  const km = trip.meters / 1000
  const arrived = trip.meters >= TRIP_M
  const driving = moving && !arrived
  const next = stops.find((stop) => stop.at > km)
  const kmLeft = Math.max(0, TRIP_KM - km)
  // Shivneri appears over the hills for the last 30 km to Junnar.
  const fort = trip.leg === 'jaana' ? Math.max(0, Math.min(1, (km - 70) / 30)) : 0

  // ── The engine: one animation frame loop for speed, distance and scenery.
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = performance.now()
    let speed = 0
    let shown = Math.floor(distanceRef.current / 100)
    let savedAt = last
    let drawnAt = -Infinity
    passedRef.current = LEGS[legRef.current].findLastIndex((stop) => stop.at * 1000 <= distanceRef.current)

    const save = () => saveTrip({ leg: legRef.current, meters: distanceRef.current })

    const tick = (now) => {
      const elapsed = Math.max(0, (now - last) / 1000)
      last = now
      const dt = Math.min(elapsed, 0.1)

      const atEnd = distanceRef.current >= TRIP_M
      const target = movingRef.current && !atEnd ? CRUISE + 2.5 * Math.sin(now / 4700) : 0
      speed += (target - speed) * (1 - Math.exp(-dt * (target > speed ? 0.7 : 1.6)))
      if (target === 0 && speed < 0.3) speed = 0

      // Real time for distance, so a tab in the background still covers
      // ground (at most 10 minutes at once).
      const d = Math.min(TRIP_M, distanceRef.current + (speed / 3.6) * Math.min(elapsed, 600))
      distanceRef.current = d

      if (!reduceMotion.matches || now - drawnAt > 2000) {
        roadRef.current?.draw(d, dt, speed / 3.6)
        drawnAt = now
      }
      needleRef.current?.setAttribute('transform', `rotate(${(-120 + speed * 2).toFixed(1)})`)
      if (speedRef.current) speedRef.current.textContent = String(Math.round(speed))
      if (wheelRef.current) wheelRef.current.style.rotate = `${(curveAt(d) * 60000).toFixed(1)}deg`

      // A town passed: say so on the windshield.
      const stopsNow = LEGS[legRef.current]
      const passed = stopsNow.findLastIndex((stop) => stop.at * 1000 <= d)
      if (passed > passedRef.current) {
        passedRef.current = passed
        if (passed > 0 && passed < stopsNow.length - 1) {
          setToast({ text: `${stopsNow[passed].name} aa gaya!`, hi: stopsNow[passed].hi, at: now })
        }
      }

      const step = Math.floor(d / 100)
      if (step !== shown) {
        shown = step
        setTrip((current) => ({ ...current, meters: d >= TRIP_M ? TRIP_M : step * 100 }))
      }
      if (now - savedAt > 2000) {
        save()
        savedAt = now
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      save()
    }
  }, [])

  // The town toast fades after a few seconds.
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!confirmRestart) return
    const timer = setTimeout(() => setConfirmRestart(false), 4000)
    return () => clearTimeout(timer)
  }, [confirmRestart])

  const startLeg = (leg) => {
    legRef.current = leg
    distanceRef.current = 0
    passedRef.current = 0
    setTrip({ leg, meters: 0 })
    saveTrip({ leg, meters: 0 })
    setConfirmRestart(false)
  }

  const restart = () => {
    if (confirmRestart) startLeg(trip.leg)
    else setConfirmRestart(true)
  }

  const pressHorn = () => {
    honk()
    setHonking(true)
    setTimeout(() => setHonking(false), 450)
  }

  const cycleSky = () => {
    const order = ['auto', ...SKIES]
    setSkyChoice(order[(order.indexOf(skyChoice) + 1) % order.length])
  }

  // Scrolls to the song list and moves keyboard focus there too.
  const showSongs = () => {
    const list = document.getElementById('gaane')
    list?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    list?.focus({ preventScroll: true })
  }

  const ledText = song
    ? [song.title, song.film, song.singer].filter(Boolean).join('  ·  ')
    : 'Koi gaana nahi'
  const progress = (km / TRIP_KM) * 100

  return (
    <section
      className={`cabin sky-${sky}${driving ? ' is-driving' : ''}${rain ? ' is-raining' : ''}`}
      aria-label="Truck ke andar se"
    >
      <h1 className="sr-only">Truck Wala FM · ट्रक वाला FM</h1>

      {/* ── Windshield ── */}
      <div className="windshield">
        <RoadView ref={roadRef} sky={sky} stops={stops} fort={+fort.toFixed(2)} />

        {rain && (
          <div className="rain" aria-hidden="true">
            <span className="rain-streaks" />
            <span className="rain-drops" />
          </div>
        )}
        <div className="wipers" aria-hidden="true">
          <span className="wiper wiper-left" />
          <span className="wiper wiper-right" />
        </div>

        <div className="cab-frame" aria-hidden="true">
          <div className="cab-header">
            <span className="cab-name">Junnar Express</span>
          </div>
          <Jhalar />
          <div className="mirror">
            <span className="mirror-glass" />
            <NimbuMirchi />
          </div>
        </div>

        {!driving && !arrived && hasSongs && (
          <p className="paused-hint">
            {ready ? 'Gaana chalao, truck chal padega' : 'Signal aa raha hai…'}
          </p>
        )}

        {toast && (
          <p className="town-toast" role="status" key={toast.at}>
            <span lang="mr">{toast.hi}</span>
            {toast.text}
          </p>
        )}

        {arrived && (
          <div className="arrival" role="status">
            <div className="arrival-card">
              <p className="arrival-hi" lang="mr">
                {destination.hi}
              </p>
              <p className="arrival-title">{destination.name} aa gaya!</p>
              <p className="arrival-text">
                {trip.leg === 'jaana'
                  ? '100 km ka safar poora. Saamne Shivneri killa hai.'
                  : '100 km ka safar poora. Ghar aa gaye!'}
              </p>
              <button
                type="button"
                className="chip-button"
                onClick={() => startLeg(trip.leg === 'jaana' ? 'wapsi' : 'jaana')}
              >
                {trip.leg === 'jaana' ? 'Wapas Pune chalo' : 'Phir Junnar chalo'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Dashboard ── */}
      <div className="dashboard">
        <span className="garland" aria-hidden="true" />

        <div className="dash-grid">
          {/* Trip card, on the glovebox */}
          <section className="trip-card" aria-labelledby="trip-title">
            <p className="trip-kicker">Aaj ka route</p>
            <h2 id="trip-title" className="trip-title">
              {start.name} <span aria-hidden="true">➜</span>
              <span className="sr-only">se</span> {destination.name}
            </h2>

            <div className="trip-line" style={{ '--progress': `${progress}%` }}>
              <span className="trip-line-done" />
              {stops.map((stop) => (
                <span
                  key={stop.name}
                  className={stop.at <= km ? 'trip-stop is-passed' : 'trip-stop'}
                  style={{ left: `${stop.at}%` }}
                  title={`${stop.name} · ${stop.at} km`}
                >
                  <span className="trip-stop-name">{stop.name}</span>
                </span>
              ))}
              <svg className="trip-truck" viewBox="0 0 32 20" aria-hidden="true" focusable="false">
                <rect x="1" y="2" width="19" height="12" rx="1.5" fill="#ff2e7e" stroke="#1a0b2e" strokeWidth="1.6" />
                <path d="M20 6h6l4 4v4H20Z" fill="#ffb627" stroke="#1a0b2e" strokeWidth="1.6" strokeLinejoin="round" />
                <circle cx="7" cy="16" r="3" fill="#1a0b2e" />
                <circle cx="25" cy="16" r="3" fill="#1a0b2e" />
              </svg>
            </div>

            <p className="trip-left">
              {arrived ? (
                <>{destination.name} pahunch gaye!</>
              ) : (
                <>
                  <strong>{destination.name}</strong> {kmLeft.toFixed(1)} km door ·{' '}
                  {travelTime(kmLeft)}
                </>
              )}
            </p>
            {next && !arrived && next !== destination && (
              <p className="trip-next">
                Agla padav: {next.name}, {(next.at - km).toFixed(1)} km
              </p>
            )}
            <p className="trip-state">
              {driving
                ? `Truck chal raha hai · ${CRUISE} km/h`
                : arrived
                  ? 'Truck khada hai, safar poora'
                  : 'Truck ruka hai · gaana chalao'}
            </p>

            <div className="cab-switches">
              <button
                type="button"
                className="cab-switch"
                aria-pressed={rain}
                onClick={() => setRain(!rain)}
              >
                <RainIcon />
                Baarish
              </button>
              <button
                type="button"
                className="cab-switch"
                onClick={cycleSky}
                aria-label={`Samay: ${skyChoice === 'auto' ? `apne aap (${SKY_NAME[sky]})` : SKY_NAME[sky]}. Badalne ke liye dabao`}
              >
                <SkyIcon />
                {skyChoice === 'auto' ? `${SKY_NAME[sky]} · auto` : SKY_NAME[sky]}
              </button>
              <button type="button" className="cab-switch only-narrow" onClick={pressHorn}>
                Horn bajao
              </button>
              <button type="button" className="cab-switch" onClick={restart}>
                {confirmRestart ? 'Pakka? Phir dabao' : 'Shuru se'}
              </button>
            </div>

            <p className="sticker">Buri nazar wale tera muh kala</p>
          </section>

          {/* Stereo, in the middle of the dashboard */}
          <section className="stereo" aria-label="Truck ka stereo">
            <div className="stereo-top">
              <span className="stereo-brand">TWFM 90.5</span>
              <span className={isPlaying ? 'on-air is-live' : 'on-air'}>On Air</span>
              <span className="stereo-status">{statusText}</span>
            </div>

            {/* The YouTube player is laid over this box. */}
            <div className="dash-tv" ref={screenRef} />

            <p className="sr-only" aria-live="polite">
              {song ? `Ab baj raha hai: ${song.title}${song.film ? `, ${song.film}` : ''}` : ''}
            </p>
            <div className="led-row">
              <div className={isPlaying ? 'led is-playing' : 'led'} aria-hidden="true">
                <span className="led-track">
                  <span>{ledText}</span>
                  <span>{ledText}</span>
                </span>
              </div>
              <button
                type="button"
                className="led-heart"
                onClick={onToggleFavourite}
                disabled={!song?.youtubeId}
                aria-pressed={isFavourite}
                aria-label="Pasand"
                title={isFavourite ? 'Pasand se hatao' : 'Pasand mein rakho'}
              >
                <HeartIcon filled={isFavourite} />
              </button>
            </div>

            {error && (
              <p className="np-error" role="alert">
                {error}
              </p>
            )}

            <div className="stereo-buttons">
              <button
                type="button"
                className="knob"
                onClick={onPrevious}
                disabled={!hasSongs}
                aria-label="Previous song"
              >
                <PrevIcon />
              </button>
              <button
                type="button"
                className="knob knob-main"
                onClick={onTogglePlay}
                disabled={!ready}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button
                type="button"
                className="knob"
                onClick={onNext}
                disabled={!hasSongs}
                aria-label="Next song"
              >
                <NextIcon />
              </button>
            </div>

            <div className="stereo-modes">
              <button
                type="button"
                className="mode"
                onClick={onToggleShuffle}
                disabled={!canShuffle}
                aria-pressed={shuffle}
              >
                <ShuffleIcon />
                Shuffle
                <span className="mode-state" aria-hidden="true">
                  {shuffle ? 'On' : 'Off'}
                </span>
              </button>
              <button type="button" className="mode" onClick={showSongs}>
                <ListIcon />
                Gaane chuno
              </button>
            </div>
          </section>

          {/* Driver's side: speedometer behind the steering wheel */}
          <section className="driver" aria-label="Speed aur horn">
            <svg className="gauge" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
              <circle className="gauge-face" r="96" />
              <circle className="gauge-rim" r="90" />
              <path className="gauge-red" d={GAUGE_RED} />
              {GAUGE_TICKS.map((tick) => (
                <g key={tick.value}>
                  <line
                    className={tick.major ? 'gauge-tick is-major' : 'gauge-tick'}
                    x1={tick.x1.toFixed(1)}
                    y1={tick.y1.toFixed(1)}
                    x2={tick.x2.toFixed(1)}
                    y2={tick.y2.toFixed(1)}
                  />
                  {tick.major && (
                    <text className="gauge-num" x={tick.lx.toFixed(1)} y={tick.ly.toFixed(1)}>
                      {tick.value}
                    </text>
                  )}
                </g>
              ))}
              <text className="gauge-speed" y="34" ref={speedRef} />
              <text className="gauge-unit" y="48">
                km/h
              </text>
              <g ref={needleRef}>
                <path className="needle" d="M-3.5 12 L0 -78 L3.5 12Z" />
              </g>
              <circle className="needle-cap" r="8" />
              <text className="gauge-odo" y="76">
                {km.toFixed(1).padStart(5, '0')} km
              </text>
            </svg>

            <div className="steering" aria-hidden="true">
              <svg viewBox="-170 -170 340 340" focusable="false" ref={wheelRef}>
                <circle className="wheel-rim" r="150" />
                <circle className="wheel-grip" r="150" />
                <path className="wheel-spoke" d="M-146 -6 C-90 -14 -40 -30 0 -30 C40 -30 90 -14 146 -6 L146 14 C90 10 40 6 0 6 C-40 6 -90 10 -146 14Z" />
                <path className="wheel-spoke" d="M-16 20 L-24 148 L24 148 L16 20Z" />
              </svg>
            </div>
            <button
              type="button"
              className={honking ? 'horn is-honking' : 'horn'}
              onClick={pressHorn}
              aria-label="Horn bajao"
            >
              <span aria-hidden="true">HORN</span>
            </button>
          </section>
        </div>

        <p className="dash-paint" aria-hidden="true">
          Horn OK Please
        </p>
      </div>
    </section>
  )
}
