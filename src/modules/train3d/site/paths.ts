// Where the cameras stand in and around the buildings, and where data, power and air run.
import { around, type Shot } from '../../rack3d/camera'
import type { Vec3 } from '../../rack3d/vector'
import { ALL_COPIES, HERO, RACK, copyPlace, numbersTo, rackX, seatOf } from '../layout'
import { BOARD_Z, MAIN_Y, PANEL_TOP, SMALL_Z, TRAY_Y, feedOf, smallX } from './gear'
import { AIR, BOARDS, BUILDINGS, CAMPUS, COLD_AISLES, COLUMNS, DATA_BUILDING, FIBER_IN, GENERATOR_Z, GROUND, HALL, LOFT, MIDDLE, NETWORK_ROOM, OFFICES, PANEL_X, POWER_ROOMS, ROOF, ROWS, SMALL_BOARDS, SUBSTATION, TRANSFORMER_Z, WING, boardOf, boardX, columnX, hotAisleZ, rowZ } from './layout'
import { DUCT } from './loft'
import { BUS, GRID_X, LINE_X } from './campus'

const { PI } = Math
const TOP = RACK.height
export const back = (path: Vec3[]) => [...path].reverse()
const hero = copyPlace(HERO)
const heroSeat = seatOf(HERO)
/** The building with the text and the saved states stands this far east of ours. */
export const STORE_X = BUILDINGS[DATA_BUILDING - 1].x
const NORTH = 2 * MIDDLE.z

// ---- Cameras ----

