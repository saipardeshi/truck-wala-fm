import { memo, useEffect, useLayoutEffect, useRef } from 'react'
import { TRUCK_GROUND, TRUCK_H, TRUCK_W } from './SideTruck.jsx'
import './Highway.css'

// ─── The highway scene behind the "Bahar se" view ────────────────────────
// A side-on landscape in layers: sky, mountains, hills, roadside, road and
// verge. Each layer is one tile drawn a few times in a row and slid sideways
// in a loop, nearer layers faster (parallax). The truck sits on the road in
// the page itself (see App.jsx); this component lines the road up with it.
//
// The scenery only moves while a song plays. The speed eases up and down
// instead of jumping, like a truck pulling away and braking.

// Seeded random numbers so the scene is the same on every load.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/**
 * A tile followed by its mirror image, so a range of hills repeats half as
 * often. The two halves meet cleanly because a tile starts and ends at the
 * same height.
 */
function Mirrored({ width, children }) {
  return (
    <>
      {children}
      <g transform={`translate(${width * 2} 0) scale(-1 1)`}>{children}</g>
    </>
  )
}

/** One layer: `children` drawn `copies` times side by side, `width` apart. */
function Strip({ className, width, height, copies, children }) {
  const total = width * copies
  return (
    <svg
      className={`hw-strip ${className}`}
      viewBox={`0 0 ${total} ${height}`}
      preserveAspectRatio="xMinYMax meet"
      style={{ '--ratio': total / height, '--shift': `${(-100 / copies).toFixed(4)}%` }}
      aria-hidden="true"
      focusable="false"
    >
      {Array.from({ length: copies }, (_, i) => (
        <g key={i} transform={i ? `translate(${i * width} 0)` : undefined}>
          {children}
        </g>
      ))}
    </svg>
  )
}

// ── Sky ──

const starRand = seeded(11)
const STARS = Array.from({ length: 170 }, (_, i) => ({
  x: Math.round(starRand() * 1600),
  y: Math.round(starRand() * 620),
  r: +(0.6 + starRand() * 1.4).toFixed(2),
  twinkle: i % 9 === 0,
  delay: +(starRand() * 5).toFixed(2),
}))
// The Milky Way: a band of faint stars, tilted across the sky.
const BAND = Array.from({ length: 150 }, () => {
  const spread = (starRand() + starRand() + starRand() - 1.5) * 70
  return { x: Math.round(starRand() * 1600), y: Math.round(300 + spread), r: +(0.4 + starRand() * 0.8).toFixed(2) }
})

function Stars() {
  return (
    <svg className="hw-stars" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="hw-milky">
          <stop offset="0" stopColor="#dcd6ff" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#9a8fd6" stopOpacity="0.18" />
          <stop offset="1" stopColor="#9a8fd6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform="rotate(-22 800 300)">
        <g filter="url(#hw-blur-l)">
          <ellipse cx="800" cy="300" rx="980" ry="78" fill="url(#hw-milky)" />
          <ellipse cx="640" cy="296" rx="420" ry="16" fill="#05060f" opacity="0.4" />
          <ellipse cx="1080" cy="308" rx="260" ry="12" fill="#05060f" opacity="0.35" />
        </g>
        <g fill="#eef0ff" opacity="0.8">
          {BAND.map((star, i) => (
            <circle key={i} cx={star.x} cy={star.y} r={star.r} />
          ))}
        </g>
      </g>
      <g fill="#fff8e8">
        {STARS.map((star, i) => (
          <circle
            key={i}
            className={star.twinkle ? 'twinkle' : undefined}
            cx={star.x}
            cy={star.y}
            r={star.r}
            style={star.twinkle ? { animationDelay: `${star.delay}s` } : undefined}
          />
        ))}
      </g>
    </svg>
  )
}

const CLOUD =
  'M0 40 C-6 22 14 10 30 18 C38 0 70 -4 84 14 C96 4 120 8 122 28 C140 28 150 40 142 50 L6 50 C-4 50 -6 44 0 40 Z'
const CLOUDS = [
  [60, 70, 1.5],
  [400, 26, 0.9],
  [640, 118, 2],
  [1040, 50, 1.2],
  [1330, 136, 1.4],
]

