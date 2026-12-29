// The shape of the invented country: the coast, the mountains and the lakes.
import type { Vec3 } from '../rack3d/vector'
import { ALL_CAMPUSES, ALL_CITIES, CAMPUS_REACH, campusPlace, cityPlace } from './layout'

const smooth = (value: number, low: number, high: number) => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

/** The same number between 0 and 1 for the same corner every time. */
function corner(x: number, z: number) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
/** Soft random hills between 0 and 1. */
export function noise(x: number, z: number) {
  const [x0, z0] = [Math.floor(x), Math.floor(z)]
  const [u, v] = [smooth(x - x0, 0, 1), smooth(z - z0, 0, 1)]
  const top = corner(x0, z0) * (1 - u) + corner(x0 + 1, z0) * u
  const bottom = corner(x0, z0 + 1) * (1 - u) + corner(x0 + 1, z0 + 1) * u
  return top * (1 - v) + bottom * v
}
const rough = (x: number, z: number, size: number) =>
  noise(x / size, z / size) * 0.54 + noise((x / size) * 2.1 + 9, (z / size) * 2.1) * 0.3 + noise((x / size) * 4.3, (z / size) * 4.3 + 5) * 0.16

/** How far the coast is from the middle in this direction. */
export function coastAt(angle: number) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const oval = (Math.abs(cos / 1000) ** 2.7 + Math.abs(sin / 570) ** 2.7) ** (-1 / 2.7)
  const waves =
    0.035 * Math.sin(3 * angle + 0.6) + 0.03 * Math.sin(5 * angle + 2.1) + 0.022 * Math.sin(9 * angle + 0.4) +
    0.014 * Math.sin(17 * angle + 1.3) + 0.009 * Math.sin(31 * angle)
  return oval * (1 + waves)
}
/** How far a point is from the sea. Less than 0 means it lies in the water. */
const inland = (x: number, z: number) => coastAt(Math.atan2(z, x)) - Math.hypot(x, z)

const LAKES = [
  { x: 95, z: -400, halfX: 92, halfZ: 34, turn: 0.35 },
  { x: 330, z: -372, halfX: 74, halfZ: 26, turn: -0.4 },
]
/** 1 in the middle of a lake and 0 on its shore. */
const inLake = (x: number, z: number) =>
  Math.max(
    ...LAKES.map((lake) => {
      const [dx, dz] = [x - lake.x, z - lake.z]
      const [cos, sin] = [Math.cos(lake.turn), Math.sin(lake.turn)]
      const wobble = 0.75 + 0.5 * noise(x / 24, z / 24)
      return 1 - Math.hypot((dx * cos + dz * sin) / lake.halfX, (dz * cos - dx * sin) / lake.halfZ) / wobble
    }),
  )

/** How far a point is from the line between two others. */
function besides(x: number, z: number, [ax, az]: number[], [bx, bz]: number[]) {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
  return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))
}

/** Low places in the mountains, where the fiber gets through. */
const PASSES = [{ x: -505, z: -72 }, { x: -372, z: 318 }]
/** How much a point belongs to the mountains, from 0 to 1. */
export function mountainAt(x: number, z: number) {
  const north = Math.exp(-((besides(x, z, [-585, -400], [-450, 20]) / 118) ** 2))
  const south = 0.72 * Math.exp(-((besides(x, z, [-450, 20], [-360, 300]) / 82) ** 2))
  const open = PASSES.reduce((sum, pass) => sum * (1 - 0.72 * Math.exp(-((Math.hypot(x - pass.x, z - pass.z) / 62) ** 2))), 1)
  return Math.max(north, south) * open
}
/** Sharp ridges with valleys between them, from 0 to 1. */
function ridgesAt(x: number, z: number) {
  let [sum, size, part] = [0, 128, 0.55]
  for (let i = 0; i < 4; i += 1) {
    sum += part * (1 - Math.abs(2 * noise(x / size + 7 * i, z / size + 3 * i) - 1)) ** 2
    size *= 0.48
    part *= 0.5
  }
  return sum
}

const PLACES = [
  ...ALL_CAMPUSES.map((n) => ({ ...campusPlace(n), flat: CAMPUS_REACH, end: CAMPUS_REACH + 60 })),
  ...ALL_CITIES.map((n) => ({ ...cityPlace(n), flat: 62 * cityPlace(n).size, end: 62 * cityPlace(n).size + 40 })),
]
/** The height of the flat land under campuses and cities. */
export const FLOOR = 4

/** The height of the land. The mountains are drawn about 30 times higher than they are. */
export function heightAt(x: number, z: number) {
  const shore = inland(x, z)
  if (shore < -30) return -9
  const hills = 1.4 + 9 * rough(x, z, 150) * smooth(shore, 10, 160)
  const mountains = mountainAt(x, z)
  const high = mountains > 0.02 ? 74 * mountains * (0.12 + ridgesAt(x, z)) * smooth(shore, 10, 130) : 0
  let y = hills + high
  for (const { x: px, z: pz, flat, end } of PLACES) {
    const away = Math.hypot(x - px, z - pz)
    if (away < end) y += (FLOOR - y) * (1 - smooth(away, flat, end))
  }
  const wet = inLake(x, z)
  if (wet > -0.3) y += (-4 - y) * smooth(wet, -0.3, 0.12)
  return -7 + (y + 7) * smooth(shore, -22, 16)
}

/** A point on the ground, or a little above it. */
export const onLand = (x: number, z: number, lift = 0): Vec3 => [x, Math.max(0, heightAt(x, z)) + lift, z]
