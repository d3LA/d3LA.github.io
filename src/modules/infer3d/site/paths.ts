// Where the cameras stand in and around the building, and where power and air run.
import type { Shot } from '../../rack3d/camera'
import type { Vec3 } from '../../rack3d/vector'
import { ALL_RACKS, FRONT as RACK_FRONT, HERO, RACK, RACKS_PER_ROW, ROW_Z, SERVER_BACK, SERVER_Y, inRoom, isTurned, levelOf, numbersTo, rackOf, rackPlace } from '../layout'
import { cordPath, stripOf } from '../racks'
import { BUS_END, BUS_Y, busZ, feedOf, tapX } from './hall'
import { AIR_UNIT, BUILDING, FRONT, GENERATOR_Z, GRID, GROUND, HALL, LINES, POWER, TRANSFORMER_Z, airUnitAt, condenserAt, frontRoom, powerX, switchgearAt, upsAt } from './layout'

const { PI } = Math
const heroRack = rackOf(HERO)

// ---- Cameras ----

/** The whole building without its roof, from above. */
export const BUILDING_SHOT: Shot = { low: [BUILDING.x[0], 0, BUILDING.z[0] - 150], high: [BUILDING.x[1] + 60, 30, BUILDING.z[1] + 60], yaw: 0.24, pitch: 0.92, labelsAbove: true }
export const HALL_SHOT: Shot = { low: [HALL.x[0], 0, HALL.z[0]], high: [HALL.x[1], 30, HALL.z[1]], yaw: 0.34, pitch: 0.8, labelsAbove: true }
/** The power rooms and the yard are seen from the north, where no wall stands in the way. */
export const POWER_SHOT: Shot = { low: [-62, 0, POWER.z[0]], high: [62, 24, POWER.z[1]], yaw: PI + 0.3, pitch: 0.72, labelsAbove: true }
export const YARD_SHOT: Shot = { low: [-60, GROUND, GENERATOR_Z - 48], high: [60, 40, TRANSFORMER_Z + 20], yaw: PI - 0.5, pitch: 0.6, labelsAbove: true }
export const GRID_SHOT: Shot = { low: [-60, GROUND, GENERATOR_Z - 48], high: [GRID.x + 26, 30, TRANSFORMER_Z + 20], yaw: PI + 0.4, pitch: 0.86, labelsAbove: true }
const gear = switchgearAt(0)
export const GEAR_SHOT: Shot = { low: [gear[0] - 5, 0, gear[2] - 54], high: [powerX(0) + 18, 27, gear[2] + 60], yaw: PI - 0.42, pitch: 0.72, labelsAbove: true }
const ups = upsAt(0, 1)
export const UPS_SHOT: Shot = { low: [ups[0] - 6, 0, ups[2] - 23], high: [ups[0] + 5, 22, ups[2] + 5], yaw: PI + 0.72, pitch: 0.7, labelsAbove: true }
export const BUS_SHOT: Shot = { low: [-32, 16, -20], high: [26, 35, 20], yaw: 0.5, pitch: 0.72, labelsAbove: true }
export const AIR_SHOT: Shot = { low: [-62, GROUND, -14], high: [-20, 30, 74], yaw: 0.8, pitch: 0.4, labelsAbove: true }
/** The space under the floor, with the floor as clear as glass. */
export const UNDER_SHOT: Shot = { low: [-56, GROUND, -22], high: [40, 6, 30], yaw: 0.2, pitch: 0.42, labelsAbove: true }
/** Between the two rows, through the clear door at the end. */
export const AISLE_SHOT: Shot = { low: [-12, 0, -8], high: [24, 24, 8], yaw: PI / 2 - 0.12, pitch: 0.2, labelsAbove: true }
/** From above the cold aisle, on the way out of it. */
export const OVER_AISLE_SHOT: Shot = { low: [-26, 0, -14], high: [26, 28, 14], yaw: PI - 0.5, pitch: 1.05 }
/** The back of the front row and the air above it. */
export const WARM_SHOT: Shot = { low: [-30, 0, 6], high: [62, 36, 40], yaw: 0.34, pitch: 0.42, labelsAbove: true }
export const ROOF_SHOT: Shot = { low: [HALL.x[0], 44, HALL.z[0]], high: [HALL.x[1], 74, HALL.z[1]], yaw: 0.5, pitch: 0.62, labelsAbove: true }
export const DOCK_SHOT: Shot = { low: [frontRoom('Staging room').x[0], 0, FRONT[0]], high: [frontRoom('Receiving').x[1], 26, FRONT[1] + 90], yaw: 0.34, pitch: 0.62, labelsAbove: true }
export const PEOPLE_SHOT: Shot = { low: [frontRoom('Entrance').x[0], 0, FRONT[0]], high: [frontRoom('Operations').x[1], 26, FRONT[1]], yaw: 0.26, pitch: 0.62, labelsAbove: true }

