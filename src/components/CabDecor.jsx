// The inside of a decorated Indian truck cab: painted ceiling, curtain
// valance with fringe, pompom tassels, the coiled cable, a fire
// extinguisher, a little fan, the dashboard garland and diya, and the
// fur-covered steering wheel. All of it is static artwork.

/** Deterministic "random" numbers, so the art is the same on every render. */
function seeded(seed) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }
}

const n1 = (value) => Math.round(value * 10) / 10

// ─── Painted ceiling ──────────────────────────────────────────────────────

const ROOF_DOTS = [
  [0, 0],
  [56, 0],
  [0, 56],
  [56, 56],
]

/** Diamonds and dots, the way cab ceilings are painted. */
export function RoofPaint() {
  return (
    <svg className="roof-paint" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="cab-roof" width="56" height="56" patternUnits="userSpaceOnUse">
          <rect width="56" height="56" fill="#a3161f" />
          <path d="M28 3 L53 28 L28 53 L3 28Z" fill="#f2b521" />
          <path d="M28 11 L45 28 L28 45 L11 28Z" fill="#1d8a4a" />
          <path d="M28 18 L38 28 L28 38 L18 28Z" fill="#e0561c" />
          <circle cx="28" cy="28" r="3.4" fill="#fff3d6" />
          {ROOF_DOTS.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="#12a4d9" />
          ))}
          <circle cx="28" cy="1.5" r="1.6" fill="#fff3d6" />
          <circle cx="28" cy="54.5" r="1.6" fill="#fff3d6" />
          <circle cx="1.5" cy="28" r="1.6" fill="#fff3d6" />
          <circle cx="54.5" cy="28" r="1.6" fill="#fff3d6" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cab-roof)" />
    </svg>
  )
}

// ─── Curtain valance and fringe ───────────────────────────────────────────

const SWAG_W = 96
const SWAG_TOP = 30
const SWAG_DIP = 62 // Bezier control point; the cloth dips to 46 between ties
const swagY = (x) => {
  const t = x / SWAG_W
  return SWAG_TOP + 2 * t * (1 - t) * (SWAG_DIP - SWAG_TOP)
}

// Fringe threads hanging from the curtain's edge, as two paths (two colours).
const FRINGE = (() => {
  const rand = seeded(11)
  let dark = ''
  let red = ''
  const beads = []
  for (let x = 1.2; x < SWAG_W; x += 2.4) {
    const top = swagY(x) + 1
    const bottom = top + 10 + rand() * 9
    const line = `M${n1(x)} ${n1(top)}V${n1(bottom)}`
    if (rand() > 0.3) dark += line
    else red += line
    if (rand() > 0.82) beads.push({ x: n1(x), y: n1(bottom) })
  }
  return { dark, red, beads }
})()

const SWAG_EDGE = `M0 ${SWAG_TOP} Q${SWAG_W / 2} ${SWAG_DIP} ${SWAG_W} ${SWAG_TOP}`

/** The printed curtain across the top of the windshield, with its fringe. */
export function Valance() {
  return (
    <svg className="valance" width="100%" height="66" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="cab-cloth" width="18" height="18" patternUnits="userSpaceOnUse">
          <rect width="18" height="18" fill="#f2b521" />
          <circle cx="9" cy="9" r="3.2" fill="#c4161c" />
          <circle cx="9" cy="9" r="1.2" fill="#fff3d6" />
          <path d="M0 0 L4 0 L0 4Z M18 18 L14 18 L18 14Z M18 0 L18 4 L14 0Z M0 18 L0 14 L4 18Z" fill="#1d8a4a" />
        </pattern>
        <pattern id="cab-valance" width={SWAG_W} height="66" patternUnits="userSpaceOnUse">
          <path d={`M0 0 H${SWAG_W} V${SWAG_TOP} Q${SWAG_W / 2} ${SWAG_DIP} 0 ${SWAG_TOP}Z`} fill="url(#cab-cloth)" />
          <path d={FRINGE.dark} stroke="#1a0707" strokeWidth="1.3" />
          <path d={FRINGE.red} stroke="#7a1018" strokeWidth="1.3" />
          {FRINGE.beads.map((bead) => (
            <circle key={bead.x} cx={bead.x} cy={bead.y} r="1.6" fill="#ffd34d" />
          ))}
          <path d={SWAG_EDGE} fill="none" stroke="#6d0f1f" strokeWidth="5" />
          <path d={SWAG_EDGE} fill="none" stroke="#ffd34d" strokeWidth="1.3" strokeDasharray="2 3" />
          <rect width={SWAG_W} height="9" fill="#6d0f1f" />
          <rect y="9" width={SWAG_W} height="2" fill="#ffd34d" />
          <circle cx="0" cy={SWAG_TOP} r="5.5" fill="#ffd34d" stroke="#6d0f1f" strokeWidth="1.6" />
          <circle cx={SWAG_W} cy={SWAG_TOP} r="5.5" fill="#ffd34d" stroke="#6d0f1f" strokeWidth="1.6" />
        </pattern>
      </defs>
      <rect width="100%" height="66" fill="url(#cab-valance)" />
    </svg>
  )
}