const OURS = { low: [WING.x[0], 0, NORTH - WING.z[1]] as Vec3, high: [WING.x[1], 50, OFFICES.z[1]] as Vec3 }
/** Our building without its roof. */
export const JOB_SHOT: Shot = { ...OURS, yaw: 0.36, pitch: 0.84, labelsAbove: true }
/** Ours and the building beside it, both open. */
export const BOTH_SHOT: Shot = { low: OURS.low, high: [WING.x[1] + STORE_X, 50, OFFICES.z[1]], yaw: 0.2, pitch: 0.8, labelsAbove: true }
export const STORE_SHOT: Shot = { low: [WING.x[0] + STORE_X, 0, -716], high: [WING.x[1] + STORE_X, 50, OFFICES.z[1]], yaw: 0.3, pitch: 0.78, labelsAbove: true }
export const CAMPUS_SHOT: Shot = { low: [CAMPUS.x[0] + 200, 0, CAMPUS.z[0] + 700], high: [CAMPUS.x[1] - 100, 100, CAMPUS.z[1] - 200], yaw: 0.34, pitch: 0.6, labelsAbove: true }
/** The storage building with the road and the fiber to the rest of the world. */
export const FIBER_SHOT: Shot = { low: [WING.x[0] + STORE_X - 160, 0, -1250], high: [FIBER_IN[0] + 40, 100, FIBER_IN[2] + 40], yaw: 0.3, pitch: 0.62, labelsAbove: true }
export const ROOF_SHOT: Shot = { low: OURS.low, high: [WING.x[1], ROOF, OFFICES.z[1]], yaw: 0.42, pitch: 0.5, labelsAbove: true }
export const HALL_SHOT: Shot = { low: [-HALL.halfX, 0, -HALL.halfZ], high: [HALL.halfX, 40, HALL.halfZ], yaw: 0.34, pitch: 0.72, labelsAbove: true }
export const NETWORK_SHOT: Shot = { low: [NETWORK_ROOM.x[0] - 20, 0, NETWORK_ROOM.z[0]], high: [NETWORK_ROOM.x[1] + 20, 40, NETWORK_ROOM.z[1]], yaw: 0.5, pitch: 0.66, labelsAbove: true }
/** Power is seen from the north, where no wall and no rack stands in the way. */
export const POWER_SHOT: Shot = { low: [-250, GROUND, GENERATOR_Z - 50], high: [250, 44, POWER_ROOMS.z[1] + 10], yaw: PI + 0.36, pitch: 0.7, labelsAbove: true }
export const BOARD_SHOT: Shot = { low: [boardX(3) - 52, 0, BOARD_Z - 12], high: [boardX(3) + 52, 40, SMALL_Z + 20], yaw: PI + 0.4, pitch: 0.52, labelsAbove: true }
export const YARD_SHOT: Shot = { low: [-240, GROUND, GENERATOR_Z - 50], high: [240, 46, BOARD_Z + 8], yaw: PI - 0.5, pitch: 0.5, labelsAbove: true }
export const GRID_SHOT: Shot = { low: [SUBSTATION.x - 900, 0, SUBSTATION.z - 420], high: [SUBSTATION.x + 700, 160, -300], yaw: 0.5, pitch: 0.62, labelsAbove: true }
/** The end of our row with its panel. */
export const PANEL_SHOT: Shot = { low: [hero.x - 25, 0, hero.z - 6], high: [hero.x + PANEL_X + 6, 44, hero.z + 8], yaw: 0.42, pitch: 0.36, labelsAbove: true }
/** The cooling floor from above, and the building cut open from the side. */
export const LOFT_SHOT: Shot = { low: [WING.x[0], LOFT, AIR.slats - 40], high: [HALL.halfX, ROOF, WING.z[1]], yaw: -0.5, pitch: 0.72, labelsAbove: true }
export const WALLS_SHOT: Shot = { low: [WING.x[0], LOFT, AIR.slats - 30], high: [WING.x[0] + 60, ROOF, AIR.fans + 20], yaw: -1.02, pitch: 0.36, labelsAbove: true }
/** The first aisles below the wall of fans, and the ones where the warm air rises. */
export const SIDE_SHOT: Shot = { low: [WING.x[0] + 20, 0, AIR.fans - 40], high: [WING.x[0] + 90, ROOF - 14, COLD_AISLES[2] + 14], yaw: -PI / 2 + 0.34, pitch: 0.13, labelsAbove: true }
export const WARM_SHOT: Shot = { ...SIDE_SHOT, low: [WING.x[0] - 60, 0, hotAisleZ(0) - 20], high: [WING.x[0] + 60, ROOF - 10, hotAisleZ(2) + 24] }
export const AISLE_SHOT: Shot = { low: [WING.x[0] + 30, 0, 24], high: [WING.x[0] + 90, 92, hotAisleZ(3) + 24], yaw: -PI / 2 + 0.42, pitch: 0.12, labelsAbove: true }
export const PEOPLE_SHOT: Shot = { low: [OFFICES.x[0], 0, OFFICES.z[0]], high: [OFFICES.x[1], 28, OFFICES.z[1] + 60], yaw: 0.3, pitch: 0.66, labelsAbove: true }
/** The hall in the other building where servers clean the text, and the racks with the drives beside it. */
export const CLEAN_X = STORE_X + 2 * MIDDLE.x
export const CLEAN_SHOT: Shot = { low: [CLEAN_X - HALL.halfX - 60, 0, -HALL.halfZ], high: [CLEAN_X + HALL.halfX, 44, HALL.halfZ], yaw: 0.26, pitch: 0.7, labelsAbove: true }
export const DRIVES_SHOT: Shot = { low: [STORE_X - HALL.halfX, 0, -HALL.halfZ], high: [STORE_X + HALL.halfX + 60, 44, HALL.halfZ], yaw: 0.34, pitch: 0.66, labelsAbove: true }
/** A few storage racks from close up. */
export const DRIVE_SHOT: Shot = { ...around([STORE_X + columnX(3), TOP / 2, rowZ(ROWS - 1)], [27, TOP / 2, 8]), yaw: 0.34, pitch: 0.24, labelsAbove: true }

// ---- Data ----

