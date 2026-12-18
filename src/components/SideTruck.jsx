import { memo } from 'react'
import { paint } from '../palette.js'

// A painted Indian truck seen from the side, facing left (it drives to the
// left, so the world scrolls to the right). Drawn on a 1000 × 400 canvas;
// the tyres touch the road at y = TRUCK_GROUND, which the highway scene
// lines its road up with.
export const TRUCK_W = 1000
export const TRUCK_H = 400
export const TRUCK_GROUND = 392

const INK = '#20162e'
const WHEELS = [190, 700, 806]
const WHEEL_Y = 348

// The cargo body: five painted bays between chrome posts.
const BODY_LEFT = 344
const BODY_RIGHT = 948
const BAY = (BODY_RIGHT - BODY_LEFT) / 5
const POSTS = Array.from({ length: 6 }, (_, i) => BODY_LEFT + BAY * i)
const BAYS = ['lotus', 'mandala', 'horn', 'roses', 'sun'].map((motif, i) => ({
  motif,
  x: BODY_LEFT + BAY * i,
  trim: [paint.green, paint.peacock, paint.pink, paint.green, paint.peacock][i],
}))

const REFLECTORS = Array.from({ length: 9 }, (_, i) => ({
  x: 380 + i * 68,
  color: ['#ff3b30', '#ffb627', '#2ecc71'][i % 3],
}))
const CROWN_LAMPS = Array.from({ length: 7 }, (_, i) => 140 + i * 28)
const TASSELS = Array.from({ length: 13 }, (_, i) => ({
  x: 358 + i * 23,
  color: [paint.pink, paint.marigold, paint.green, paint.peacock, paint.red][i % 5],
  delay: -(i % 4) * 0.2,
}))

/** A scalloped curtain valance across the top of a window. */
function valance(x1, x2, y, depth = 9) {
  const count = Math.max(2, Math.round((x2 - x1) / 13))
  const step = (x2 - x1) / count
  let d = `M${x1} ${y} H${x2} V${y + depth * 0.5}`
  for (let i = count; i > 0; i -= 1) {
    const right = x1 + step * i
    d += ` Q${right - step / 2} ${y + depth * 1.6} ${right - step} ${y + depth * 0.5}`
  }
  return `${d} Z`
}

function Motif({ motif, cx, cy }) {
  switch (motif) {
    case 'lotus':
      return (
        <g stroke={INK} strokeWidth="1.6">
          <ellipse cx={cx - 22} cy={cy + 30} rx="22" ry="8" fill={paint.green} transform={`rotate(-18 ${cx - 22} ${cy + 30})`} />
          <ellipse cx={cx + 22} cy={cy + 30} rx="22" ry="8" fill={paint.green} transform={`rotate(18 ${cx + 22} ${cy + 30})`} />
          {[-64, -32, 0, 32, 64].map((angle) => (
            <ellipse
              key={angle}
              cx={cx}
              cy={cy - 6}
              rx="9"
              ry="24"
              fill={angle === 0 ? paint.pink : '#ff6fa5'}
              transform={`rotate(${angle} ${cx} ${cy + 20})`}
            />
          ))}
          <circle cx={cx} cy={cy + 20} r="7" fill={paint.marigold} />
        </g>
      )
    case 'mandala':
      return (
        <g stroke={INK} strokeWidth="1.5">
          <circle cx={cx} cy={cy} r="42" fill="none" stroke={paint.red} strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse
              key={i}
              cx={cx}
              cy={cy - 19}
              rx="8"
              ry="16"
              fill={i % 2 ? paint.peacock : paint.pink}
              transform={`rotate(${i * 45} ${cx} ${cy})`}
            />
          ))}
          <circle cx={cx} cy={cy} r="11" fill={paint.marigold} />
          <circle cx={cx} cy={cy} r="4" fill={paint.red} stroke="none" />
        </g>
      )
    case 'horn':
      return (
        <g textAnchor="middle" className="truck-text">
          <text x={cx} y={cy - 22} fontSize="22" fill={paint.red} lang="hi">
            हॉर्न
          </text>
          <text
            x={cx}
            y={cy + 16}
            fontSize="40"
            fill={paint.peacock}
            stroke={INK}
            strokeWidth="1.5"
            paintOrder="stroke"
            letterSpacing="1"
          >
            OK
          </text>
          <text x={cx} y={cy + 44} fontSize="21" fill={paint.red} lang="hi">
            प्लीज़
          </text>
        </g>
      )
    case 'roses':
      return (
        <g stroke={INK} strokeWidth="1.5">
          <ellipse cx={cx - 30} cy={cy + 18} rx="14" ry="6" fill={paint.green} transform={`rotate(-30 ${cx - 30} ${cy + 18})`} />
          <ellipse cx={cx + 32} cy={cy + 6} rx="14" ry="6" fill={paint.green} transform={`rotate(25 ${cx + 32} ${cy + 6})`} />
          <ellipse cx={cx + 4} cy={cy + 38} rx="16" ry="6" fill={paint.green} />
          {[
            [cx - 18, cy - 8, 15],
            [cx + 18, cy - 16, 13],
            [cx + 2, cy + 18, 16],
          ].map(([x, y, r]) => (
            <g key={`${x} ${y}`}>
              <circle cx={x} cy={y} r={r} fill={paint.red} />
              <path
                d={`M${x - r * 0.45} ${y} a${r * 0.45} ${r * 0.45} 0 1 1 ${r * 0.5} ${r * 0.35} a${r * 0.25} ${r * 0.25} 0 1 1 -${r * 0.2} -${r * 0.35}`}
                fill="none"
                stroke="#7d0f22"
                strokeWidth="1.6"
              />
            </g>
          ))}
        </g>
      )
    default:
      // A sunburst
      return (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              d={`M${cx - 5} ${cy - 22} L${cx} ${cy - 44} L${cx + 5} ${cy - 22} Z`}
              fill={i % 2 ? paint.saffron : paint.red}
              transform={`rotate(${i * 22.5} ${cx} ${cy})`}
            />
          ))}
          <circle cx={cx} cy={cy} r="22" fill={paint.marigold} />
          <circle cx={cx} cy={cy} r="12" fill="none" stroke={paint.red} strokeWidth="2.5" />
          <circle cx={cx} cy={cy} r="5" fill={paint.red} stroke="none" />
        </g>
      )
  }
}