// ─── Pompom tassels ───────────────────────────────────────────────────────

const POMPOM = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2
  return [n1(Math.cos(angle) * 8.5), n1(Math.sin(angle) * 8.5)]
})

// Spread along the curtain, clear of the mirror in the middle.
const TASSELS = [
  { left: '8%', len: 40, color: '#e8282f', bead: '#ffd34d', dur: 2.4, delay: -0.3 },
  { left: '17%', len: 74, color: '#ff7b1c', bead: '#12a4d9', dur: 2.9, delay: -1.1 },
  { left: '27%', len: 50, color: '#ff2e7e', bead: '#ffd34d', dur: 2.2, delay: -0.7 },
  { left: '37%', len: 86, color: '#19b36b', bead: '#ff2e7e', dur: 3.1, delay: -1.8 },
  { left: '62%', len: 58, color: '#e8282f', bead: '#19b36b', dur: 2.6, delay: -0.5 },
  { left: '72%', len: 90, color: '#ffb627', bead: '#e8282f', dur: 3.3, delay: -2.1 },
  { left: '82%', len: 46, color: '#ff2e7e', bead: '#12a4d9', dur: 2.5, delay: -1.4 },
  { left: '91%', len: 68, color: '#ff7b1c', bead: '#ffd34d', dur: 2.8, delay: -0.9 },
]

function Tassel({ len, color, bead }) {
  const height = len + 46
  return (
    <svg width="28" height={height} viewBox={`-14 0 28 ${height}`} focusable="false">
      <path d={`M0 0V${len}`} stroke="#ffd34d" strokeWidth="1.4" />
      <circle cy={n1(len * 0.4)} r="2.6" fill={bead} />
      <circle cy={n1(len * 0.72)} r="3.2" fill={bead} />
      <path
        d={`M-4 ${len + 20}L-6 ${len + 42}M0 ${len + 20}V${len + 45}M4 ${len + 20}L6 ${len + 42}`}
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <g transform={`translate(0 ${len + 11})`}>
        {POMPOM.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="4.2" fill={color} />
        ))}
        <circle r="9.5" fill={color} />
        <circle cx="-3" cy="-3.5" r="3.6" fill="#fff" opacity="0.3" />
      </g>
    </svg>
  )
}

/** Woollen pompoms hanging from the curtain; they swing as the truck moves. */
export function Tassels() {
  return (
    <div className="cab-tassels" aria-hidden="true">
      {TASSELS.map(({ left, dur, delay, ...tassel }) => (
        <span key={left} className="cab-tassel" style={{ left, '--dur': `${dur}s`, '--delay': `${delay}s` }}>
          <Tassel {...tassel} />
        </span>
      ))}
    </div>
  )
}

// ─── Things on the pillars ────────────────────────────────────────────────

const COIL_LOOPS = 30
const COIL_PITCH = 8
const COIL_PATHS = (() => {
  let back = ''
  let front = ''
  for (let i = 0; i < COIL_LOOPS; i += 1) {
    const y = 14 + i * COIL_PITCH
    back += `M-10 ${y}Q0 ${y - 5} 10 ${y}`
    front += `M10 ${y}Q1 ${y + 12} -10 ${y + COIL_PITCH}`
  }
  return { back, front, end: 14 + COIL_LOOPS * COIL_PITCH }
})()

