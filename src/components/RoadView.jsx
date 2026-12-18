import { memo, useEffect, useImperativeHandle, useRef } from 'react'
import {
  HEIGHT,
  HORIZON,
  ROAD,
  WIDTH,
  Z_NEAR,
  curveAt,
  scaleAt,
  screenX,
  screenY,
  seeded,
  strip,
  wrap,
} from '../road.js'

// ─── Roadside artwork ─────────────────────────────────────────────────────
// Drawn in decimetres (10 units = 1 m) with the base at 0,0 and up negative.
// Text sits in a group scaled down 10× more, so font sizes stay above 1.

const ART = {
  neem: `
    <path class="ink" d="M-3 0 L-2 -28 L2 -28 L3 0Z" fill="#5a3a26"/>
    <path d="M-3 0 L-2.8 -7 L2.8 -7 L3 0Z" fill="#f4efe2"/>
    <path d="M-2.8 -7 L-2.7 -10 L2.7 -10 L2.8 -7Z" fill="#d7263d"/>
    <circle class="ink" cx="-12" cy="-37" r="13" fill="#1d6a3a"/>
    <circle class="ink" cx="12" cy="-39" r="14" fill="#18592f"/>
    <circle class="ink" cx="0" cy="-51" r="16" fill="#23803f"/>
    <circle cx="-5" cy="-56" r="5" fill="#3ea35a" opacity=".7"/>`,
  banyan: `
    <path class="ink" d="M-4 0 L-3 -30 L3 -30 L4 0Z" fill="#4b3020"/>
    <path d="M-4 0 L-3.8 -8 L3.8 -8 L4 0Z" fill="#f4efe2"/>
    <ellipse class="ink" cx="0" cy="-44" rx="32" ry="17" fill="#1a5c34"/>
    <ellipse class="ink" cx="-14" cy="-56" rx="18" ry="13" fill="#227a41"/>
    <ellipse class="ink" cx="14" cy="-58" rx="19" ry="14" fill="#1f6e3b"/>
    <ellipse cx="8" cy="-63" rx="6" ry="4" fill="#3ea35a" opacity=".6"/>`,
  pole: `
    <path class="ink" d="M-1.6 0 L-1 -86 L1 -86 L1.6 0Z" fill="#b9b2c4"/>
    <rect class="ink" x="-11" y="-80" width="22" height="2.2" fill="#7d7690"/>
    <circle cx="-9" cy="-82" r="1.5" fill="#e9e4f2"/>
    <circle cx="9" cy="-82" r="1.5" fill="#e9e4f2"/>
    <circle cx="0" cy="-88" r="1.5" fill="#e9e4f2"/>`,
  bush: `
    <ellipse class="ink" cx="0" cy="-5" rx="9" ry="6" fill="#2b7d43"/>
    <ellipse class="ink" cx="-6" cy="-4" rx="6" ry="4.5" fill="#23693a"/>
    <ellipse class="ink" cx="6" cy="-4.5" rx="6.5" ry="5" fill="#2f8a4b"/>`,
  cane: `
    <path d="M-7 0 Q-8 -14 -12 -25 M-3 0 Q-3 -17 -6 -29 M1 0 Q2 -18 1 -31 M4 0 Q6 -15 10 -27 M8 0 Q10 -11 14 -20"
      fill="none" stroke="#4a9e45" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M-5 0 Q-5 -10 -9 -18 M2 0 Q4 -12 7 -20" fill="none" stroke="#7cc35a" stroke-width="1.2" stroke-linecap="round"/>`,
  milestone: `
    <rect class="ink" x="-3.2" y="-9" width="6.4" height="9" fill="#f5f1e6"/>
    <path class="ink" d="M-3.2 -9 V-10 A3.2 3.2 0 0 1 3.2 -10 V-9Z" fill="#ffb627"/>
    <g transform="scale(0.1)">
      <text class="ms-place" x="0" y="-62" text-anchor="middle"></text>
      <text class="ms-km" x="0" y="-22" text-anchor="middle"></text>
    </g>`,
  board: `
    <rect class="ink" x="-15" y="-30" width="2" height="30" fill="#9a93a6"/>
    <rect class="ink" x="13" y="-30" width="2" height="30" fill="#9a93a6"/>
    <rect class="ink" x="-21" y="-50" width="42" height="22" rx="1.5" fill="#0b7a3e"/>
    <rect x="-19.6" y="-48.6" width="39.2" height="19.2" rx="1" fill="none" stroke="#fff3d6" stroke-width="0.6"/>
    <g transform="scale(0.1)">
      <text class="board-hi" x="0" y="-405" text-anchor="middle"></text>
      <text class="board-en" x="0" y="-335" text-anchor="middle"></text>
    </g>`,
  dhaba: `
    <path class="ink" d="M-46 -30 L46 -30 L40 -40 L-40 -40Z" fill="#8a8396"/>
    <rect class="ink" x="-40" y="-30" width="80" height="30" fill="#ff7b1c"/>
    <rect class="ink" x="-8" y="-20" width="12" height="20" fill="#2a1347"/>
    <rect class="ink" x="12" y="-22" width="20" height="11" fill="#ffe08a"/>
    <rect class="ink" x="-34" y="-22" width="20" height="11" fill="#ffe08a"/>
    <rect class="ink" x="-37" y="-54" width="74" height="13" rx="1.5" fill="#ff2e7e"/>
    <path d="M-40 -30 Q-20 -26 0 -30 Q20 -26 40 -30" fill="none" stroke="#1a0b2e" stroke-width="0.4"/>
    <circle cx="-30" cy="-28" r="1.1" fill="#4ee08a"/><circle cx="-15" cy="-27" r="1.1" fill="#ffb627"/>
    <circle cx="0" cy="-29" r="1.1" fill="#12a4d9"/><circle cx="15" cy="-27" r="1.1" fill="#ff2e7e"/>
    <circle cx="30" cy="-28" r="1.1" fill="#fff3d6"/>
    <rect x="-52" y="-6" width="16" height="2" fill="#c98b4a"/>
    <path d="M-51 -4 V0 M-37 -4 V0" stroke="#7a4f2a" stroke-width="1"/>
    <g transform="scale(0.1)">
      <text class="dhaba-name" x="0" y="-440" text-anchor="middle"></text>
    </g>`,
  bus: `
    <rect class="ink" x="-12.5" y="-32" width="25" height="29" rx="2.5" fill="#c8102e"/>
    <rect class="ink" x="-11" y="-28" width="22" height="10" rx="1" fill="#2a3b4f"/>
    <rect x="-12.5" y="-15" width="25" height="3" fill="#ffb627"/>
    <rect class="ink" x="-8" y="-32" width="16" height="3.4" fill="#1a0b2e"/>
    <g transform="scale(0.1)"><text class="bus-board" x="0" y="-293" text-anchor="middle">ST</text></g>
    <circle class="ink" cx="-9" cy="-8" r="2" fill="#fff6c8"/>
    <circle class="ink" cx="9" cy="-8" r="2" fill="#fff6c8"/>
    <rect x="-12" y="-3" width="4.5" height="3" fill="#1a0b2e"/>
    <rect x="7.5" y="-3" width="4.5" height="3" fill="#1a0b2e"/>`,
  truck: `
    <rect class="ink" x="-12.5" y="-30" width="25" height="24" rx="2" fill="#ffb627"/>
    <rect x="-12.5" y="-31.5" width="25" height="3.5" fill="#ff2e7e"/>
    <rect class="ink" x="-10.5" y="-26" width="21" height="9" rx="1" fill="#2a3b4f"/>
    <rect class="ink" x="-11" y="-15" width="22" height="6" fill="#19b36b"/>
    <path d="M-11 -12 H11" stroke="#1a0b2e" stroke-width="0.5"/>
    <circle class="ink" cx="-9" cy="-7.5" r="2" fill="#fff6c8"/>
    <circle class="ink" cx="9" cy="-7.5" r="2" fill="#fff6c8"/>
    <rect x="-12" y="-4" width="4.5" height="4" fill="#1a0b2e"/>
    <rect x="7.5" y="-4" width="4.5" height="4" fill="#1a0b2e"/>`,
}