const Clouds = (
  <g filter="url(#hw-soft)">
    {CLOUDS.map(([x, y, s]) => (
      <path key={x} className="c-cloud" d={CLOUD} transform={`translate(${x} ${y}) scale(${s})`} />
    ))}
    <ellipse className="c-streak" cx="300" cy="196" rx="170" ry="5" />
    <ellipse className="c-streak" cx="900" cy="176" rx="230" ry="6" />
    <ellipse className="c-streak" cx="1420" cy="214" rx="150" ry="4" />
  </g>
)

// ── Mountains (far) ──

const Mountains = (
  <g>
    <path
      className="m-back"
      d="M0 300 V182 C40 178 70 160 110 156 L150 150 C175 148 190 120 215 112 L300 110 C330 110 340 140 370 146 C420 156 460 150 500 138 C540 126 560 96 600 92 L700 90 C730 90 745 120 780 128 C830 140 880 146 930 132 C970 120 990 104 1030 100 L1120 98 C1150 98 1165 130 1200 140 C1260 156 1320 150 1370 138 C1410 128 1440 120 1480 128 C1530 140 1560 176 1600 182 V300 Z"
    />
    {/* A hill fort on the flat top */}
    <path
      className="m-front"
      d="M612 92 V82 h6 v-5 h7 v5 h14 v-8 h11 v8 h14 v-5 h7 v5 h12 v-10 h11 v10 h6 V92 Z"
    />
    <path
      className="m-front"
      d="M0 300 V226 C60 214 110 200 160 204 C220 210 260 196 300 182 C330 172 350 160 380 160 L430 160 C460 160 470 186 510 196 C570 210 640 206 700 196 C760 186 800 170 850 172 C900 174 930 200 980 206 C1040 214 1100 200 1150 188 C1190 178 1210 168 1250 168 L1300 168 C1330 168 1345 196 1390 206 C1450 220 1530 222 1600 226 V300 Z"
    />
    {/* Wind turbines on the ridge */}
    <g className="m-turbine" strokeLinecap="round">
      {[1258, 1292].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i ? 128 : 122}) rotate(${i ? 40 : 12})`}>
          <path d="M0 0 V-34 M0 0 L29 17 M0 0 L-29 17" strokeWidth="2" />
        </g>
      ))}
      <path d="M1258 168 V122 M1292 168 V128" strokeWidth="2.6" />
    </g>
  </g>
)

// ── Hills (mid) ──

const ACACIA_TRUNK = 'M-2.5 0 L-1.5 -24 L-9 -36 L-7 -37 L0 -28 L6 -38 L8 -37 L1.5 -24 L2.5 0 Z'
const ACACIA_TOP = 'M-30 -36 Q-26 -46 -10 -47 Q0 -52 12 -47 Q28 -46 32 -37 Q20 -33 0 -34 Q-18 -33 -30 -36 Z'

function Acacia({ x, y, s, className }) {
  return (
    <g className={className} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d={ACACIA_TRUNK} />
      <path d={ACACIA_TOP} />
    </g>
  )
}

const Hills = (
  <g>
    <path
      className="h-hill"
      d="M0 200 V120 C80 100 150 96 230 108 C320 122 380 140 470 132 C560 124 610 96 700 92 C790 88 850 112 930 122 C1020 134 1080 118 1160 104 C1240 92 1320 108 1400 120 V200 Z"
    />
    {[
      [130, 104, 1.1],
      [300, 122, 0.8],
      [520, 128, 1.2],
      [760, 96, 0.9],
      [990, 132, 1],
      [1210, 102, 1.3],
      [1290, 108, 0.7],
    ].map(([x, y, s]) => (
      <Acacia key={x} className="h-tree" x={x} y={y} s={s} />
    ))}
    {[
      [640, 104],
      [890, 120],
    ].map(([x, y]) => (
      <g key={x} className="h-tree" transform={`translate(${x} ${y})`}>
        <rect x="-14" y="-12" width="28" height="13" />
        <path d="M-18 -12 L0 -23 L18 -12 Z" />
      </g>
    ))}
  </g>
)

// ── Roadside (near) ──

function Neem({ x, s }) {
  return (
    <g transform={`translate(${x} 200) scale(${s})`}>
      <path className="n-trunk" d="M-6 0 L-4 -60 L-16 -82 L-12 -84 L-1 -66 L4 -90 L8 -89 L4 -60 L6 0 Z" />
      <g className="n-leaf">
        <circle cx="-30" cy="-96" r="30" />
        <circle cx="4" cy="-118" r="36" />
        <circle cx="36" cy="-94" r="28" />
        <circle cx="-8" cy="-82" r="26" />
        <circle cx="22" cy="-78" r="22" />
      </g>
      <g className="n-light">
        <circle cx="-8" cy="-132" r="17" />
        <circle cx="-38" cy="-108" r="12" />
      </g>
    </g>
  )
}

function Eucalyptus({ x, s }) {
  return (
    <g transform={`translate(${x} 200) scale(${s})`}>
      <path className="n-pale" d="M-3 0 L-2 -150 L2 -150 L3 0 Z" />
      <g className="n-leaf">
        <ellipse cx="0" cy="-152" rx="16" ry="34" />
        <ellipse cx="-11" cy="-118" rx="12" ry="22" />
        <ellipse cx="11" cy="-126" rx="12" ry="24" />
      </g>
    </g>
  )
}

function Bush({ x, s = 1 }) {
  return (
    <path
      className="n-bush"
      transform={`translate(${x} 200) scale(${s})`}
      d="M-28 0 Q-30 -18 -14 -22 Q-8 -34 6 -28 Q20 -32 26 -18 Q34 -8 28 0 Z"
    />
  )
}

const POLES = Array.from({ length: 12 }, (_, i) => i * 400)
/** A wire hung from pole to pole at height `y`, sagging `sag` between them. */
const wire = (y, sag) =>
  `M0 ${y} ${POLES.map((x) => `Q${x + 200} ${y + sag} ${x + 400} ${y}`).join(' ')}`

const bulbRand = seeded(5)
const DHABA_BULBS = Array.from({ length: 10 }, (_, i) => {
  const t = (i + 0.5) / 10
  const u = 1 - t
  return {
    x: u * u * 200 + 2 * u * t * 245 + t * t * 290,
    y: u * u * -78 + 2 * u * t * -52 + t * t * -84,
    color: ['#ff2e7e', '#ffb627', '#4ee08a', '#12a4d9'][Math.floor(bulbRand() * 4)],
  }
})

function Dhaba({ x }) {
  return (
    <g transform={`translate(${x} 200)`}>
      <rect className="d-wall" x="0" y="-70" width="200" height="70" />
      <rect className="d-roof" x="-10" y="-80" width="220" height="12" />
      <rect className="d-lit" x="24" y="-52" width="40" height="52" />
      <rect className="d-lit" x="92" y="-50" width="72" height="26" />
      <path className="d-wall" d="M128 -50 V-24" strokeWidth="3" />
      <rect className="d-post" x="56" y="-86" width="4" height="8" />
      <rect className="d-post" x="140" y="-86" width="4" height="8" />
      <rect className="d-sign" x="40" y="-120" width="120" height="36" rx="5" />
      <text className="d-sign-text" x="100" y="-94" textAnchor="middle" lang="hi">
        ढाबा
      </text>
      {/* Charpai out front */}
      <rect className="d-cot" x="214" y="-20" width="58" height="7" rx="2" />
      <path className="d-cot-leg" d="M218 -13 V0 M268 -13 V0" />
      <path className="d-string" d="M200 -78 Q245 -52 290 -84" />
      <rect className="d-post" x="288" y="-90" width="4" height="90" />
      {DHABA_BULBS.map((bulb, i) => (
        <circle key={i} className="d-bulb" cx={bulb.x.toFixed(1)} cy={bulb.y.toFixed(1)} r="3.2" fill={bulb.color} />
      ))}
    </g>
  )
}

function Shrine({ x }) {
  return (
    <g transform={`translate(${x} 200)`}>
      <rect className="s-wall" x="-18" y="-34" width="36" height="34" />
      <path className="s-top" d="M-22 -34 H22 L0 -66 Z" />
      <rect className="d-lit" x="-6" y="-24" width="12" height="24" />
      <path className="s-mast" d="M0 -66 V-88" />
      <path className="s-flag" d="M0 -88 L18 -82 L0 -75 Z" />
    </g>
  )
}

function Milestone({ x }) {
  return (
    <g transform={`translate(${x} 200)`}>
      <path className="ms-stone" d="M-13 0 V-28 A13 13 0 0 1 13 -28 V0 Z" />
      <path className="ms-cap" d="M-13 -28 A13 13 0 0 1 13 -28 Z" />
      <text className="ms-text" y="-13" textAnchor="middle" lang="hi">
        सफ़र
      </text>
    </g>
  )
}

const tuftRand = seeded(23)
const FIELD = Array.from({ length: 46 }, (_, i) => ({
  x: 2440 + i * 24 + tuftRand() * 8,
  h: 8 + tuftRand() * 8,
}))

const Roadside = (
  <g>
    {/* Telegraph poles, and the wire between them */}
    <path className="n-wire" d={wire(50, 16)} />
    <path className="n-wire" d={wire(58, 18)} />
    {POLES.map((x) => (
      <g key={x} className="n-pole">
        <rect x={x - 3} y="42" width="6" height="158" />
        <rect x={x - 18} y="46" width="36" height="4" />
      </g>
    ))}

    {/* 0–1200: trees */}
    <Neem x={150} s={1} />
    <Bush x={250} s={1.2} />
    <Bush x={330} />
    <Eucalyptus x={520} s={1} />
    <Eucalyptus x={556} s={0.85} />
    <Bush x={620} s={0.9} />
    <Neem x={860} s={0.8} />
    <Bush x={980} s={1.3} />
    <Acacia className="n-leaf" x={1110} y={200} s={2.4} />

    {/* 1200–2400: the dhaba */}
    <Bush x={1290} s={1.1} />
    <Dhaba x={1420} />
    <Neem x={1860} s={1.15} />
    <Bush x={2010} />
    <Bush x={2200} s={1.3} />
    <Eucalyptus x={2330} s={0.95} />

    {/* 2400–3600: fields and a shrine */}
    {FIELD.map(({ x, h }) => (
      <path key={x} className="n-crop" d={`M${x - 10} 200 Q${x} ${200 - h * 2} ${x + 10} 200 Z`} />
    ))}
    <Shrine x={2760} />
    <Neem x={3200} s={1.35} />
    <Bush x={3360} s={1.1} />
    <Acacia className="n-leaf" x={3500} y={200} s={2} />

    {/* 3600–4800: eucalyptus row and a milestone */}
    {[3700, 3760, 3820, 3880, 3940].map((x, i) => (
      <Eucalyptus key={x} x={x} s={0.85 + (i % 3) * 0.12} />
    ))}
    <Milestone x={4120} />
    <Bush x={4240} s={1.2} />
    <Neem x={4460} s={0.95} />
    <Bush x={4640} />
  </g>
)

// ── Road: guard rail, asphalt and markings ──

const Road = (
  <g>
    <rect className="r-shoulder" x="0" y="40" width="1200" height="160" />
    <rect className="r-asphalt" x="0" y="54" width="1200" height="134" />
    {[
      [140, 90, 70, 6],
      [520, 160, 110, 5],
      [930, 76, 60, 4],
    ].map(([cx, cy, rx, ry]) => (
      <ellipse key={cx} className="r-patch" cx={cx} cy={cy} rx={rx} ry={ry} />
    ))}
    <rect className="r-line" x="0" y="58" width="1200" height="3" />
    <rect className="r-dash" x="60" y="116" width="230" height="5" />
    <rect className="r-dash" x="660" y="116" width="230" height="5" />
    <rect className="r-line" x="0" y="181" width="1200" height="4" />
    {/* Guard rail on its posts */}
    {[40, 240, 440, 640, 840, 1040].map((x) => (
      <g key={x}>
        <rect className="r-post" x={x} y="14" width="9" height="30" />
        <rect className="r-reflector" x={x + 1.5} y="20" width="6" height="5" />
      </g>
    ))}
    <rect className="r-rail" x="0" y="13" width="1200" height="13" />
    <rect className="r-rail-hi" x="0" y="15" width="1200" height="2" />
    <rect className="r-rail-lo" x="0" y="23" width="1200" height="2" />
  </g>
)

// ── Verge in front of the road ──

const frontRand = seeded(41)
const TUFTS = Array.from({ length: 34 }, () => ({
  x: Math.round(frontRand() * 1580 + 10),
  s: +(0.6 + frontRand() * 0.9).toFixed(2),
  flower: frontRand() > 0.7,
}))
const STONES = Array.from({ length: 12 }, () => ({
  x: Math.round(frontRand() * 1580 + 10),
  y: Math.round(26 + frontRand() * 60),
  r: +(3 + frontRand() * 6).toFixed(1),
}))

const Verge = (
  <g>
    <path className="f-ground" d="M0 6 Q200 0 400 6 T800 6 T1200 6 T1600 6 V100 H0 Z" />
    {STONES.map(({ x, y, r }) => (
      <ellipse key={`${x}-${y}`} className="f-stone" cx={x} cy={y} rx={r * 1.6} ry={r} />
    ))}
    {TUFTS.map(({ x, s, flower }) => (
      <g key={x} transform={`translate(${x} 14) scale(${s})`}>
        <path className="f-tuft" d="M-10 0 L-8 -18 L-4 -4 L-1 -24 L2 -4 L7 -20 L6 -2 L12 -12 L10 0 Z" />
        {flower && <circle className="f-flower" cx="-1" cy="-25" r="2.6" />}
      </g>
    ))}
  </g>
)

/** The whole landscape. It never re-renders; CSS paints the sky and colours. */
const Scene = memo(function Scene() {
  return (
    <div className="hw-scene" aria-hidden="true">
      <svg className="hw-defs" width="0" height="0" focusable="false">
        <filter id="hw-soft" x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="hw-blur-l" x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </svg>
      <div className="hw-sky" />
      <Stars />
      <div className="hw-glow" />
      <div className="hw-sun" />
      <div className="hw-moon" />
      <Strip className="hw-clouds" width={1600} height={260} copies={3}>
        {Clouds}
      </Strip>
      <Strip className="hw-far" width={3200} height={300} copies={3}>
        <Mirrored width={1600}>{Mountains}</Mirrored>
      </Strip>
      <div className="hw-ground" />
      <Strip className="hw-mid" width={2800} height={200} copies={4}>
        <Mirrored width={1400}>{Hills}</Mirrored>
      </Strip>
      <Strip className="hw-near" width={4800} height={200} copies={3}>
        {Roadside}
      </Strip>
      <Strip className="hw-road" width={1200} height={200} copies={7}>
        {Road}
      </Strip>
      <div className="hw-verge" />
      <Strip className="hw-front" width={1600} height={100} copies={5}>
        {Verge}
      </Strip>
      <div className="hw-shade" />
      <div className="hw-grain" />
    </div>
  )
})

// ── Behaviour ──

// The CSS animations that make up "driving"; their speed is ramped.
const DRIVE = /^hw-(drive|spin|bounce|sway)$/

/**
 * Eases every driving animation between stopped (rate 0) and full speed
 * (rate 1) instead of switching them on and off. Browsers without
 * getAnimations() fall back to CSS, which just starts and stops them.
 */
function useDriveRamp(rootRef, moving) {
  const rate = useRef(0)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (root && typeof root.getAnimations === 'function') root.dataset.ramp = ''
  }, [rootRef])

  useEffect(() => {
    const root = rootRef.current
    if (!root || !('ramp' in root.dataset)) return
    const animations = root
      .getAnimations({ subtree: true })
      .filter((animation) => DRIVE.test(animation.animationName ?? ''))
    for (const animation of animations) {
      animation.playbackRate = rate.current
      if (animation.playState !== 'running') animation.play()
    }

    const target = moving ? 1 : 0
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      // Pulls away gently, brakes a little quicker.
      const ease = target > rate.current ? 0.8 : 1.5
      rate.current += (target - rate.current) * (1 - Math.exp(-dt * ease))
      if (Math.abs(target - rate.current) < 0.004) rate.current = target
      for (const animation of animations) animation.playbackRate = rate.current
      if (rate.current !== target) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [rootRef, moving])
}

/**
 * Puts the road where the truck's tyres are: sets `--line` on the scene to
 * that height, in px from its top. The truck is laid out by the page (its
 * size depends on the screen), so this follows it on every resize.
 */
function useRoadLine(rootRef) {
  useLayoutEffect(() => {
    const root = rootRef.current
    const truck = root?.querySelector('.truck-art')
    if (!root || !truck) return

    const place = () => {
      const outer = root.getBoundingClientRect()
      const box = truck.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) return
      const scale = Math.min(box.width / TRUCK_W, box.height / TRUCK_H)
      const line = box.bottom - outer.top - (TRUCK_H - TRUCK_GROUND) * scale
      root.style.setProperty('--line', `${line.toFixed(1)}px`)
    }

    place()
    const observer = new ResizeObserver(place)
    observer.observe(root)
    observer.observe(truck)
    document.fonts?.ready.then(place)
    return () => observer.disconnect()
  }, [rootRef])
}

/**
 * The highway with the page on top of it. `children` must include the
 * SideTruck, which the road is lined up with.
 */
export default function Highway({ sky, moving, children }) {
  const rootRef = useRef(null)
  useDriveRamp(rootRef, moving)
  useRoadLine(rootRef)

  return (
    <div className="highway" ref={rootRef} data-sky={sky} data-moving={moving}>
      <Scene />
      {children}
    </div>
  )
}
