// The fiber routes between the campuses and the cities, and the way through them. The shapes, the
// moving light and the lengths in the text all use the same points.
import type { Vec3 } from '../rack3d/vector'
import { noise, onLand } from './land'
import { EAST, HUT_KM, isOnCampus, KM_PER_UNIT, NORTH, SOUTH, WEST, campusPlace, entryPlace } from './layout'

/** A place where routes meet: a campus such as `campus 2` or an entry point such as `entry 1`. */
export type Node = `campus ${number}` | `entry ${number}`
type Point = [x: number, z: number]
type Stretch = { from: Node; to: Node; via: Point[] }

const campus = (n: number): Node => `campus ${n}`
const entry = (n: number): Node => `entry ${n}`
const STRETCHES: Stretch[] = [
  { from: campus(WEST), to: campus(NORTH), via: [[-600, -20], [-500, -80], [-300, -215]] },
  { from: campus(NORTH), to: entry(4), via: [[60, -215]] },
  { from: entry(4), to: campus(EAST), via: [[380, -190], [500, -135]] },
  { from: campus(EAST), to: entry(2), via: [[600, 90], [520, 180]] },
  { from: entry(2), to: campus(SOUTH), via: [[330, 300]] },
  { from: campus(SOUTH), to: entry(5), via: [[0, 290], [-70, 250]] },
  { from: entry(5), to: entry(7), via: [[-260, 270], [-390, 345]] },
  { from: entry(7), to: campus(WEST), via: [[-590, 270], [-660, 190]] },
  { from: campus(NORTH), to: campus(SOUTH), via: [[-60, -110], [30, 40], [80, 150]] },
  { from: campus(EAST), to: entry(1), via: [[770, -105]] },
  { from: campus(EAST), to: entry(8), via: [[630, -210]] },
  { from: campus(SOUTH), to: entry(3), via: [[190, 400]] },
  { from: campus(WEST), to: entry(6), via: [[-810, 0]] },
]
export const ALL_STRETCHES = STRETCHES.map((_, i) => i + 1)

/** The five long routes between two campuses. */
export const LONG_ROUTES = [
  { ends: [NORTH, EAST], stretches: [2, 3] },
  { ends: [WEST, NORTH], stretches: [1] },
  { ends: [NORTH, SOUTH], stretches: [9] },
  { ends: [EAST, SOUTH], stretches: [4, 5] },
  { ends: [SOUTH, WEST], stretches: [6, 7, 8] },
]
export const routeName = (n: number) => LONG_ROUTES[n - 1].ends.map((end) => campusPlace(end).name).join(' to ')

const spotOf = (node: Node): Point => {
  const [kind, n] = node.split(' ')
  const { x, z } = kind === 'campus' ? campusPlace(Number(n)) : entryPlace(Number(n))
  return [x, z]
}

/** One point of a smooth curve through four others. */
const curve = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

/** Fiber follows roads and railways, so a route winds a little. */
function wind({ from, to, via }: Stretch, seed: number): Vec3[] {
  const stops = [spotOf(from), ...via, spotOf(to)]
  const points: Vec3[] = []
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [a, b, c, d] = [stops[Math.max(0, i - 1)], stops[i], stops[i + 1], stops[Math.min(stops.length - 1, i + 2)]]
    const count = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 12))
    for (let k = i ? 1 : 0; k <= count; k += 1) {
      const t = k / count
      const [x, z] = [curve(a[0], b[0], c[0], d[0], t), curve(a[1], b[1], c[1], d[1], t)]
      const isEnd = (i === 0 && k === 0) || (i === stops.length - 2 && k === count)
      const [dx, dz] = isEnd ? [0, 0] : [noise(x / 46 + seed, z / 46) - 0.5, noise(x / 46, z / 46 + seed) - 0.5]
      points.push([x + dx * 26, 0, z + dz * 26])
    }
  }
  return points
}