/** The coiled orange cable hanging down the pillar. */
export function Coil() {
  const { back, front, end } = COIL_PATHS
  return (
    <svg className="coil" viewBox={`-14 0 28 ${end + 40}`} aria-hidden="true" focusable="false">
      <path d="M0 0V14" stroke="#2a1a14" strokeWidth="3" />
      <path d={back} fill="none" stroke="#8f3a0c" strokeWidth="2.6" strokeLinecap="round" />
      <path d={front} fill="none" stroke="#f08a1c" strokeWidth="3" strokeLinecap="round" />
      <path d={front} fill="none" stroke="#ffd08a" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      <path d={`M-10 ${end}Q-13 ${end + 20} -4 ${end + 40}`} fill="none" stroke="#f08a1c" strokeWidth="3" />
    </svg>
  )
}

/** A red fire extinguisher strapped by the door. */
export function Extinguisher() {
  return (
    <svg className="extinguisher" viewBox="0 0 48 140" aria-hidden="true" focusable="false">
      <path d="M31 22q13 4 10 28q-2 18-7 30" fill="none" stroke="#141416" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M12 17h22l5-6h-6l-3 3H12Z" fill="#2a2a30" />
      <rect x="17" y="20" width="14" height="11" fill="#1b1b1f" />
      <rect x="9" y="30" width="30" height="106" rx="13" fill="#c4161c" />
      <rect x="13" y="35" width="6" height="94" rx="3" fill="#fff" opacity="0.22" />
      <rect x="11" y="64" width="26" height="30" rx="2" fill="#fff3d6" />
      <rect x="14" y="68" width="20" height="5" fill="#c4161c" />
      <rect x="14" y="77" width="16" height="2.4" fill="#1a0b2e" opacity="0.55" />
      <rect x="14" y="82" width="11" height="2.4" fill="#1a0b2e" opacity="0.55" />
      <rect x="5" y="50" width="38" height="6" rx="2" fill="#3a3a44" />
      <rect x="5" y="108" width="38" height="6" rx="2" fill="#3a3a44" />
    </svg>
  )
}

const FAN_SPOKES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2
  return `M${n1(Math.cos(angle) * 7)} ${n1(Math.sin(angle) * 7)}L${n1(Math.cos(angle) * 33)} ${n1(Math.sin(angle) * 33)}`
}).join('')

/** The little cab fan in the corner. Its blades always turn. */
export function Fan() {
  return (
    <svg className="fan" viewBox="-40 -40 80 98" aria-hidden="true" focusable="false">
      <path d="M-4 30L-8 50H8L4 30Z" fill="#2c2c34" />
      <rect x="-17" y="48" width="34" height="7" rx="3.5" fill="#1f1f25" />
      <circle r="34" fill="#0c2a2a" opacity="0.35" />
      <g className="fan-blades">
        {[0, 120, 240].map((angle) => (
          <ellipse key={angle} cy="-16" rx="9" ry="16" fill="#19b3a6" transform={`rotate(${angle})`} />
        ))}
      </g>
      <path d={FAN_SPOKES} stroke="#d9dde3" strokeWidth="0.8" opacity="0.75" />
      <circle r="22" fill="none" stroke="#d9dde3" strokeWidth="0.8" opacity="0.6" />
      <circle r="34" fill="none" stroke="#d9dde3" strokeWidth="2.2" />
      <circle r="6.5" fill="#d9dde3" />
      <circle r="2.5" fill="#8a8f98" />
    </svg>
  )
}

// ─── Dashboard ────────────────────────────────────────────────────────────

const GARLAND_W = 132
const GARLAND_FLOWERS = (() => {
  const flowers = []
  for (let x = 3.5; x < GARLAND_W; x += 7) {
    const t = x / GARLAND_W
    flowers.push({ x: n1(x), y: n1(4 + 104 * t * (1 - t)), orange: flowers.length % 3 === 1 })
  }
  return flowers
})()