/** Where every fiber of our building meets. */
export const CORE: Vec3 = [MIDDLE.x, MAIN_Y, MIDDLE.z]
/** From a copy up to the tray over its row, along the row to the network room and to the core. */
const drops = ALL_COPIES.map((copy): Vec3[] => {
  const { x, z } = copyPlace(copy)
  return [[x, TOP, z], [x, TRAY_Y, z]]
})
const lanesOf = (copies: number[]) => {
  const ends = new Map<string, { z: number; x: number }>()
  for (const copy of copies) {
    const { hall, row } = seatOf(copy)
    const { x, z } = copyPlace(copy)
    const last = ends.get(`${hall} ${row}`)
    if (!last || Math.abs(x - MIDDLE.x) > Math.abs(last.x - MIDDLE.x)) ends.set(`${hall} ${row}`, { x, z })
  }
  return [...ends.values()].map(({ x, z }): Vec3[] => [[x, TRAY_Y, z], [MIDDLE.x, TRAY_Y, z], [MIDDLE.x, MAIN_Y, z]])
}
const mainFrom = (z: number): Vec3[] => [[MIDDLE.x, MAIN_Y, z], CORE]
const FRONT_Z = rowZ(ROWS - 1)
const mains = [mainFrom(FRONT_Z), mainFrom(NORTH - FRONT_Z)]
export const TOGETHER = [drops, lanesOf(ALL_COPIES), mains]
const turnedBack = (stages: Vec3[][][]) => [...stages].reverse().map((stage) => stage.map(back))
export const APART = turnedBack(TOGETHER)
const heroDrop = drops[HERO - 1]
const heroLane: Vec3[] = [[hero.x, TRAY_Y, hero.z], [MIDDLE.x, TRAY_Y, hero.z], [MIDDLE.x, MAIN_Y, hero.z]]
/** From our copy to the core and on into every copy. */
export const FROM_US = [[heroDrop], [heroLane], [mainFrom(hero.z)], ...APART]
/** When the light on a route that ends with APART reaches each copy: the closest column first. */
export function arrivalsApart(from: number, to: number) {
  const far = Math.max(...ALL_COPIES.map((copy) => Math.abs(copyPlace(copy).x - MIDDLE.x)))
  return new Map(ALL_COPIES.map((copy) => [`copy ${copy}`, from + (to - from) * (Math.abs(copyPlace(copy).x - MIDDLE.x) / far)]))
}

/** Between the two buildings the fiber runs in the ground. The light shows its way at the surface. */
const LANE = GROUND + 5
const storeCore: Vec3 = [CORE[0] + STORE_X, MAIN_Y, CORE[2]]
const across: Vec3[] = [CORE, [CORE[0], LANE, CORE[2]], [storeCore[0], LANE, CORE[2]], storeCore]
const storeMain: Vec3[] = [storeCore, [storeCore[0], MAIN_Y, FRONT_Z]]
const rows = numbersTo(ROWS).map((n) => rowZ(n - 1))
/** Along the rows of racks with drives, and down into each column. */
const driveLanes = rows.map((z): Vec3[] => [[storeCore[0], MAIN_Y, z], [storeCore[0], TRAY_Y, z], [STORE_X + columnX(0), TRAY_Y, z]])
const driveDrops = rows.flatMap((z) => numbersTo(COLUMNS).map((n): Vec3[] => [[STORE_X + columnX(n - 1), TRAY_Y, z], [STORE_X + columnX(n - 1), TOP, z]]))
export const TO_STORAGE = [...TOGETHER, [across], [storeMain], driveLanes, driveDrops]
export const FROM_STORAGE = turnedBack(TO_STORAGE)

/** The fiber from the rest of the world: along the road and into the core of the other building. */
export const FROM_WORLD: Vec3[] = [[FIBER_IN[0], LANE, FIBER_IN[2]], [storeCore[0] + 760, LANE, FIBER_IN[2]], [storeCore[0] + 760, LANE, CORE[2]], [storeCore[0], LANE, CORE[2]], storeCore]

/** The text passes one group of servers after the other, and less of it goes on each time. */
const CLEAN_ROWS = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 4, 5, 6, 7], [0, 2, 4, 5, 7], [0, 2, 5, 7], [2, 5, 7], [2, 5]]
export const CLEANING: Vec3[][][] = CLEAN_ROWS.map((lanes, i) =>
  lanes.map((row) => [[CLEAN_X + columnX(i) - 44, TRAY_Y, rowZ(row)], [CLEAN_X + columnX(i) + 44, TRAY_Y, rowZ(row)]]),
)
/** Over the group of servers that does step `n` of the cleaning. */
export const overClean = (n: number): Vec3 => [CLEAN_X + columnX(n - 1), TRAY_Y + 6, rowZ(n % 2 ? 0 : ROWS - 1)]
/** From the last group back to the core, and to the drives. */
export const CLEAN_OUT = [
  [2, 5].map((row): Vec3[] => [[CLEAN_X + columnX(COLUMNS - 1) + 44, TRAY_Y + 5, rowZ(row)], [storeCore[0], TRAY_Y + 5, rowZ(row)], [storeCore[0], MAIN_Y, rowZ(row)]]),
  driveLanes,
  driveDrops,
]
/** From four groups of drives with saved states to the one with the finished model. */
export const AVERAGE: Vec3[][] = [0, 1, 2, 4, 5].map((column) => [[STORE_X + columnX(column), TOP, FRONT_Z], [STORE_X + columnX(column), TRAY_Y + 4, FRONT_Z], [STORE_X + columnX(3), TRAY_Y + 4, FRONT_Z], [STORE_X + columnX(3), TOP, FRONT_Z]])
export const overDrives = (column: number, row = ROWS - 1): Vec3 => [STORE_X + columnX(column), TOP + 4, rowZ(row)]