// ---- Power ----

const HIGH = 27.8
/** The cable of the power company in the yard, to the transformer of one line. */
export const gridTo = (line: number): Vec3[] => {
  const lane = TRANSFORMER_Z - 24
  return [[GRID.x - 26, GROUND + 3, lane], [powerX(line), GROUND + 3, lane], [powerX(line), GROUND + 3, TRANSFORMER_Z - 10]]
}
/** From the transformer or the generator through the wall to the switchgear. */
const intoGear = (line: number): Vec3[] => {
  const [x, , z] = switchgearAt(line)
  return [[x, HIGH, POWER.z[0] + 4], [x, HIGH, z - 44], [x, 22, z - 44]]
}
export const transformerTo = (line: number): Vec3[] => [[powerX(line), GROUND + 24, TRANSFORMER_Z + 10], [powerX(line), GROUND + 24, POWER.z[0] - 8], [switchgearAt(line)[0], HIGH, POWER.z[0] - 8], ...intoGear(line)]
export const generatorTo = (line: number): Vec3[] => {
  const x = powerX(line) + 17
  return [[powerX(line) + 13, GROUND + 14, GENERATOR_Z + 36], [x, GROUND + 14, GENERATOR_Z + 36], [x, GROUND + 14, POWER.z[0] - 8], [switchgearAt(line)[0], HIGH, POWER.z[0] - 8], ...intoGear(line)]
}
/** From the switchgear to the battery backup of one block. */
export const gearTo = (line: number, block: number): Vec3[] => {
  const [x, , z] = switchgearAt(line)
  const [ux, , uz] = upsAt(line, block)
  return [[x, 22, z + 18], [x, HIGH, z + 18], [x, HIGH, uz], [ux - 2.5, HIGH, uz], [ux - 2.5, 20, uz]]
}
/** From the batteries into the backup of the same block. */
export const batteryTo = (line: number, block: number): Vec3[] => {
  const [x, , z] = upsAt(line, block)
  return [[x - 6, 12, z - 17.4], [x - 6, 12, z]]
}
const lift = (path: Vec3[], up: number): Vec3[] => path.map(([x, y, z]) => [x, y + up, z])
export const feedTo = (line: number, block: number) => lift(feedOf(line, block), 0.9)
/** Along the busway to the box over a rack, and down into the rack. */
export function busTo(line: number, rack = heroRack): Vec3[] {
  const place = rackPlace(rack)
  const s = isTurned(rack) ? -1 : 1
  const [x, z] = [place.x + s * tapX(line), s * (ROW_Z - busZ(line))]
  return [[BUS_END, BUS_Y + 1, z], [x, BUS_Y + 1, z], [x, RACK.height + 1.2, z], [x, RACK.height + 1.2, place.z + s * 2.6], [x, RACK.height - 0.4, place.z + s * 2.6]]
}
/** From the power strips to the six supplies of our server. */
export const cords = (lines: number[]) =>
  numbersTo(6)
    .filter((n) => lines.includes(stripOf(n)))
    .map((n) => cordPath(levelOf(HERO), n).map((at) => inRoom(heroRack, [at[0], at[1], at[2] + 0.08])).reverse())
