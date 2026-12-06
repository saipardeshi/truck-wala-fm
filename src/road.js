// The road seen from the driver's seat.
//
// World units are metres. The camera is the driver's eyes, 2.4 m up, in the
// left lane (India drives on the left and the driver sits on the right of
// the cab, so the centre line is just to the right). The scene is drawn on a
// 1200 × 600 canvas with the horizon at y = 250.

export const WIDTH = 1200
export const HEIGHT = 600
export const HORIZON = 250
const CX = WIDTH / 2
const EYE = 2.4
// Focal length: the ground 7 m ahead meets the bottom edge.
const FOCAL = ((HEIGHT - HORIZON) * 7) / EYE
export const Z_NEAR = 2.6
export const Z_FAR = 650

export const ROAD = { left: -2.3, centre: 1.3, right: 4.9, oncomingLane: 3.1 }

/**
 * How much the road bends `d` metres into the trip, as a curvature (1/m).
 * It depends on distance, not time, so a stopped truck sees a still road.
 */
export function curveAt(d) {
  return 0.00028 * Math.sin(d / 850) * Math.cos(d / 2300 + 1)
}

/** Screen x of a ground point `x` metres to the side and `z` metres ahead. */
export const screenX = (x, z, curve) => CX + (FOCAL * (x + (curve * z * z) / 2)) / z

/** Screen y of the ground `z` metres ahead. */
export const screenY = (z) => HORIZON + (FOCAL * EYE) / z

/** Screen pixels per metre at `z` metres ahead. */
export const scaleAt = (z) => FOCAL / z

// Depths at which road edges are sampled: dense near the truck, sparse far.
const SAMPLES = Array.from({ length: 26 }, (_, i) => Z_NEAR * (Z_FAR / Z_NEAR) ** (i / 25))

/** SVG path for a strip of ground between `x0` and `x1` along the bending road. */
export function strip(x0, x1, curve, from = Z_NEAR, to = Z_FAR) {
  const zs = SAMPLES.filter((z) => z >= from && z <= to)
  let d = ''
  zs.forEach((z, i) => {
    d += `${i ? 'L' : 'M'}${screenX(x0, z, curve).toFixed(1)} ${screenY(z).toFixed(1)}`
  })
  for (let i = zs.length - 1; i >= 0; i--) {
    d += `L${screenX(x1, zs[i], curve).toFixed(1)} ${screenY(zs[i]).toFixed(1)}`
  }
  return `${d}Z`
}

/** Seeded random numbers (mulberry32), so scenery repeats the same way. */
export function seeded(seed) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Positive remainder, for positions that wrap around. */
export const wrap = (value, period) => ((value % period) + period) % period