/** The loop after the main run, all in our hall: some rows write answers, some judge them and some learn from it. */
export const WRITERS = [0, 1]
export const JUDGES = [2]
export const LEARNERS = [3, 4, 5]
const loopRow = (from: number, to: number, lift: number) => rows.map((z): Vec3[] => [[columnX(from), TOP, z], [columnX(from), TRAY_Y + lift, z], [columnX(to), TRAY_Y + lift, z], [columnX(to), TOP, z]])
export const LOOP = [[...loopRow(0, 2, 2), ...loopRow(1, 2, 2)], [3, 4, 5].flatMap((column) => loopRow(2, column, 4)), [...loopRow(5, 0, 9), ...loopRow(5, 1, 9)]]
export const overColumn = (column: number, row = ROWS - 1): Vec3 => [columnX(column), TOP + 6, rowZ(row)]
/** The rows of our hall in this column, as numbers of copies. */
export const copiesIn = (column: number) => rows.map((_, row) => row * COLUMNS + column + 1)

/** From the drives out of the campus, to the places where the model answers. */
export const TO_WORLD = [driveDrops.map(back), driveLanes.map(back), [back(storeMain)], [back(FROM_WORLD)]]

// ---- Power ----

const ALL_BOARDS = numbersTo(BOARDS)
const DUCT_Y = GROUND + 4
/** The lines of the power company, and the cables from the substation to the transformers behind both halls. */
export const LINES_IN: Vec3[][] = LINE_X.flatMap((x) => [-70, 0, 70].map((shift): Vec3[] => [[x + shift, 275, -4000], [x + shift, 275, -3300], [x + shift * 0.5, BUS.y + 22, BUS.z - 80], [x + shift * 0.5, BUS.y + 3, BUS.z]]))
const transformerX = (board: number) => boardX(board) - 26
export const TO_BUILDING: Vec3[][] = [0, 2 * MIDDLE.x].flatMap((hall, i) => ALL_BOARDS.map((board): Vec3[] => {
  const start = SUBSTATION.x + GRID_X[(board + 2 * i) % 4]
  const lane = (i ? WING.x[1] + 34 : WING.x[0] - 34) + (i ? 1 : -1) * board * 5
  const road = -1458 - board * 5
  const [x, z] = [hall + transformerX(board), MIDDLE.z + (board - 2.5) * 6]
  return [[start, BUS.y, BUS.z], [start, 60, SUBSTATION.z + 80], [start, DUCT_Y, SUBSTATION.z + 160], [start, DUCT_Y, road], [lane, DUCT_Y, road], [lane, DUCT_Y, z], [x, DUCT_Y, z], [x, DUCT_Y, TRANSFORMER_Z - 14]]
}))
const intoBoard = (board: number): Vec3[] => [[boardX(board), 34, BOARD_Z - 26], [boardX(board), 34, BOARD_Z], [boardX(board), 22, BOARD_Z]]
export const TRANSFORMED: Vec3[][] = ALL_BOARDS.map((board) => [[transformerX(board), 26, TRANSFORMER_Z], [transformerX(board), 34, TRANSFORMER_Z], [transformerX(board), 34, BOARD_Z - 26], ...intoBoard(board)])
export const generated = (board: number): Vec3[] => [[boardX(board), 42, GENERATOR_Z + 36], [boardX(board), 42, TRANSFORMER_Z], ...intoBoard(board)]
export const toSmall = (board: number): Vec3[][] => numbersTo(SMALL_BOARDS).map((n) => {
  const x = smallX(board, n)
  return [[boardX(board), 28.6, BOARD_Z], [boardX(board), 28.6, SMALL_Z - 14.5], [x, 28.6, SMALL_Z - 14.5], [x, 23, SMALL_Z]]
})
const lift = (path: Vec3[], up: number): Vec3[] => path.map(([x, y, z]) => [x, y + up, z])
const SEATS = numbersTo(COLUMNS).flatMap((column) => numbersTo(ROWS).map((row) => ({ row: row - 1, column: column - 1 })))
/** From the smaller boards of one main board to the panels of its twelve rows. */
export const toPanels = (board: number) => SEATS.filter(({ row, column }) => boardOf(row, column) === board).map(({ row, column }) => lift(feedOf(row, column), 0.6))
export const heroBoard = boardOf(heroSeat.row, heroSeat.column)
export const heroFeed = lift(feedOf(heroSeat.row, heroSeat.column), 0.6)
/** From our panel over the eight racks, and down into each of them. */
const BAR_Y = TOP + 4.6
export const PANEL_AT: Vec3 = [hero.x + PANEL_X, PANEL_TOP, hero.z]
const panelBar: Vec3[] = [[PANEL_AT[0], PANEL_TOP, hero.z], [PANEL_AT[0], BAR_Y, hero.z], [hero.x + rackX(1), BAR_Y, hero.z]]
export const FROM_PANEL = [[heroFeed.slice(-2)], [panelBar], numbersTo(8).map((rack): Vec3[] => [[hero.x + rackX(rack), BAR_Y, hero.z], [hero.x + rackX(rack), TOP - 0.5, hero.z]])]
export const copiesOf = (board: number) => SEATS.filter(({ row, column }) => boardOf(row, column) === board).map(({ row, column }) => row * COLUMNS + column + 1)