function Wheel({ x }) {
  return (
    <g transform={`translate(${x} ${WHEEL_Y})`}>
      <circle r="44" fill="#17161b" stroke={INK} strokeWidth="2" />
      <g className="wheel-spin">
        <circle r="40" fill="none" stroke="#2b2932" strokeWidth="4" strokeDasharray="5 7" />
        <circle r="27" fill="url(#tk-rim)" stroke="#4b5160" strokeWidth="2" />
        {Array.from({ length: 6 }, (_, i) => {
          const angle = (i * Math.PI) / 3
          return (
            <circle
              key={i}
              cx={(17 * Math.cos(angle)).toFixed(2)}
              cy={(17 * Math.sin(angle)).toFixed(2)}
              r="4"
              fill="#3a3f4b"
            />
          )
        })}
        <circle r="10" fill={paint.red} stroke={INK} strokeWidth="1.5" />
        <circle r="3.5" fill="#f1f3f7" />
      </g>
    </g>
  )
}

/** The truck itself. Never changes, so it renders once. */
const TruckArt = memo(function TruckArt() {
  return (
    <svg
      className="truck-art"
      viewBox={`0 0 ${TRUCK_W} ${TRUCK_H}`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="tk-cab" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#39b3ec" />
          <stop offset="1" stopColor="#1467aa" />
        </linearGradient>
        <linearGradient id="tk-yellow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd457" />
          <stop offset="1" stopColor="#f2a516" />
        </linearGradient>
        <linearGradient id="tk-cream" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset="1" stopColor="#ecd8a8" />
        </linearGradient>
        <linearGradient id="tk-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f9fc" />
          <stop offset="0.45" stopColor="#aab2bf" />
          <stop offset="0.55" stopColor="#8e97a6" />
          <stop offset="1" stopColor="#e8ecf2" />
        </linearGradient>
        <linearGradient id="tk-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8e97a6" />
          <stop offset="0.4" stopColor="#f7f9fc" />
          <stop offset="1" stopColor="#7d8493" />
        </linearGradient>
        <linearGradient id="tk-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#40557a" />
          <stop offset="1" stopColor="#111a2d" />
        </linearGradient>
        <linearGradient id="tk-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id="tk-rim" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#c7ccd6" />
          <stop offset="1" stopColor="#7d8493" />
        </radialGradient>
        <pattern id="tk-hazard" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill={paint.marigold} />
          <rect width="7" height="14" fill="#17161b" />
        </pattern>
      </defs>

      {/* Shadow on the road */}
      <ellipse cx="505" cy="394" rx="480" ry="7" fill="#000" opacity="0.38" />

      {/* Under the truck: chassis, tank, tool box, mudflap */}
      <rect x="120" y="296" width="820" height="18" rx="3" fill="#231f2b" />
      <rect x="640" y="300" width="232" height="34" fill="#121016" />
      <rect x="350" y="310" width="120" height="38" rx="18" fill="url(#tk-chrome)" stroke={INK} strokeWidth="1.5" />
      <rect x="380" y="308" width="7" height="42" fill="#5b6170" />
      <rect x="434" y="308" width="7" height="42" fill="#5b6170" />
      <rect x="488" y="306" width="112" height="46" rx="4" fill={paint.red} stroke={INK} strokeWidth="2" />
      <rect x="495" y="313" width="98" height="32" rx="3" fill="none" stroke={paint.marigold} strokeWidth="2.5" />
      <circle cx="544" cy="329" r="9" fill={paint.marigold} stroke={INK} strokeWidth="1.5" />
      <circle cx="544" cy="329" r="3.5" fill={paint.pink} />
      <rect x="900" y="302" width="60" height="10" rx="3" fill="url(#tk-chrome)" stroke={INK} strokeWidth="1.5" />
      <path d="M868 306 H904 V380 Q904 386 898 386 H874 Q868 386 868 380 Z" fill="#17161b" stroke={INK} strokeWidth="1.5" />
      <g fill="#f4efe2">
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <ellipse key={angle} cx="886" cy="334" rx="3" ry="7" transform={`rotate(${angle} 886 341)`} />
        ))}
        <circle cx="886" cy="341" r="3" fill={paint.red} />
      </g>
      {[paint.pink, paint.marigold, paint.green, paint.peacock].map((color, i) => (
        <rect key={color} x={870 + i * 8.5} y="386" width="6" height="7" fill={color} />
      ))}

      {/* Everything on the springs bounces a little on the road */}
      <g className="truck-body">
        {/* ── Cargo body ── */}
        {/* Headboard between the cab and the body */}
        <rect x="330" y="118" width="16" height="182" fill="#2a2233" />

        {/* Crown: top rail and painted arches */}
        <rect x={BODY_LEFT} y="64" width={BODY_RIGHT - BODY_LEFT} height="48" fill="#139a5c" stroke={INK} strokeWidth="2" />
        {BAYS.map(({ x }) =>
          [0, 1, 2, 3].map((j) => {
            const ax = x + 12 + j * 26.5
            return (
              <g key={`${x}-${j}`} stroke={INK} strokeWidth="1.2">
                <path d={`M${ax} 112 V92 Q${ax + 11} 70 ${ax + 22} 92 V112 Z`} fill={paint.marigold} />
                <path d={`M${ax + 5} 112 V96 Q${ax + 11} 84 ${ax + 17} 96 V112 Z`} fill={paint.pink} />
              </g>
            )
          }),
        )}

        {/* Painted panels */}
        <rect x={BODY_LEFT} y="112" width={BODY_RIGHT - BODY_LEFT} height="138" fill="#fbe7b4" stroke={INK} strokeWidth="2" />
        {BAYS.map(({ motif, x, trim }) => (
          <g key={motif}>
            <rect x={x + 10} y="120" width={BAY - 20} height="122" rx="9" fill="url(#tk-yellow)" stroke={INK} strokeWidth="2" />
            <rect x={x + 16} y="126" width={BAY - 32} height="110" rx="6" fill="none" stroke={trim} strokeWidth="3" />
            <rect x={x + 21} y="131" width={BAY - 42} height="100" rx="4" fill="none" stroke="#fff6dc" strokeWidth="1.5" strokeDasharray="3 4" />
            <Motif motif={motif} cx={x + BAY / 2} cy={180} />
          </g>
        ))}

        {/* Lower band: zigzag and reflectors */}
        <rect x={BODY_LEFT} y="250" width={BODY_RIGHT - BODY_LEFT} height="36" fill="#1b4f9c" stroke={INK} strokeWidth="2" />
        <polyline
          points={Array.from({ length: 44 }, (_, i) => `${BODY_LEFT + 4 + i * 14},${i % 2 ? 282 : 254}`).join(' ')}
          fill="none"
          stroke={paint.marigold}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {REFLECTORS.map(({ x, color }) => (
          <circle key={x} cx={x} cy="268" r="6.5" fill={color} stroke={INK} strokeWidth="1.5" />
        ))}

        {/* Sill with dots */}
        <rect x={BODY_LEFT - 4} y="286" width={BODY_RIGHT - BODY_LEFT + 8} height="18" fill="#c41f3a" stroke={INK} strokeWidth="2" />
        {Array.from({ length: 37 }, (_, i) => (
          <circle key={i} cx={BODY_LEFT + 8 + i * 16} cy="295" r="2.2" fill="#fff3d6" />
        ))}

        {/* Chrome posts and top rail */}
        {POSTS.map((x) => (
          <g key={x}>
            <rect x={x - 6} y="60" width="12" height="192" rx="3" fill="url(#tk-post)" stroke={INK} strokeWidth="1.5" />
            {[84, 150, 214].map((y) => (
              <circle key={y} cx={x} cy={y} r="2" fill="#5b6170" />
            ))}
            <circle cx={x} cy="52" r="6" fill="url(#tk-chrome)" stroke={INK} strokeWidth="1.5" />
          </g>
        ))}
        <rect x={BODY_LEFT - 8} y="56" width={BODY_RIGHT - BODY_LEFT + 16} height="9" rx="4" fill="url(#tk-chrome)" stroke={INK} strokeWidth="1.5" />

        {/* Tail lights */}
        <rect x="944" y="234" width="16" height="52" rx="3" fill="#7a0d1b" stroke={INK} strokeWidth="1.5" />
        <circle cx="952" cy="248" r="5" fill="#ff3b30" />
        <circle cx="952" cy="262" r="5" fill="#ff3b30" />
        <circle cx="952" cy="276" r="4" fill={paint.marigold} />

        {/* Shading so the body looks round, not flat */}
        <rect x={BODY_LEFT} y="64" width={BODY_RIGHT - BODY_LEFT} height="240" fill="url(#tk-shade)" />

        {/* ── Cab ── */}
        {/* Crown over the windscreen, with marker lamps */}
        <path d="M100 138 L108 112 Q112 100 126 100 H322 Q334 100 334 112 V138 Z" fill="url(#tk-yellow)" stroke={INK} strokeWidth="2" />
        <rect x="114" y="112" width="214" height="14" fill={paint.pink} stroke={INK} strokeWidth="1.2" />
        {Array.from({ length: 15 }, (_, i) => (
          <circle key={i} cx={122 + i * 14.4} cy="119" r="2.2" fill="#fff3d6" />
        ))}
        {CROWN_LAMPS.map((x) => (
          <path key={x} d={`M${x - 6} 100 A6 6 0 0 1 ${x + 6} 100 Z`} fill={paint.marigold} stroke={INK} strokeWidth="1.2" />
        ))}

        <path
          d="M334 304 V150 Q334 136 320 136 H122 Q104 136 97 152 L72 224 Q68 234 68 246 V292 Q68 304 80 304 Z"
          fill="url(#tk-cab)"
          stroke={INK}
          strokeWidth="2"
        />

        {/* Windows, with curtains */}
        <path d="M112 154 H230 V226 H86 L104 164 Q107 154 112 154 Z" fill="url(#tk-glass)" stroke={INK} strokeWidth="2" />
        <path d="M122 158 H146 L112 222 H95 Z" fill="#fff" opacity="0.12" />
        <circle cx="178" cy="193" r="13" fill="#0b0f1a" opacity="0.85" />
        <path d="M148 226 Q152 207 178 205 Q204 207 208 226 Z" fill="#0b0f1a" opacity="0.85" />
        <path d={valance(107, 230, 154)} fill={paint.pink} stroke={INK} strokeWidth="1" />
        <rect x="244" y="154" width="76" height="52" rx="6" fill="url(#tk-glass)" stroke={INK} strokeWidth="2" />
        <path d={valance(245, 319, 155)} fill={paint.marigold} stroke={INK} strokeWidth="1" />

        {/* Beltline stripe, door and its painted flower */}
        <rect x="70" y="232" width="264" height="14" fill="url(#tk-cream)" stroke={INK} strokeWidth="1.5" />
        <rect x="70" y="238" width="264" height="2.5" fill={paint.red} />
        <path d="M238 150 V300" stroke={INK} strokeWidth="1.5" opacity="0.7" />
        <rect x="222" y="254" width="13" height="4" rx="2" fill="url(#tk-chrome)" stroke={INK} strokeWidth="1" />
        <g stroke={INK} strokeWidth="1.3">
          <ellipse cx="146" cy="276" rx="13" ry="5" fill={paint.green} transform="rotate(-20 146 276)" />
          <ellipse cx="190" cy="276" rx="13" ry="5" fill={paint.green} transform="rotate(20 190 276)" />
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <ellipse
              key={angle}
              cx="168"
              cy="262"
              rx="6"
              ry="11"
              fill={angle % 120 ? paint.marigold : paint.pink}
              transform={`rotate(${angle} 168 272)`}
            />
          ))}
          <circle cx="168" cy="272" r="5" fill={paint.red} />
        </g>
        <rect x="246" y="304" width="76" height="8" rx="2" fill="#2a2733" />

        {/* Front: headlamp, indicator, bumper, mirror */}
        <rect x="72" y="244" width="15" height="8" rx="2" fill={paint.marigold} stroke={INK} strokeWidth="1" />
        <circle cx="84" cy="268" r="12" fill="url(#tk-chrome)" stroke={INK} strokeWidth="2" />
        <circle cx="84" cy="268" r="7.5" fill="#fff6c8" />
        <rect x="48" y="290" width="76" height="20" rx="4" fill="url(#tk-hazard)" stroke={INK} strokeWidth="2" />
        <path d="M104 168 L58 150" stroke="#8e97a6" strokeWidth="4" strokeLinecap="round" />
        <rect x="40" y="128" width="17" height="50" rx="5" fill="#1c2233" stroke={INK} strokeWidth="2" />
        <rect x="43" y="132" width="5" height="40" rx="2" fill="#fff" opacity="0.18" />

        {/* Mudguards over the wheels */}
        <path d="M141 331 A52 52 0 0 1 239 331 Z" fill="#0f0e13" />
        <path d="M141 331 A52 52 0 0 1 239 331" fill="none" stroke="#17161b" strokeWidth="9" />
        <path d="M650 331 A52 52 0 0 1 700 296 H806 A52 52 0 0 1 858 331 Z" fill="#0f0e13" />
        <path d="M650 331 A52 52 0 0 1 700 296 H806 A52 52 0 0 1 858 331" fill="none" stroke="#17161b" strokeWidth="9" />

        {/* Tassels hanging under the body */}
        {TASSELS.map(({ x, color, delay }) => (
          <g key={x} className="tassel" style={{ animationDelay: `${delay}s` }}>
            <path d={`M${x} 304 V316`} stroke={INK} strokeWidth="1.2" />
            <circle cx={x} cy="318" r="3" fill={color} stroke={INK} strokeWidth="1" />
            <path d={`M${x - 4} 320 H${x + 4} L${x + 2.5} 337 H${x - 2.5} Z`} fill={color} stroke={INK} strokeWidth="1" />
          </g>
        ))}
      </g>

      {WHEELS.map((x) => (
        <Wheel key={x} x={x} />
      ))}
    </svg>
  )
})