// Rows of roadside things that repeat: `count` of them, `spacing` metres
// apart, `x` metres to the side (negative = left).
const ROWS = [
  { art: ['neem', 'banyan', 'neem'], count: 8, spacing: 31, x: [-6.5, -11], size: [0.8, 1.25], phase: 7 },
  { art: ['banyan', 'neem'], count: 8, spacing: 36, x: [8.5, 14], size: [0.85, 1.3], phase: 19 },
  { art: ['pole'], count: 6, spacing: 52, x: [-3.9, -3.9], size: [1, 1], phase: 11, fixed: true },
  { art: ['bush', 'cane', 'bush'], count: 10, spacing: 19, x: [-4.4, -5.8], size: [0.7, 1.2], phase: 2 },
  { art: ['cane', 'bush'], count: 10, spacing: 23, x: [5.8, 7.6], size: [0.7, 1.2], phase: 13 },
]

const DHABAS = ['Sahyadri Dhaba', 'Hotel Highway King', 'Annapurna Dhaba', 'Malhar Misal House']
const DHABA_EVERY = 7300
const DHABA_AT = 2600
const MILESTONE_SEEN = 420 // metres ahead a milestone appears
const BOARD_BEFORE = 300 // a town's board stands this far before it

// Stars and clouds: the same every load.
const rand = seeded(11)
const STARS = Array.from({ length: 70 }, () => ({
  x: Math.round(rand() * WIDTH),
  y: Math.round(rand() * 200),
  r: +(0.6 + rand() * 1.4).toFixed(2),
}))