// ---- Air ----

/** Lanes of air beside each other. The first ones are the closest to the viewer in the west. */
const AIR_X = [-270, -238, -206, -174, -142]
const HIGH = LOFT + 26
const OUTSIDE = AIR.slats - 150
export const FRESH = [
  AIR_X.map((x): Vec3[] => [[x, HIGH + 16, OUTSIDE], [x, HIGH, AIR.slats + 3]]),
  AIR_X.map((x): Vec3[] => [[x, HIGH, AIR.slats + 3], [x, HIGH, AIR.filters]]),
  AIR_X.map((x): Vec3[] => [[x, HIGH, AIR.filters], [x, HIGH, AIR.mist]]),
  AIR_X.map((x): Vec3[] => [[x, HIGH, AIR.mist], [x, HIGH, AIR.fans]]),
]
/** Over the warm channels to the openings, and down into the cold aisles of the first column. */
const OVER = DUCT.high + 9
const AISLE_X = [-20, 0, 20].map((shift) => columnX(0) + shift)
export const DOWN = COLD_AISLES.flatMap((z) => AISLE_X.map((x): Vec3[] => [[x, HIGH, AIR.fans], [x, OVER, AIR.fans + 14], [x, OVER, Math.min(z, 164)], [x, 10, Math.min(z, 164)]]))
/** From the cold aisle through the servers into the closed aisle behind them. */
const HEIGHTS = [5, 13]
export const THROUGH = rows.flatMap((z, row) => AISLE_X.flatMap((x) => HEIGHTS.map((y): Vec3[] => {
  const s = row % 2 ? 1 : -1
  return [[x + 4, y, z + s * 14], [x + 4, y, z - s * 9]]
})))
/** Up through the closed aisle to the channel, along it and out at the side. */
export const WARM = [
  numbersTo(ROWS / 2).flatMap((pair) => AISLE_X.map((x): Vec3[] => [[x - 4, 6, hotAisleZ(pair - 1)], [x - 4, DUCT.low + 12, hotAisleZ(pair - 1)]])),
  numbersTo(ROWS / 2).map((pair): Vec3[] => [[AISLE_X[2] - 4, DUCT.low + 12, hotAisleZ(pair - 1)], [WING.x[0], DUCT.low + 12, hotAisleZ(pair - 1)], [WING.x[0] - 150, DUCT.low + 40, hotAisleZ(pair - 1)]]),
]
/** On cold days some of it goes back to the slats. */
export const MIXED = (x: number): Vec3[] => [[x, DUCT.high + 16.5, hotAisleZ(1)], [x, DUCT.high + 16.5, AIR.slats + 14], [x, HIGH, AIR.slats + 14], [x, HIGH, AIR.filters]]

// ---- Places for labels ----

export const overBuilding = (n: number): Vec3 => {
  const { x, z } = BUILDINGS[n - 1]
  return [x + MIDDLE.x, ROOF + 40, z + MIDDLE.z]
}
export const SUBSTATION_AT: Vec3 = [SUBSTATION.x, BUS.y + 40, SUBSTATION.z]
