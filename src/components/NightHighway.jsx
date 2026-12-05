import { memo } from 'react'
import { paint } from '../palette.js'

// The scene is drawn on a 1200 × 540 canvas with the horizon at y = 380 and
// the road vanishing at x = 600. The hero crops it from the sides on narrow
// screens, so the dhaba and milestone sit inside x ≈ 300–900.

// Seeded random numbers so the sky is the same on every load.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const rand = seeded(7)
const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: Math.round(rand() * 1200),
  y: Math.round(rand() * 330),
  r: +(0.5 + rand() * 1.3).toFixed(2),
  twinkle: i % 3 === 0,
  delay: +(rand() * 4).toFixed(2),
}))

// Telegraph poles receding along the left of the road.
const POLES = [0.12, 0.3, 0.55, 0.85].map((t) => {
  const x = 560 - 520 * t
  const base = 380 + 170 * t
  const top = base - (8 + 290 * t)
  const arm = 3 + 26 * t
  return { x, base, top, arm, width: 1 + 4 * t }
})
const WIRE = POLES.slice(1).reduce(
  (d, pole, i) => {
    const prev = POLES[i]
    const sagX = (prev.x + pole.x) / 2
    const sagY = (prev.top + pole.top) / 2 + 6 + 14 * i
    return `${d} Q${sagX} ${sagY} ${pole.x - pole.arm} ${pole.top + 3}`
  },
  `M${POLES[0].x - POLES[0].arm} ${POLES[0].top + 3}`,
)

// String lights hanging from the dhaba roof to a pole.
const BULB_COLORS = [paint.pink, paint.marigold, paint.parrot, paint.peacock]
const LIGHTS = { from: [742, 365], via: [824, 396], to: [905, 356] }
const BULBS = Array.from({ length: 12 }, (_, i) => {
  const t = (i + 0.5) / 12
  const u = 1 - t
  const { from, via, to } = LIGHTS
  return {
    x: u * u * from[0] + 2 * u * t * via[0] + t * t * to[0],
    y: u * u * from[1] + 2 * u * t * via[1] + t * t * to[1] + 2,
    color: BULB_COLORS[i % BULB_COLORS.length],
    delay: (i % 3) * 0.5,
  }
})

// Memoised: the scene only needs to re-render when `moving` changes.
export default memo(NightHighway)