const SVG_NS = 'http://www.w3.org/2000/svg'

function makeArt(kind) {
  const g = document.createElementNS(SVG_NS, 'g')
  g.setAttribute('class', `obj obj-${kind}`)
  g.innerHTML = ART[kind]
  g.style.display = 'none'
  return g
}

/**
 * Builds the moving parts of the scene inside `svg` and returns `draw`,
 * which places everything for a truck `d` metres into its trip.
 */
function buildScene(svg, getRoute) {
  const $ = (selector) => svg.querySelector(selector)
  const shoulder = $('.shoulder')
  const asphalt = $('.asphalt')
  const edgeLeft = $('.edge-left')
  const edgeRight = $('.edge-right')
  const beam = $('.beam')
  const dashLayer = $('.dashes')
  const layer = $('.objects')
  const glows = [$('.glow-a'), $('.glow-b')]

  // Centre-line dashes: 3.5 m long every 9 m.
  const DASH_EVERY = 9
  const DASH_COUNT = 30
  const dashes = Array.from({ length: DASH_COUNT }, () => {
    const dash = document.createElementNS(SVG_NS, 'polygon')
    dashLayer.append(dash)
    return dash
  })

  const things = []
  const add = (thing) => {
    layer.append(thing.el)
    things.push({ shown: false, z: 0, ...thing })
    return things.at(-1)
  }

  ROWS.forEach((row, r) => {
    for (let i = 0; i < row.count; i++) {
      add({ el: makeArt(row.art[i % row.art.length]), row, i, seed: r * 1000 + i, cycle: NaN })
    }
  })
  const milestone = add({ el: makeArt('milestone'), key: '' })
  const board = add({ el: makeArt('board'), key: '' })
  const dhaba = add({ el: makeArt('dhaba'), cycle: NaN })
  const bus = add({ el: makeArt('bus') })
  const truck = add({ el: makeArt('truck') })
  const text = (thing, selector, value) => {
    thing.el.querySelector(selector).textContent = value
  }

  // One oncoming vehicle at a time, on the right-hand lane.
  const traffic = { vehicle: null, z: 0, wait: 5, turn: 0 }

  let order = []

  function show(thing, visible) {
    if (thing.shown !== visible) {
      thing.shown = visible
      thing.el.style.display = visible ? '' : 'none'
    }
  }

  function place(thing, x, z, curve, { size = 1, flip = 1, fadeFrom = Infinity, fadeOver = 40 } = {}) {
    thing.z = z
    const s = scaleAt(z) * 0.1 * size
    thing.el.setAttribute(
      'transform',
      `translate(${screenX(x, z, curve).toFixed(1)} ${screenY(z).toFixed(1)}) scale(${(s * flip).toFixed(4)} ${s.toFixed(4)})`,
    )
    const fade = Math.min(1, (fadeFrom - z) / fadeOver)
    thing.el.style.opacity = fade < 1 ? Math.max(0, fade).toFixed(2) : ''
  }

  function draw(d, dt, speed) {
    const curve = curveAt(d)
    const { stops, version } = getRoute()

    shoulder.setAttribute('d', strip(-4.8, 7.6, curve))
    asphalt.setAttribute('d', strip(ROAD.left, ROAD.right, curve))
    edgeLeft.setAttribute('d', strip(ROAD.left + 0.12, ROAD.left + 0.27, curve, Z_NEAR, 300))
    edgeRight.setAttribute('d', strip(ROAD.right - 0.27, ROAD.right - 0.12, curve, Z_NEAR, 300))
    beam.setAttribute('d', strip(-1.9, 1.5, curve, 6.5, 75))

    dashes.forEach((dash, i) => {
      const z1 = wrap(i * DASH_EVERY - d, DASH_EVERY * DASH_COUNT) + Z_NEAR
      const z2 = z1 + 3.5
      const a = ROAD.centre - 0.07
      const b = ROAD.centre + 0.07
      dash.setAttribute(
        'points',
        `${screenX(a, z1, curve).toFixed(1)},${screenY(z1).toFixed(1)} ${screenX(b, z1, curve).toFixed(1)},${screenY(z1).toFixed(1)} ${screenX(b, z2, curve).toFixed(1)},${screenY(z2).toFixed(1)} ${screenX(a, z2, curve).toFixed(1)},${screenY(z2).toFixed(1)}`,
      )
    })

    // Trees, poles and fields: each one comes round again after the row's length.
    for (const thing of things) {
      if (!thing.row) continue
      const { row } = thing
      const length = row.spacing * row.count
      const ahead = row.spacing * thing.i + row.phase - d
      const cycle = Math.floor(ahead / length)
      if (cycle !== thing.cycle) {
        thing.cycle = cycle
        const r = seeded(thing.seed * 7919 + cycle * 104729)
        thing.x = row.x[0] + (row.x[1] - row.x[0]) * r()
        thing.size = row.size[0] + (row.size[1] - row.size[0]) * r()
        thing.flip = row.fixed || r() < 0.5 ? 1 : -1
      }
      const z = wrap(ahead, length) + Z_NEAR
      show(thing, true)
      place(thing, thing.x, z, curve, { size: thing.size, flip: thing.flip, fadeFrom: length + Z_NEAR })
    }

    // A milestone every kilometre, counting down to the destination.
    const destination = stops.at(-1)
    const mark = Math.floor(d / 1000) + 1
    const left = destination.at - mark
    const msZ = mark * 1000 - d
    const msVisible = left >= 0 && msZ > Z_NEAR && msZ < MILESTONE_SEEN
    show(milestone, msVisible)
    if (msVisible) {
      const key = `${version}:${mark}`
      if (milestone.key !== key) {
        milestone.key = key
        text(milestone, '.ms-place', destination.name.toUpperCase())
        text(milestone, '.ms-km', String(left))
      }
      place(milestone, -3.1, msZ, curve, { fadeFrom: MILESTONE_SEEN })
    }

    // The green board before each town.
    const next = stops.findIndex((stop, i) => i > 0 && stop.at * 1000 - BOARD_BEFORE - d > Z_NEAR)
    const boardZ = next === -1 ? Infinity : stops[next].at * 1000 - BOARD_BEFORE - d
    const boardVisible = boardZ < 600
    show(board, boardVisible)
    if (boardVisible) {
      const key = `${version}:${next}`
      if (board.key !== key) {
        board.key = key
        text(board, '.board-hi', stops[next].hi)
        text(board, '.board-en', stops[next].name)
      }
      place(board, -5.2, boardZ, curve, { fadeFrom: 600, fadeOver: 80 })
    }

    // A dhaba now and then, set back from the road.
    const dhabaAhead = DHABA_AT - d
    const dhabaZ = wrap(dhabaAhead, DHABA_EVERY) + Z_NEAR
    const dhabaVisible = dhabaZ < 520
    show(dhaba, dhabaVisible)
    if (dhabaVisible) {
      const cycle = Math.floor(dhabaAhead / DHABA_EVERY)
      if (cycle !== dhaba.cycle) {
        dhaba.cycle = cycle
        text(dhaba, '.dhaba-name', DHABAS[wrap(cycle, DHABAS.length)])
      }
      place(dhaba, -14, dhabaZ, curve, { fadeFrom: 520, fadeOver: 80 })
    }

    // Oncoming traffic keeps coming even when our truck is stopped.
    if (!traffic.vehicle) {
      traffic.wait -= dt
      if (traffic.wait <= 0) {
        traffic.turn += 1
        traffic.vehicle = traffic.turn % 2 ? bus : truck
        traffic.z = 560
      }
    } else {
      traffic.z -= (speed + 13) * dt
      if (traffic.z < Z_NEAR) {
        show(traffic.vehicle, false)
        traffic.vehicle = null
        traffic.wait = 9 + ((traffic.turn * 37) % 17)
      }
    }
    for (const vehicle of [bus, truck]) if (vehicle !== traffic.vehicle) show(vehicle, false)
    const vehicle = traffic.vehicle
    if (vehicle) {
      show(vehicle, true)
      place(vehicle, ROAD.oncomingLane, traffic.z, curve, { fadeFrom: 560, fadeOver: 60 })
      // Headlight glow, drawn above the night shade.
      const s = scaleAt(traffic.z) * 0.1
      const x = screenX(ROAD.oncomingLane, traffic.z, curve)
      const y = screenY(traffic.z) - 8 * s
      glows.forEach((glow, i) => {
        glow.setAttribute('cx', (x + (i ? 9 : -9) * s).toFixed(1))
        glow.setAttribute('cy', y.toFixed(1))
        glow.setAttribute('r', Math.max(3, 9 * s).toFixed(1))
      })
    } else {
      for (const glow of glows) glow.setAttribute('r', '0')
    }

    // Far things first. Reorder the DOM only when the order changes.
    const visible = things.filter((thing) => thing.shown).sort((a, b) => b.z - a.z)
    if (visible.length !== order.length || visible.some((thing, i) => thing !== order[i])) {
      for (const thing of visible) layer.append(thing.el)
      order = visible
    }
  }

  return {
    draw,
    destroy() {
      layer.replaceChildren()
      dashLayer.replaceChildren()
    },
  }
}