/** A genda (marigold) garland draped along the dashboard. */
export function Garland() {
  return (
    <svg className="garland" width="100%" height="42" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="cab-garland" width={GARLAND_W} height="42" patternUnits="userSpaceOnUse">
          <path d={`M0 4Q${GARLAND_W / 2} 56 ${GARLAND_W} 4`} fill="none" stroke="#2f6b2a" strokeWidth="1.5" />
          {GARLAND_FLOWERS.map((flower) => (
            <g key={flower.x}>
              <circle cx={flower.x} cy={flower.y} r="5.6" fill={flower.orange ? '#ff7b1c' : '#ffb627'} />
              <circle cx={flower.x} cy={flower.y} r="2" fill={flower.orange ? '#c24a00' : '#e07a00'} />
            </g>
          ))}
          <ellipse cx="0" cy="5" rx="7" ry="3" fill="#2f8a3a" transform="rotate(-25 0 5)" />
          <ellipse cx={GARLAND_W} cy="5" rx="7" ry="3" fill="#2f8a3a" transform={`rotate(25 ${GARLAND_W} 5)`} />
          <circle cx="0" cy="12" r="3.2" fill="#c4161c" />
          <circle cx={GARLAND_W} cy="12" r="3.2" fill="#c4161c" />
        </pattern>
      </defs>
      <rect width="100%" height="42" fill="url(#cab-garland)" />
    </svg>
  )
}

/** A brass diya on the dashboard, its flame flickering. */
export function Diya() {
  return (
    <svg className="diya" viewBox="-30 -46 60 64" aria-hidden="true" focusable="false">
      <g className="diya-flame">
        <path d="M0 -42C7 -30 7 -17 0 -11C-7 -17 -7 -30 0 -42Z" fill="#ffb627" />
        <path d="M0 -31C3.5 -24 3.5 -17 0 -14C-3.5 -17 -3.5 -24 0 -31Z" fill="#fff3d6" />
      </g>
      <path d="M0 -12V-6" stroke="#3a1c08" strokeWidth="2" />
      <path d="M-27 -6Q0 -1 27 -6Q23 14 0 16Q-23 14 -27 -6Z" fill="#c8862a" />
      <path d="M-27 -6Q0 -1 27 -6Q0 3 -27 -6Z" fill="#6b3a10" />
      <path d="M-18 5Q0 10 18 5" fill="none" stroke="#ffe08a" strokeWidth="1.6" opacity="0.7" />
    </svg>
  )
}

// ─── Steering wheel ───────────────────────────────────────────────────────

// Short soft tufts of the fur cover, on both sides of the rim.
const FUR = (() => {
  const rand = seeded(5)
  const paths = ['', '', '']
  for (let i = 0; i < 240; i += 1) {
    const angle = (i / 240) * Math.PI * 2 + rand() * 0.015
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const out = 166 + rand() * 4
    const inside = 139 - rand() * 3
    paths[i % 3] +=
      `M${n1(cos * 160)} ${n1(sin * 160)}L${n1(cos * out)} ${n1(sin * out)}` +
      `M${n1(cos * 144)} ${n1(sin * 144)}L${n1(cos * inside)} ${n1(sin * inside)}`
  }
  return paths
})()

const FUR_COLOURS = ['#3a0c12', '#561520', '#24070b']

/** The big wheel, wrapped in a maroon fur cover with a braided grip. */
export function SteeringWheel() {
  return (
    <svg className="wheel" viewBox="-200 -200 400 400" aria-hidden="true" focusable="false">
      <path
        className="wheel-spoke"
        d="M-142 -8C-92 -18 -52 -30 0 -30C52 -30 92 -18 142 -8L142 24C92 18 52 16 0 16C-52 16 -92 18 -142 24Z"
      />
      <path className="wheel-spoke" d="M-24 30L-32 148H32L24 30Z" />
      <circle r="60" fill="#151012" />
      <circle r="152" fill="none" stroke="#2a0a0e" strokeWidth="34" />
      {FUR.map((d, i) => (
        <path key={FUR_COLOURS[i]} d={d} stroke={FUR_COLOURS[i]} strokeWidth="7" strokeLinecap="round" />
      ))}
      <circle r="152" fill="none" stroke="#7a1a24" strokeWidth="20" strokeDasharray="7 5" />
      <circle r="152" fill="none" stroke="#c0303c" strokeWidth="6" strokeDasharray="3 9" />
      <circle r="152" fill="none" stroke="#ffd34d" strokeWidth="1.5" strokeDasharray="1 11" opacity="0.75" />
    </svg>
  )
}