/** Every stretch as points on the ground. */
const WAYS = STRETCHES.map((stretch, i) => wind(stretch, 7 * i + 3).map(([x, , z]) => onLand(x, z)))
/** The length of one piece. On a drawn campus it counts as nothing. */
const pieceLength = (a: Vec3, b: Vec3) => (isOnCampus((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) ? 0 : Math.hypot(b[0] - a[0], b[2] - a[2]))
const UNITS = WAYS.map((path) => path.reduce((sum, point, i) => (i ? sum + pieceLength(path[i - 1], point) : 0), 0))

/** The way of the ribbon on the ground, or of the light a little above it. */
export const stretchPath = (n: number, lift = 1) => WAYS[n - 1].map(([x, y, z]): Vec3 => [x, y + lift, z])
export const stretchEnds = (n: number) => [STRETCHES[n - 1].from, STRETCHES[n - 1].to]

/** Kilometers along the ground. The drawn height does not count. */
export const kmOf = (stretches: number[]) => stretches.reduce((sum, n) => sum + UNITS[n - 1], 0) * KM_PER_UNIT
export const ALL_KM = kmOf(ALL_STRETCHES)

/** Points every `HUT_KM` kilometers on one stretch, with the direction of the fiber. */
export function hutsOn(n: number) {
  const path = WAYS[n - 1]
  const count = Math.max(1, Math.round((UNITS[n - 1] * KM_PER_UNIT) / HUT_KM))
  const gap = UNITS[n - 1] / count
  const huts: { x: number; z: number; angle: number }[] = []
  let passed = 0
  for (let i = 1; i < path.length; i += 1) {
    const [[ax, , az], [bx, , bz]] = [path[i - 1], path[i]]
    const size = pieceLength(path[i - 1], path[i])
    while (huts.length < count - 1 && passed + size >= gap * (huts.length + 1)) {
      const t = (gap * (huts.length + 1) - passed) / size
      huts.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, angle: Math.atan2(bx - ax, bz - az) })
    }
    passed += size
  }
  return huts
}
export const hutCount = (stretches: number[]) => stretches.reduce((sum, n) => sum + hutsOn(n).length, 0)
export const ALL_HUTS = hutCount(ALL_STRETCHES)

export type Way = { stretches: number[]; path: Vec3[]; km: number }
/** The shortest way between two places that does not use the stretches in `closed`. */
export function wayBetween(from: Node, to: Node, closed: number[] = [], lift = 2.4): Way {
  const best = new Map<Node, { size: number; steps: number[] }>([[from, { size: 0, steps: [] }]])
  const open = new Set<Node>([from])
  while (open.size) {
    const here = [...open].reduce((a, b) => (best.get(a)!.size <= best.get(b)!.size ? a : b))
    open.delete(here)
    const { size, steps } = best.get(here)!
    STRETCHES.forEach((stretch, i) => {
      if (closed.includes(i + 1) || (stretch.from !== here && stretch.to !== here)) return
      const next = stretch.from === here ? stretch.to : stretch.from
      const total = size + UNITS[i]
      if (total >= (best.get(next)?.size ?? Infinity)) return
      best.set(next, { size: total, steps: [...steps, i + 1] })
      open.add(next)
    })
  }
  const stretches = best.get(to)?.steps ?? []
  let at = from
  const path = stretches.flatMap((n, i) => {
    const isForward = STRETCHES[n - 1].from === at
    at = isForward ? STRETCHES[n - 1].to : STRETCHES[n - 1].from
    const points = stretchPath(n, lift)
    if (!isForward) points.reverse()
    // Two stretches share the point where they meet.
    return i ? points.slice(1) : points
  })
  return { stretches, path, km: kmOf(stretches) }
}

/** The first part of a path, up to this many kilometers. */
export function firstKm(path: Vec3[], km: number): Vec3[] {
  let left = km / KM_PER_UNIT
  const out = [path[0]]
  for (let i = 1; i < path.length && left > 0; i += 1) {
    const [a, b] = [path[i - 1], path[i]]
    const size = pieceLength(a, b)
    const t = Math.min(1, left / (size || 1))
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
    left -= size
  }
  return out
}

export const campusNode = campus
export const entryNode = entry