export const ALL_LINES = LINES.map((_, line) => line)

// ---- Air ----

/** The three units closest to our block. */
export const NEAR_UNITS = [1, 2, 8]
const UNDER = -4.6
const tileX = (i: number) => -21 + i * 6
/** Cold air leaves the units under the floor and rises in the closed aisle. */
export const COLD: Vec3[][][] = [
  NEAR_UNITS.flatMap((n) =>
    [-1, 0, 1].map((k) => {
      const [x, , z] = airUnitAt(n)
      const s = x < 0 ? -1 : 1
      return [[x, 1, z + k * 11], [x, UNDER, z + k * 11], [s * 44, UNDER, z + k * 9], [s * 27, UNDER, k * 2.4]] as Vec3[]
    }),
  ),
  numbersTo(8).map((i) => [[i <= 4 ? -27 : 27, UNDER, 0], [tileX(i - 1), UNDER, i % 2 ? 3 : -3], [tileX(i - 1), 6, i % 2 ? 3 : -3]] as Vec3[]),
]
/** From the aisle into the servers of the front row. */
export const INTO: Vec3[][] = [13, 14, 15, 16].flatMap((rack) => [0, 1].map((level) => {
  const { x } = rackPlace(rack)
  return [[x, 0.4, 2.4], [x, SERVER_Y[level], 3.4], [x, SERVER_Y[level], ROW_Z + RACK_FRONT]] as Vec3[]
}))
/** Warm air leaves at the back of the racks and rises. */
export const WARM_OUT = ALL_RACKS.filter((rack) => !isTurned(rack)).flatMap((rack) =>
  [0, 1].map((level) => [inRoom(rack, [0.4, SERVER_Y[level], SERVER_BACK + 0.2]), inRoom(rack, [0.4, SERVER_Y[level], SERVER_BACK + 6]), inRoom(rack, [0.4, 33, SERVER_BACK + 9])]),
)
/** Over the racks to the top of the units. */
export const WARM_BACK = numbersTo(RACKS_PER_ROW).map((i) => {
  const [x, , z] = airUnitAt(i <= 3 ? 1 : i <= 5 ? 2 : 7)
  const { x: from } = rackPlace(i + RACKS_PER_ROW)
  return [[from + 0.4, 33, ROW_Z + SERVER_BACK + 9], [x, 35, z + (i % 3) * 7 - 7], [x, AIR_UNIT.height + 0.6, z + (i % 3) * 7 - 7]] as Vec3[]
})
/** The heat leaves the units with the refrigerant and goes up to the condensers. */
export const TO_ROOF = numbersTo(12).map((n) => {
  const [x, , z] = airUnitAt(n)
  const [cx, cy, cz] = condenserAt(1, n <= 6 ? n * 2 : 12 + (n - 6) * 2)
  const s = x < 0 ? -1 : 1
  return [[x + s * 3, AIR_UNIT.height, z], [x + s * 3, cy + 1, z], [x + s * 3, cy + 1, cz + 10], [cx, cy + 1, cz + 10], [cx, cy + 8, cz], [cx, cy + 40, cz]] as Vec3[]
})
/** Places for labels. */
export const OVER_UNIT = (n: number): Vec3 => {
  const [x, , z] = airUnitAt(n)
  return [x, AIR_UNIT.height + 4, z]
}
export const generatorAt = (line: number): Vec3 => [powerX(line), GROUND + 44, GENERATOR_Z]
export const transformerAt = (line: number): Vec3 => [powerX(line), GROUND + 28, TRANSFORMER_Z]
export const GRID_AT: Vec3 = [GRID.x, GROUND + 44, GRID.z]
export const GEAR_AT: Vec3 = [gear[0], 26, gear[2]]
export const UPS_AT: Vec3 = [ups[0], 24, ups[2]]
export const BATTERY_AT: Vec3 = [ups[0], 24, ups[2] - 17]
export const overRoom = (name: Parameters<typeof frontRoom>[0]): Vec3 => [frontRoom(name).middle, 26, (FRONT[0] + FRONT[1]) / 2]
