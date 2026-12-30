// The way between the person and the data center. This file counts in meters, and `onSite` turns them into the
// units of the drawing. The houses have a normal size. The country is invented and much too small.
import type { Vec3 } from '../../rack3d/vector'
import { noise } from '../../region3d/land'
import { BUILDING, METER, PLOT } from '../site/layout'

export const LAND = { x: [-1016, 176], z: [-330, 236] } as const

// ---- The city ----

export const STREET = 58
export const BLOCK = 21
export const COLUMNS = [-970, -912, -854, -796, -738]
export const ROWS = [-120, -62, -4, 54, 112]
export const CITY = { x: [-1003, -705], z: [-153, 145] } as const
/** The person sits on the roof of this house. */
export const HOME = { x: -854, z: 112, half: 20, height: 26 }
/** The antennas stand on the roof of this one. */
export const TOWER = { x: -738, z: 54, half: 15, roof: 44, top: 66 }

// ---- Buildings on the way ----

export type Site = { x: number; z: number; halfX: number; halfZ: number; height: number }
const site = (x: number, z: number, halfX: number, halfZ: number): Site => ({ x, z, halfX, halfZ, height: 9 })
export const SITES = {
  carrier: site(-630, 8, 27, 17),
  exchange: site(-556, 118, 33, 20),
  edge: site(-470, 6, 25, 20),
}
export type SiteName = keyof typeof SITES
export const SITE_NAMES = Object.keys(SITES) as SiteName[]
/** The ground of the data center. Our block of servers keeps its place at the origin. */
export const CENTER = { x: PLOT.x.map((value) => value / METER), z: PLOT.z.map((value) => value / METER) }

// ---- Routes over the land ----

export type Point = [x: number, z: number]
/** The long way of the question, and another one that the answer takes. */
const WALLS = BUILDING.x.map((value) => value / METER)
export const EAST: Point[] = [[-445, 6], [-408, 46], [-330, 100], [-235, 104], [-150, 70], [-90, 52], [-40, 30], [-14, 26], [WALLS[0], 16]]
export const WEST: Point[] = [[WALLS[1], 16], [57, 22], [78, 4], [74, -64], [28, -112], [-60, -170], [-205, -226], [-318, -214], [-408, -150], [-462, -62], [-470, -14]]
/** The roads end at the ground of the data center. The fibers go on under it to the walls. */
export const EAST_ROAD = EAST.slice(0, -1)
export const WEST_ROAD = WEST.slice(1)
export const TO_CARRIER: Point[] = [[-709, 54], [-690, 40], [-657, 12]]
export const TO_EXCHANGE: Point[] = [[-630, 25], [-630, 76], [-589, 112]]
export const TO_EDGE: Point[] = [[-523, 112], [-492, 78], [-478, 26]]
/** From the front door straight to the phone company. */
export const SHORTCUT: Point[] = [[-495, -4], [-548, -34], [-600, 0]]

const smooth = (value: number, low: number, high: number) => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}
function besides(x: number, z: number, route: Point[]) {
  let best = Infinity
  for (let i = 1; i < route.length; i += 1) {
    const [[ax, az], [bx, bz]] = [route[i - 1], route[i]]
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)))
  }
  return best
}
/** How far a point is from a rectangle. */
const outOf = (x: number, z: number, xs: readonly number[], zs: readonly number[]) =>
  Math.hypot(Math.max(xs[0] - x, 0, x - xs[1]), Math.max(zs[0] - z, 0, z - zs[1]))

export const LAKE = { x: -392, z: -48, halfX: 40, halfZ: 30, level: -1.6 }
export const inLake = (x: number, z: number) =>
  1 - Math.hypot((x - LAKE.x) / LAKE.halfX, (z - LAKE.z) / LAKE.halfZ) / (0.8 + 0.4 * noise(x / 18, z / 18))

