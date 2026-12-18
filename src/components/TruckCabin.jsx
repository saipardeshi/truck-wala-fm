import { memo, useEffect, useRef, useState } from 'react'
import { honk } from '../horn.js'
import { curveAt } from '../road.js'
import {
  Coil,
  Diya,
  Extinguisher,
  Fan,
  Garland,
  RoofPaint,
  SteeringWheel,
  Tassels,
  Valance,
} from './CabDecor.jsx'
import { Progress, Volume } from './Deck.jsx'
import {
  HeartIcon,
  ListIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RainIcon,
  RepeatIcon,
  ShuffleIcon,
} from './Icons.jsx'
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

// ─── Small helpers ────────────────────────────────────────────────────────

function travelTime(km) {
  const minutes = Math.round((km / CRUISE) * 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const h = `${hours} ${hours === 1 ? 'ghanta' : 'ghante'}`
  return rest ? `${h} ${rest} min` : h
}

// Speedometer: a half dial seen through the top of the steering wheel,
// 0 km/h at the far left and 120 km/h at the far right.
const dialAngle = (kmh) => -90 + kmh * 1.5
const dialPoint = (kmh, radius) => {
  const angle = (dialAngle(kmh) * Math.PI) / 180
  return `${(Math.sin(angle) * radius).toFixed(1)} ${(-Math.cos(angle) * radius).toFixed(1)}`
}
const GAUGE_RED = `M${dialPoint(100, 72)} A72 72 0 0 1 ${dialPoint(120, 72)}`

const GAUGE_TICKS = Array.from({ length: 13 }, (_, i) => {
  const angle = (dialAngle(i * 10) * Math.PI) / 180
  const major = i % 2 === 0
  const inner = major ? 60 : 66
  return {
    value: i * 10,
    major,
    x1: (Math.sin(angle) * inner).toFixed(1),
    y1: (-Math.cos(angle) * inner).toFixed(1),
    x2: (Math.sin(angle) * 72).toFixed(1),
    y2: (-Math.cos(angle) * 72).toFixed(1),
    lx: (Math.sin(angle) * 48).toFixed(1),
    ly: (-Math.cos(angle) * 48 + 4).toFixed(1),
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

/** Everything around and on the glass. Static, so it's drawn once. */
const GlassDecor = memo(function GlassDecor() {
  return (
    <div className="glass-decor" aria-hidden="true">
      <span className="glass-shine" />
      <span className="pillar pillar-left" />
      <span className="pillar pillar-right" />
      <Valance />
      <Tassels />
      <div className="mirror">
        <span className="mirror-glass" />
        <NimbuMirchi />
      </div>
      <Fan />
      <Coil />
      <Extinguisher />
      <p className="glass-sticker" lang="hi">
        शुभ
        <br />
        यात्रा
      </p>
    </div>
  )
})

/** The dashboard itself: its paint, the velvet mat, the garland and the diya. */
const DashDecor = memo(function DashDecor() {
  return (
    <div className="dash-decor" aria-hidden="true">
      <span className="dash-body" />
      <span className="dash-mat" />
      <Garland />
      <Diya />
    </div>
  )
})

/**
 * The radio seen from the driver's seat of a decorated truck: the road
 * through the windshield under a printed curtain and swinging pompoms, and
 * a dashboard with the stereo (its screen is where the YouTube player
 * sits), the trip to Junnar and the steering wheel, whose middle is the horn.
 *
 * The truck drives only while a song plays: pause the song and it stops.
 */
export default function TruckCabin({
  topBar,
  sky,
  screenRef,
  song,
  songKey,
  statusText,
  moving,
  isPlaying,
  ready,
  hasSongs,
  canShuffle,
  shuffle,
  repeat,
  isFavourite,
  error,
  getTimes,
  seek,
  volume,
  muted,
  onVolume,
  onToggleMute,
  onPrevious,
  onTogglePlay,
  onNext,
  onToggleShuffle,
  onToggleRepeat,
  onToggleFavourite,
  onShowSongs,
}) {
  const [trip, setTrip] = useState(loadTrip)
  const [rain, setRain] = useState(false)
  const [honking, setHonking] = useState(false)
  const [toast, setToast] = useState(null)
  const [confirmRestart, setConfirmRestart] = useState(false)

  // The engine works on refs; React state follows in 100 m steps.
  const distanceRef = useRef(trip.meters)
  const legRef = useRef(trip.leg)
  const movingRef = useRef(moving)
  const roadRef = useRef(null)
  const needleRef = useRef(null)
  const speedRef = useRef(null)
  const wheelRef = useRef(null)
  const passedRef = useRef(-1)
  const honkTimer = useRef(0)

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
      needleRef.current?.setAttribute('transform', `rotate(${dialAngle(speed).toFixed(1)})`)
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

  useEffect(() => () => clearTimeout(honkTimer.current), [])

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
    clearTimeout(honkTimer.current)
    honkTimer.current = setTimeout(() => setHonking(false), 450)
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

      {/* ── Roof: the painted ceiling, the top bar and the name board ── */}
      <div className="cab-roof">
        <RoofPaint />
        {topBar}
        <div className="cab-board" aria-hidden="true">
          <span className="cab-name" lang="hi">
            जुन्नर एक्सप्रेस
          </span>
        </div>
        <span className="cab-leds" aria-hidden="true" />
      </div>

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

        <GlassDecor />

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
      <div className="dash">
        <DashDecor />

        <div className="dash-grid">
          {/* The route chart, taped to the glovebox */}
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
                <rect x="1" y="2" width="19" height="12" rx="1.5" fill="#e0561c" stroke="#1a0b2e" strokeWidth="1.6" />
                <path d="M20 6h6l4 4v4H20Z" fill="#12a4d9" stroke="#1a0b2e" strokeWidth="1.6" strokeLinejoin="round" />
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
              {driving ? (
                <>
                  Truck chal raha hai · <span className="trip-speed" ref={speedRef} /> km/h
                </>
              ) : arrived ? (
                'Truck khada hai, safar poora'
              ) : (
                'Truck ruka hai · gaana chalao'
              )}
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
              <button type="button" className="cab-switch" onClick={restart}>
                {confirmRestart ? 'Pakka? Phir dabao' : 'Shuru se'}
              </button>
              <p className="sticker">Buri nazar wale tera muh kala</p>
            </div>
          </section>

          {/* The stereo, in the middle of the dashboard */}
          <section className="stereo" aria-label="Truck ka stereo">
            {/* The YouTube player is laid over this box. */}
            <div className="dash-tv" ref={screenRef} />

            <div className="stereo-panel">
              <div className="stereo-top">
                <span className="stereo-brand">TWFM 90.5</span>
                <span className={isPlaying ? 'on-air is-live' : 'on-air'}>On Air</span>
                <span className="stereo-status">{statusText}</span>
              </div>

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

              <Progress getTimes={getTimes} seek={seek} playing={isPlaying} songKey={songKey} />

              <div className="stereo-buttons">
                <button
                  type="button"
                  className="knob knob-small"
                  onClick={onToggleShuffle}
                  disabled={!canShuffle}
                  aria-pressed={shuffle}
                  aria-label="Shuffle"
                >
                  <ShuffleIcon />
                </button>
                <button
                  type="button"
                  className="knob"
                  onClick={onPrevious}
                  disabled={!hasSongs}
                  aria-label="Pichhla gaana"
                >
                  <PrevIcon />
                </button>
                <button
                  type="button"
                  className="knob knob-main"
                  onClick={onTogglePlay}
                  disabled={!ready}
                  aria-label={isPlaying ? 'Roko' : 'Chalao'}
                >
                  {isPlaying ? <PauseIcon /> : <PlayIcon />}
                </button>
                <button
                  type="button"
                  className="knob"
                  onClick={onNext}
                  disabled={!hasSongs}
                  aria-label="Agla gaana"
                >
                  <NextIcon />
                </button>
                <button
                  type="button"
                  className="knob knob-small"
                  onClick={onToggleRepeat}
                  disabled={!hasSongs}
                  aria-pressed={repeat}
                  aria-label="Yahi gaana dobara"
                >
                  <RepeatIcon />
                </button>
              </div>

              <div className="stereo-foot">
                <button type="button" className="stereo-list" onClick={onShowSongs}>
                  <ListIcon />
                  Gaane chuno
                </button>
                <Volume volume={volume} muted={muted} onVolume={onVolume} onToggleMute={onToggleMute} />
              </div>
            </div>
          </section>

          {/* The driver's side: the speedometer through the top of the wheel */}
          <section className="driver" aria-label="Speed aur horn">
            <div className="steer">
              <svg className="gauge" viewBox="-80 -80 160 86" aria-hidden="true" focusable="false">
                <path className="gauge-hood" d="M-80 6V0A80 80 0 0 1 80 0V6Z" />
                <path className="gauge-face" d="M-76 2V0A76 76 0 0 1 76 0V2Z" />
                <path className="gauge-red" d={GAUGE_RED} />
                {GAUGE_TICKS.map((tick) => (
                  <g key={tick.value}>
                    <line
                      className={tick.major ? 'gauge-tick is-major' : 'gauge-tick'}
                      x1={tick.x1}
                      y1={tick.y1}
                      x2={tick.x2}
                      y2={tick.y2}
                    />
                    {tick.major && (
                      <text className="gauge-num" x={tick.lx} y={tick.ly}>
                        {tick.value}
                      </text>
                    )}
                  </g>
                ))}
                <text className="gauge-unit" y="-22">
                  km/h
                </text>
                <g ref={needleRef}>
                  <path className="needle" d="M-2.6 6 L0 -68 L2.6 6Z" />
                </g>
                <circle className="needle-cap" r="6" />
              </svg>

              <div className="wheel-turn" ref={wheelRef}>
                <SteeringWheel />
              </div>

              <button
                type="button"
                className={honking ? 'horn is-honking' : 'horn'}
                onClick={pressHorn}
                aria-label="Horn bajao"
                title="Horn bajao"
              >
                <span aria-hidden="true">HORN</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </section>
  )
}
