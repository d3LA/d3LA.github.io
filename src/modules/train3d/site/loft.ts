// The cooling floor above a hall. Meta describes its order: slats, filters, a mist chamber, a wall of fans, openings
// in the floor for the cold air and separate ways for the warm air. The sizes are our own drawing.
import type { Geometry } from '../../rack3d/geometry'
import { SIDES, both, type Art } from '../../rack3d/parts/helpers'
import { GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, pieces, wallX, wallZ } from '../../center3d/shapes/tools'
import { roomWalls } from './building'
import { AIR, CEILING, COLD_AISLES, COLUMNS, COLUMN_STEP, HALL, LOFT, ROOF, ROWS, WING, columnX, hotAisleZ } from './layout'

const [WEST, EAST] = [WING.x[0], HALL.halfX]
const SOUTH = WING.z[1]
/** Openings in the floor above the cold aisles, and the channels above the hot aisles. */
export const SHAFT = 6
export const DUCT = { half: 10, low: LOFT, high: LOFT + 26 } as const
const WALL_TOP = ROOF - 10
const GAP = 4
/** Two of them bring some warm air back to the slats on cold days. */
export const BACK_X = [-176, 176]

/** The floor with its openings and the outer walls seen from inside. */
export function loftFloor(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  g.part('Cooling floor', () => {
    // The floor lies between the openings, which are as long as the rows.
    const edges = [AIR.fans, ...COLD_AISLES.flatMap((z) => [Math.max(AIR.fans, z - SHAFT), Math.min(SOUTH - 8, z + SHAFT)]), SOUTH]
    flat(g, WEST, EAST, AIR.slats, AIR.fans, LOFT, look.floor)
    for (let i = 0; i < edges.length; i += 2) flat(g, WEST, EAST, edges[i], edges[i + 1], LOFT, look.floor)
    for (const aisle of COLD_AISLES) {
      const [a, b] = [Math.max(AIR.fans, aisle - SHAFT), Math.min(SOUTH - 8, aisle + SHAFT)]
      const ends = [WEST, ...Array.from({ length: COLUMNS }, (_, i) => [columnX(i) - 26, columnX(i) + 26]).flat(), EAST]
      for (let i = 0; i < ends.length; i += 2) flat(g, ends[i], ends[i + 1], a, b, LOFT, look.floor)
      for (let i = 0; i < COLUMNS; i += 1) {
        const [x0, x1] = [columnX(i) - 26, columnX(i) + 26]
        wallZ(g, a, 1, x0, x1, CEILING - 4, LOFT, look.partition)
        wallZ(g, b, -1, x0, x1, CEILING - 4, LOFT, look.partition)
        for (const [x, s] of [[x0, 1], [x1, -1]]) wallX(g, x, s, a, b, CEILING - 4, LOFT, look.partition)
        for (const [c, d] of [[a - 0.8, a], [b, b + 0.8]]) g.box(x0, x1, LOFT, LOFT + 1, c, d, GEAR.yellow, 0)
      }
    }
    // The cut edge of the floor toward the viewer in the west.
    wallX(g, WEST, -1, AIR.slats, SOUTH, CEILING, LOFT, look.cap)
    roomWalls(g, [WEST, EAST, AIR.slats + 6, SOUTH], look, ROOF, LOFT)
  })
}
/** Everything that stands on it. */
export function loft(g: Geometry, art: Art) {
  const wall = (name: string, z: number, deep: number, picture: Art[string], step: number, high = WALL_TOP) =>
    g.part(name, () => {
      g.box(WEST + GAP, EAST - GAP, LOFT, LOFT + 5, z - deep / 2, z + deep / 2, GEAR.gray, 0)
      g.box(WEST + GAP, EAST - GAP, high, high + 2, z - deep / 2, z + deep / 2, GEAR.gray, 0)
      for (const s of SIDES) {
        wallX(g, s < 0 ? WEST + GAP : EAST - GAP, s, z - deep / 2, z + deep / 2, LOFT + 5, high, GEAR.gray)
        pieces(WEST + GAP, EAST - GAP, step, (a, b) => wallZ(g, z + (s * deep) / 2, s, a, b, LOFT + 5, high, GEAR.gray, picture))
      }
    })
  wall('Slats', AIR.slats + 3, 5, art.slats, 52)
  wall('Filters', AIR.filters, 4, art.filter, 26)
  wall('Mist', AIR.mist, 7, art.mist, 52)
  g.part('Mist', () => {
    // A pipe brings the water from above. What does not turn into vapor runs into the trough.
    g.tube([[WEST + GAP, WALL_TOP + 5, AIR.mist], [EAST - GAP, WALL_TOP + 5, AIR.mist]], 1.3, GEAR.supply, 0, 9)
    g.box(WEST + GAP, EAST - GAP, LOFT, LOFT + 4, AIR.mist + 3.6, AIR.mist + 9, GEAR.supply, 0)
  })
  wall('Fan wall', AIR.fans, 8, art.fanWall, 52)
  g.part('Warm air', () => {
    for (let pair = 0; pair < ROWS / 2; pair += 1) {
      const z = hotAisleZ(pair)
      const { half, low, high } = DUCT
      g.box(WEST + 1, columnX(COLUMNS - 1) + 27, low, high, z - half, z + half, GEAR.white, 0.3)
      for (let i = 1; i < COLUMNS; i += 1) g.box(columnX(i) - COLUMN_STEP / 2 - 0.8, columnX(i) - COLUMN_STEP / 2 + 0.8, low, high + 0.8, z - half - 0.8, z + half + 0.8, GEAR.gray, 0)
      wallX(g, WEST + 0.8, -1, z - half, z + half, low + 1, high - 1, GEAR.gray, art.outFan)
    }
  })
  g.part('Way back for warm air', () => {
    for (const x of BACK_X) {
      g.box(x - 8, x + 8, DUCT.high + 1, DUCT.high + 15, AIR.slats + 12, hotAisleZ(ROWS / 2 - 1), GEAR.back, 0.3)
      for (let pair = 0; pair < ROWS / 2; pair += 1) g.box(x - 6, x + 6, DUCT.high - 1, DUCT.high + 1, hotAisleZ(pair) - 7, hotAisleZ(pair) + 7, GEAR.dark, 0)
    }
  })
  g.part('', () => {
    for (let i = 0; i <= 4; i += 1) for (const z of [AIR.fans + 14, SOUTH - 8]) both(() => g.box(-280 + i * 140 - 1.5, -280 + i * 140 + 1.5, LOFT, ROOF, z - 1.5, z + 1.5, GEAR.steel, 0))
  })
}
