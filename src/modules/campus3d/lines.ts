// The power lines and the fiber routes. The shapes and the moving light use the same points.
import type { Vec3 } from '../rack3d/vector'
import { ALL_SITES, CAMPUS, SITE_BUS_Z, hubZ, inSite, sitePlace } from './layout'

export const WIRE_Y = 27
/** Where the lines enter a data center's own substation, from the middle of the site. */
const ENTRY_Z = -388

const split = (from: Vec3, to: Vec3, size: number): Vec3[] => {
  const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / size))
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 1) / count
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]
  })
}
const along = (corners: Vec3[]) => corners.reduce<Vec3[]>((path, point, i) => (i ? [...path, ...split(corners[i - 1], point, 165)] : [point]), [])

/** 230 kV from the campus substation to each data center. The far ones go around the outside. No line crosses another one. */
export const SITE_LINES = ALL_SITES.map((n): Vec3[] => {
  const { x, side } = sitePlace(n)
  const isFar = n > 2
  const y = WIRE_Y
  const start: Vec3 = [side * (isFar ? 150 : 90), 15, SITE_BUS_Z + 5]
  const end = inSite(n, [0, y, ENTRY_Z])
  return isFar
    ? along([start, [side * 170, y, -892], [side * 945, y, -892], [side * 945, y, 22], [x, y, 22], end])
    : along([start, [side * 100, y, -925], [side * 112, y, -868], [side * 470, y, -868], end])
})

// ---- Fiber ----

/** The light runs a little above the ground, where the fibers lie underneath. */
const Y = 1.6
/** The network core of a data center, the road in front of it and the lane behind it. */
const CORE = 52
const FRONT = 239
const BACK = -138

/**
 * From the network core of a data center to a hub. The two ways leave the building on different sides,
 * so one digger cannot cut both.
 */
export function siteToHub(n: number, hub: number): Vec3[] {
  const { side } = sitePlace(n)
  const isFront = hub === 2
  const lane = side * 34
  const [core, road] = isFront ? [CORE, FRONT] : [-CORE, BACK]
  const inward = -side
  const start = isFront
    ? [inSite(n, [0, Y, core]), inSite(n, [0, Y, road])]
    : [inSite(n, [inward * 24, Y, core]), inSite(n, [inward * 24, Y, 0]), inSite(n, [inward * 220, Y, 0]), inSite(n, [inward * 220, Y, road])]
  const z = sitePlace(n).z + road
  const to = hubZ(hub)
  return [...start, [lane, Y, z], [lane, Y, to + (z > to ? 20 : -20)], [side * 20, Y, to + (z > to ? 20 : -20)]]
}
/** The two hubs are joined along the corridor. */
export const hubToHub = (lane: number): Vec3[] => [[lane, Y, hubZ(1) + 44], [lane, Y, hubZ(2) - 44]]
/** Carrier fiber comes in at the main gate in the south or from the west. */
export const carrierToHub = (n: number): Vec3[] =>
  n === 1
    ? [[-CAMPUS.halfX, Y, -36], [-12, Y, -36], [-12, Y, hubZ(1) + 40]]
    : [[12, Y, CAMPUS.south], [12, Y, hubZ(2) + 40]]