function NightHighway({ moving = false }) {
  return (
    <svg
      className="scene"
      data-moving={moving}
      viewBox="0 0 1200 540"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="nh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#07061a" />
          <stop offset="0.6" stopColor="#170d36" />
          <stop offset="1" stopColor="#43194a" />
        </linearGradient>
        <radialGradient id="nh-horizon">
          <stop offset="0" stopColor={paint.saffron} stopOpacity="0.5" />
          <stop offset="1" stopColor={paint.saffron} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="nh-moon-glow">
          <stop offset="0" stopColor={paint.cream} stopOpacity="0.35" />
          <stop offset="1" stopColor={paint.cream} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="nh-warm">
          <stop offset="0" stopColor="#ffcf6b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffcf6b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="nh-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c2338" />
          <stop offset="1" stopColor="#15101d" />
        </linearGradient>
        <filter id="nh-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <mask id="nh-moon-cut">
          <rect x="960" y="60" width="100" height="100" fill="#fff" />
          <circle cx="1023" cy="100" r="27" fill="#000" />
        </mask>
        {/* Lane dashes get longer toward the viewer to fake perspective. */}
        <mask id="nh-lane-mask">
          <line className="lane lane-far" x1="600" y1="380" x2="600" y2="420" stroke="#fff" strokeWidth="40" strokeDasharray="3 4" />
          <line className="lane lane-mid" x1="600" y1="420" x2="600" y2="470" stroke="#fff" strokeWidth="40" strokeDasharray="8 9" />
          <line className="lane lane-near" x1="600" y1="470" x2="600" y2="545" stroke="#fff" strokeWidth="40" strokeDasharray="18 20" />
        </mask>
      </defs>

      {/* Sky, stars and moon */}
      <rect width="1200" height="384" fill="url(#nh-sky)" />
      <ellipse cx="600" cy="384" rx="460" ry="54" fill="url(#nh-horizon)" />
      <g fill={paint.cream}>
        {STARS.map((star, i) => (
          <circle
            key={i}
            className={star.twinkle ? 'star twinkle' : 'star'}
            cx={star.x}
            cy={star.y}
            r={star.r}
            style={star.twinkle ? { animationDelay: `${star.delay}s` } : undefined}
          />
        ))}
      </g>
      <circle cx="1010" cy="110" r="95" fill="url(#nh-moon-glow)" />
      <circle cx="1010" cy="110" r="30" fill={paint.cream} mask="url(#nh-moon-cut)" />

      {/* Hills and ground */}
      <path
        d="M0 380 V352 C80 330 160 326 250 344 S420 318 520 342 S690 352 760 336 S940 314 1040 340 S1160 332 1200 344 V380 Z"
        fill="#24133b"
      />
      <rect y="378" width="1200" height="162" fill="#110b1a" />
      <path
        d="M0 386 V366 C70 354 150 352 230 364 S380 360 470 378 L730 378 C800 362 900 358 990 368 S1130 356 1200 364 V386 Z"
        fill="#180d2a"
      />

      {/* Keekar trees on the horizon */}
      <g fill="#120a20">
        <path d="M228 372 l2 -24 h3 l2 24 Z" />
        <ellipse cx="231" cy="346" rx="26" ry="7" />
        <ellipse cx="222" cy="340" rx="14" ry="5" />
        <path d="M456 380 l1.5 -16 h2 l1.5 16 Z" />
        <ellipse cx="458" cy="363" rx="17" ry="5" />
        <path d="M1118 372 l2 -26 h3 l2 26 Z" />
        <ellipse cx="1121" cy="344" rx="30" ry="8" />
        <ellipse cx="1132" cy="337" rx="15" ry="5" />
      </g>

      {/* Telegraph poles and wire */}
      <g stroke="#2a1d3c" strokeLinecap="round">
        {POLES.map((pole) => (
          <g key={pole.x} strokeWidth={pole.width}>
            <line x1={pole.x} y1={pole.base} x2={pole.x} y2={pole.top} />
            <line
              x1={pole.x - pole.arm}
              y1={pole.top + 3}
              x2={pole.x + pole.arm}
              y2={pole.top + 3}
            />
          </g>
        ))}
        <path d={WIRE} fill="none" strokeWidth="1" />
      </g>

      {/* The road */}
      <polygon points="592,380 608,380 1060,540 140,540" fill="url(#nh-road)" />
      <polygon points="591,380 593.5,380 158,540 140,540" fill={paint.marigold} opacity="0.85" />
      <polygon points="606.5,380 609,380 1060,540 1042,540" fill={paint.marigold} opacity="0.85" />
      <polygon
        points="599.4,380 600.6,380 606,540 594,540"
        fill={paint.cream}
        mask="url(#nh-lane-mask)"
      />

      {/* Headlights far down the road */}
      <g className="far-lights" fill={paint.cream} filter="url(#nh-glow)">
        <circle cx="597.5" cy="379" r="1.3" />
        <circle cx="602.5" cy="379" r="1.3" />
      </g>

      {/* Milestone */}
      <g>
        <ellipse cx="356" cy="453" rx="24" ry="3" fill="#000" opacity="0.5" />
        <path d="M338 452 V424 A18 18 0 0 1 374 424 V452 Z" fill="#efe6d2" stroke={paint.ink} strokeWidth="1.5" />
        <path d="M338 425 A18 18 0 0 1 374 425 Z" fill={paint.marigold} stroke={paint.ink} strokeWidth="1.5" />
        <text x="356" y="438" textAnchor="middle" className="scene-text" fontSize="9" fill={paint.ink}>
          सफ़र
        </text>
        <text x="356" y="448" textAnchor="middle" className="scene-text" fontSize="8" fill={paint.ink}>
          ∞ km
        </text>
      </g>

      {/* Dhaba */}
      <g>
        <ellipse cx="820" cy="430" rx="95" ry="12" fill="url(#nh-warm)" />
        <rect x="752" y="370" width="136" height="54" fill="#3b1f2e" />
        <rect x="742" y="363" width="156" height="8" fill="#24122c" />
        <rect x="874" y="350" width="6" height="14" fill="#24122c" />
        <g className="smoke" fill="#b9a7c9">
          <circle cx="877" cy="344" r="3" />
          <circle cx="877" cy="344" r="3" />
        </g>
        <rect x="790" y="386" width="38" height="38" fill="#ffcf6b" filter="url(#nh-glow)" />
        <rect x="842" y="386" width="32" height="18" fill={paint.marigold} filter="url(#nh-glow)" />
        <g stroke="#3b1f2e" strokeWidth="2">
          <line x1="852.5" y1="386" x2="852.5" y2="404" />
          <line x1="863.5" y1="386" x2="863.5" y2="404" />
        </g>
        {/* Charpai out front */}
        <g stroke="#7a4f2a" strokeWidth="1.5">
          <line x1="841" y1="431" x2="841" y2="438" />
          <line x1="885" y1="431" x2="885" y2="438" />
        </g>
        <rect x="838" y="426" width="50" height="6" rx="1.5" fill="#c98b4a" stroke="#7a4f2a" />
        {/* Signboard */}
        <g stroke="#24122c" strokeWidth="3">
          <line x1="772" y1="352" x2="772" y2="363" />
          <line x1="868" y1="352" x2="868" y2="363" />
        </g>
        <rect x="760" y="322" width="120" height="32" rx="6" fill={paint.red} stroke={paint.marigold} strokeWidth="3" />
        <text
          x="820"
          y="346"
          textAnchor="middle"
          className="scene-text"
          fontSize="22"
          fill={paint.cream}
          filter="url(#nh-glow)"
        >
          ढाबा
        </text>
        {/* String lights */}
        <line x1="905" y1="352" x2="905" y2="430" stroke="#2a1d3c" strokeWidth="3" />
        <path
          d={`M${LIGHTS.from} Q${LIGHTS.via} ${LIGHTS.to}`}
          fill="none"
          stroke="#2a1d3c"
          strokeWidth="1.2"
        />
        <g filter="url(#nh-glow)">
          {BULBS.map((bulb, i) => (
            <circle
              key={i}
              className="bulb"
              cx={bulb.x.toFixed(1)}
              cy={bulb.y.toFixed(1)}
              r="2.6"
              fill={bulb.color}
              style={{ animationDelay: `${bulb.delay}s` }}
            />
          ))}
        </g>
      </g>

      {/* Painted truck parked by the dhaba */}
      <g stroke={paint.ink} strokeWidth="1.5" strokeLinejoin="round">
        <ellipse cx="1008" cy="438" rx="92" ry="5" fill="#000" opacity="0.5" stroke="none" />
        <rect x="930" y="424" width="162" height="6" fill="#0d0a18" />
        <rect x="980" y="374" width="112" height="52" fill={paint.marigold} />
        <rect x="987" y="381" width="98" height="38" fill={paint.green} />
        <rect x="987" y="394" width="98" height="5" fill={paint.pink} />
        <polyline
          points="980,374 987,381 994,374 1001,381 1008,374 1015,381 1022,374 1029,381 1036,374 1043,381 1050,374 1057,381 1064,374 1071,381 1078,374 1085,381 1092,374"
          fill="none"
          stroke={paint.pink}
          strokeWidth="2"
        />
        {[1002, 1036, 1070].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="410" r="5" fill={paint.cream} />
            <circle cx={cx} cy="410" r="2" fill={paint.pink} stroke="none" />
          </g>
        ))}
        <path
          d="M925 426 V404 Q925 396 932 394 L940 392 L946 372 Q948 368 954 368 L976 368 V426 Z"
          fill={paint.peacock}
        />
        <path d="M944 368 Q960 348 978 368 Z" fill={paint.pink} stroke={paint.marigold} strokeWidth="2" />
        <path d="M950 374 L971 374 L971 390 L943 390 Z" fill="#0d0a18" />
        <rect x="921" y="418" width="12" height="6" fill="#c9c9d4" />
        <circle cx="928" cy="408" r="3.5" fill={paint.cream} filter="url(#nh-glow)" />
        <rect x="1084" y="424" width="8" height="13" fill={paint.red} />
        {[950, 1040, 1066].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="430" r="10" fill="#0d0a18" stroke="#3a3346" strokeWidth="3" />
            <circle cx={cx} cy="430" r="3" fill="#c9c9d4" stroke="none" />
          </g>
        ))}
      </g>
    </svg>
  )
}