/**
 * The view through the windshield. Static parts (sky, hills, fort) are
 * React; the moving parts are placed by `draw(d, dt, speed)` on every frame
 * through the `ref` handle, without re-rendering.
 */
function RoadView({ ref, sky, stops, fort = 0 }) {
  const svgRef = useRef(null)
  const sceneRef = useRef(null)
  const routeRef = useRef({ stops, version: 0 })

  useEffect(() => {
    routeRef.current = { stops, version: routeRef.current.version + 1 }
  }, [stops])

  useEffect(() => {
    const scene = buildScene(svgRef.current, () => routeRef.current)
    sceneRef.current = scene
    return () => {
      sceneRef.current = null
      scene.destroy()
    }
  }, [])

  useImperativeHandle(ref, () => ({ draw: (d, dt, speed) => sceneRef.current?.draw(d, dt, speed) }), [])

  return (
    <svg
      ref={svgRef}
      className={`road-view sky-${sky}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="rv-sky-subah" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fa8d8" />
          <stop offset="0.5" stopColor="#f3b7b0" />
          <stop offset="0.82" stopColor="#ffd6a0" />
          <stop offset="1" stopColor="#fff0c8" />
        </linearGradient>
        <linearGradient id="rv-sky-din" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4fa6e8" />
          <stop offset="0.7" stopColor="#bfe4ff" />
          <stop offset="1" stopColor="#fff1c9" />
        </linearGradient>
        <linearGradient id="rv-sky-shaam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1347" />
          <stop offset="0.45" stopColor="#c2366b" />
          <stop offset="0.78" stopColor="#ff7b1c" />
          <stop offset="1" stopColor="#ffc35a" />
        </linearGradient>
        <linearGradient id="rv-sky-raat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0824" />
          <stop offset="0.7" stopColor="#24134a" />
          <stop offset="1" stopColor="#4a2a6e" />
        </linearGradient>
        <linearGradient id="rv-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff1c4" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff1c4" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="rv-glow">
          <stop offset="0" stopColor="#fffbe6" stopOpacity="1" />
          <stop offset="0.35" stopColor="#ffe28a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe28a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect className="sky" width={WIDTH} height={HEIGHT} />
      <circle className="sun" cx="930" cy="110" r="34" />
      <circle className="sunset-sun" cx="300" cy="238" r="60" />
      <g className="clouds">
        <g className="cloud cloud-a">
          <ellipse cx="200" cy="90" rx="70" ry="18" />
          <ellipse cx="240" cy="78" rx="40" ry="20" />
        </g>
        <g className="cloud cloud-b">
          <ellipse cx="760" cy="60" rx="90" ry="16" />
          <ellipse cx="720" cy="50" rx="44" ry="18" />
        </g>
      </g>

      {/* Sahyadri ranges: the flat-topped hills of the Deccan */}
      <path
        className="hill-far"
        d="M0 250 L0 196 L70 190 L110 176 L190 172 L230 186 L300 184 L340 166 L430 162 L470 180 L540 186 L600 200 L660 194 L700 178 L790 174 L830 188 L900 182 L940 168 L1040 164 L1080 184 L1140 180 L1200 186 L1200 250Z"
      />
      <path
        className="hill-near"
        d="M0 250 L0 222 L60 220 L90 210 L170 208 L200 222 L280 228 L330 232 L380 226 L420 214 L480 212 L520 230 L600 240 L690 236 L730 222 L800 218 L850 230 L930 234 L980 220 L1060 216 L1100 226 L1200 228 L1200 250Z"
      />

      {/* Shivneri fort rises over Junnar as the truck gets close */}
      {fort > 0 && (
        <g
          className="fort"
          transform={`translate(830 252) scale(${(0.45 + fort * 0.75).toFixed(3)})`}
          opacity={Math.min(1, fort * 2.5).toFixed(2)}
        >
          <path className="fort-hill" d="M-170 0 L-120 -42 L-80 -66 L-46 -74 L46 -74 L80 -64 L122 -38 L170 0Z" />
          <path
            className="fort-wall"
            d="M-52 -74 V-88 H-46 V-84 H-38 V-88 H-30 V-84 H-22 V-88 H-14 V-84 H-6 V-88 H2 V-84 H10 V-88 H18 V-84 H26 V-88 H34 V-84 H42 V-88 H52 V-74Z"
          />
          <rect className="fort-wall" x="-62" y="-94" width="14" height="20" rx="3" />
          <rect className="fort-wall" x="48" y="-94" width="14" height="20" rx="3" />
          <path d="M55 -94 V-122" stroke="#1a0b2e" strokeWidth="2" />
          <path d="M56 -122 L78 -114 L56 -106Z" fill="#ff7b1c" />
        </g>
      )}

      <rect className="ground" y={HORIZON} width={WIDTH} height={HEIGHT - HORIZON} />
      <g className="furrows">
        {[-900, -650, -420, -220, -40, 1700, 1950, 2250, 2600, 3000].map((x) => (
          <path key={x} d={`M600 ${HORIZON} L${x} ${HEIGHT}`} />
        ))}
      </g>

      <path className="shoulder" />
      <path className="asphalt" />
      <path className="edge edge-left" />
      <path className="edge edge-right" />
      <g className="dashes" />
      <g className="objects" />

      <rect className="night-shade" width={WIDTH} height={HEIGHT} />
      <g className="stars">
        {STARS.map((star, i) => (
          <circle key={i} cx={star.x} cy={star.y} r={star.r} />
        ))}
      </g>
      <g className="moon">
        <circle cx="965" cy="100" r="28" fill="#fff3d6" />
        <circle cx="978" cy="91" r="25" fill="#0d0a29" />
      </g>
      <path className="beam" />
      <circle className="glow glow-a" r="0" />
      <circle className="glow glow-b" r="0" />
    </svg>
  )
}

export default memo(RoadView)