const ROADS = [EAST, WEST, TO_CARRIER, TO_EXCHANGE, TO_EDGE, SHORTCUT]
/** How much a point belongs to the mountains, from 0 to 1. */
export const mountainAt = (x: number, z: number) =>
  Math.max(Math.exp(-(((x + 252) / 92) ** 2 + ((z + 78) / 112) ** 2)), 0.62 * Math.exp(-(((x + 270) / 70) ** 2 + ((z - 206) / 46) ** 2)), 0.7 * Math.exp(-(((x + 300) / 90) ** 2 + ((z + 316) / 48) ** 2)))

function ridges(x: number, z: number) {
  let [sum, size, part] = [0, 74, 0.55]
  for (let i = 0; i < 4; i += 1) {
    sum += part * (1 - Math.abs(2 * noise(x / size + 7 * i, z / size + 3 * i) - 1)) ** 2
    size *= 0.48
    part *= 0.5
  }
  return sum
}

/** The height of the land. Streets, buildings and roads stand on flat ground. */
export function heightAt(x: number, z: number) {
  const flats = [
    smooth(outOf(x, z, CITY.x, CITY.z), 2, 60),
    smooth(outOf(x, z, [CENTER.x[0] - 12, CENTER.x[1] + 12], [CENTER.z[0] - 12, CENTER.z[1] + 12]), 2, 60),
    ...SITE_NAMES.map((name) => smooth(Math.hypot(x - SITES[name].x, z - SITES[name].z), 44, 90)),
  ]
  const free = Math.min(...flats) * (0.14 + 0.86 * smooth(Math.min(...ROADS.map((road) => besides(x, z, road))), 7, 58))
  const hills = 2 + 13 * (noise(x / 80 + 4, z / 80) * 0.7 + noise(x / 31, z / 31 + 8) * 0.3)
  const rise = mountainAt(x, z)
  // Far from the mountains their ridges would add less than a centimeter.
  const y = free * (hills + (rise > 1e-4 ? 122 * rise * (0.2 + ridges(x, z)) : 0))
  const wet = inLake(x, z)
  return wet > -0.35 ? y + (-5 - y) * smooth(wet, -0.35, 0.15) : y
}
export const onLand = ([x, z]: Point, lift = 0): Vec3 => [x, Math.max(0, heightAt(x, z)) + lift, z]

/** A route that follows the ground, with a point every few meters. */
export function along(route: Point[], lift: number, step = 9): Vec3[] {
  const out: Vec3[] = [onLand(route[0], lift)]
  for (let i = 1; i < route.length; i += 1) {
    const [[ax, az], [bx, bz]] = [route[i - 1], route[i]]
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step))
    for (let k = 1; k <= count; k += 1) out.push(onLand([ax + ((bx - ax) * k) / count, az + ((bz - az) * k) / count], lift))
  }
  return out
}
/** Places at even distances on a route, and the direction of the route there. */
export function spots(route: Point[], count: number) {
  const pieces = route.slice(1).map(([bx, bz], i) => ({ from: route[i], dx: bx - route[i][0], dz: bz - route[i][1] }))
  const total = pieces.reduce((sum, { dx, dz }) => sum + Math.hypot(dx, dz), 0)
  return Array.from({ length: count }, (_, n) => {
    let left = (total * (n + 0.7)) / (count + 0.4)
    for (const { from, dx, dz } of pieces) {
      const long = Math.hypot(dx, dz)
      if (left <= long) return { x: from[0] + (dx * left) / long, z: from[1] + (dz * left) / long, dx: dx / long, dz: dz / long }
      left -= long
    }
    return { x: route[0][0], z: route[0][1], dx: 1, dz: 0 }
  })
}
export const HUTS = 4
/** The hut that the page shows, and the side it is seen from. No trees grow in between. */
const [seen] = spots(EAST, HUTS).slice(1)
export const HUT = onLand([seen.x - seen.dz * 17, seen.z + seen.dx * 17], 0.6)
export const HUT_YAW = -0.92
export const hidesHut = (x: number, z: number) => {
  const [dx, dz] = [x - HUT[0], z - HUT[2]]
  const [sin, cos] = [Math.sin(HUT_YAW), Math.cos(HUT_YAW)]
  const near = dx * sin + dz * cos
  return near > -8 && near < 150 && Math.abs(dx * cos - dz * sin) < 26
}