/** Lamps, reflectors and the headlight beam, which glow after dark. */
const TruckLights = memo(function TruckLights() {
  return (
    <svg
      className="truck-lights"
      viewBox={`0 0 ${TRUCK_W} ${TRUCK_H}`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="tk-beam" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
        {[
          ['tk-glow-warm', '#ffe9a8'],
          ['tk-glow-amber', '#ffb627'],
          ['tk-glow-red', '#ff3b30'],
          ['tk-glow-green', '#2ecc71'],
        ].map(([id, color]) => (
          <radialGradient key={id} id={id}>
            <stop offset="0" stopColor={color} stopOpacity="0.95" />
            <stop offset="0.35" stopColor={color} stopOpacity="0.45" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <g className="truck-body">
        <path className="tk-beam" d="M76 262 L-340 206 L-340 346 Z" fill="url(#tk-beam)" />
        <g className="tk-glows">
          <circle cx="84" cy="268" r="30" fill="url(#tk-glow-warm)" />
          <circle cx="79" cy="248" r="12" fill="url(#tk-glow-amber)" />
          {CROWN_LAMPS.map((x) => (
            <circle key={x} cx={x} cy="98" r="12" fill="url(#tk-glow-amber)" />
          ))}
          {REFLECTORS.map(({ x, color }) => (
            <circle
              key={x}
              cx={x}
              cy="268"
              r="15"
              fill={`url(#tk-glow-${color === '#ff3b30' ? 'red' : color === '#2ecc71' ? 'green' : 'amber'})`}
            />
          ))}
          <circle cx="952" cy="255" r="22" fill="url(#tk-glow-red)" />
        </g>
        <g className="tk-waves" fill="none" stroke="#fff3d6" strokeWidth="5" strokeLinecap="round">
          <path className="tk-wave" d="M44 246 Q32 266 44 286" />
          <path className="tk-wave" d="M28 232 Q10 266 28 300" />
          <path className="tk-wave" d="M12 218 Q-12 266 12 314" />
        </g>
      </g>
    </svg>
  )
})

export default memo(function SideTruck({ honking }) {
  return (
    <div className={honking ? 'truck is-honking' : 'truck'}>
      <TruckArt />
      <TruckLights />
    </div>
  )
})
