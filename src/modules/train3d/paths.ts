// Where the cameras stand and where light runs, for all parts of the page.
import { around, type Shot } from '../rack3d/camera'
import { endOf, type Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { ALL_COPIES, ALL_STAGES, HERO, OUT, RACK, ROOM, SERVER, SERVER_Z, STORAGE, TEAM, behind, copyPlace, gpuAt, numbersTo, nvSwitchAt, rackX, serverPlace, travelOf, type Piece } from './layout'

export const JOB_SHOT: Shot = { low: [-ROOM.halfX, 0, -ROOM.halfZ], high: [ROOM.halfX, RACK.height, ROOM.halfZ], yaw: 0.36, pitch: 0.62, labelsAbove: true }
export const STORAGE_SHOT: Shot = { ...around([0, 11, STORAGE.z], [60, 11, 10]), yaw: 0.3, pitch: 0.5, labelsAbove: true }
export const hero = copyPlace(HERO)
export const TOP = RACK.height
/** The cables over the racks: one above every row and one across all rows. */
const ROW_Y = TOP + 8
const MAIN_Y = TOP + 14

export const COPY_SHOT: Shot = { ...around([hero.x, 11, hero.z], [26, 11, 7]), yaw: 0.3, pitch: 0.24, labelsAbove: true }
export const rackShot = (rack: number): Shot => ({ ...around([hero.x + rackX(rack), RACK.height / 2, hero.z + 3], [3.1, RACK.height / 2, 2.6]), yaw: 0.34, pitch: 0.16 })
/** The middle of a server whose GPU tray has come out alone. */
export function openPlace(stage: number): Vec3 {
  const [x, y, z] = serverPlace(HERO, stage)
  return [x, y, z + OUT]
}
/** All three trays, which stand in front of the rack like steps. */
export function stepsShot(stage: number): Shot {
  const [x, y, z] = serverPlace(HERO, stage)
  const front = z + SERVER.depth / 2
  return { low: [x - 2.6, y - 1.9, front], high: [x + 2.6, y + 1.9, front + travelOf('gpus', 'all')], yaw: 0.5, pitch: 0.82 }
}
/** One tray from above, or the back of the server from behind the rack. */
export function pieceShot(stage: number, piece: Piece): Shot {
  const [x, y, z] = serverPlace(HERO, stage)
  if (piece === 'fans') return { ...around([x, y, z - SERVER.depth / 2 - 0.4], [2.7, 1.9, 2.2]), yaw: Math.PI - 0.55, pitch: 0.42 }
  const middle = { processors: 1.4, switches: 0.45, gpus: -1 }[piece]
  return { ...around([x, y + middle, z + OUT + behind(290)], [2.6, piece === 'gpus' ? 0.8 : 0.45, 2.9]), yaw: 0.42, pitch: 0.86 }
}
export const serverShot = (stage: number) => pieceShot(stage, 'gpus')

/** Each GPU has links to all four NVLink switches. It sends its share there and gets the finished layer back. */
export const gpuPathsOf = (stage: number) => numbersTo(TEAM).flatMap((gpu) => numbersTo(4).map((n): Vec3[] => {
  const [ox, oy, oz] = openPlace(stage)
  const [x, y, z] = gpuAt(gpu)
  const [sx, sy, sz] = nvSwitchAt(n)
  // Every link has its own lane, like the paths on a board. The front row runs lower than the back row.
  const from = ox + x + (n - 2.5) * 0.15
  const to = ox + sx + ((gpu - 1) % 4 - 1.5) * 0.15 + (gpu > 4 ? 0.075 : 0)
  const over = oy + y + (gpu > 4 ? 0.16 : 0.3)
  return [[from, oy + y, oz + z], [from, over, oz + z], [from, over, oz + gpuAt(8)[2] + 0.62], [to, over, oz + sz - 0.2], [to, over, oz + sz], [to, oy + sy, oz + sz]]
}))
export const back = (path: Vec3[]) => [...path].reverse()

/** In front of a server, where the light passes. */
export const doorOf = (stage: number): Vec3 => {
  const [x, y, z] = serverPlace(HERO, stage)
  return [x, y, z - SERVER_Z + RACK.depth / 2 + 1]
}
export const LINE = ALL_STAGES.slice(1).map((stage) => [[doorOf(stage - 1), doorOf(stage)]])

/** From a copy up to the cable of its row, along the row and to the middle of the room. */
const drops = ALL_COPIES.map((copy): Vec3[] => {
  const { x, z } = copyPlace(copy)
  return [[x, TOP, z], [x, ROW_Y, z]]
})
const rows = [...new Set(ALL_COPIES.map((copy) => copyPlace(copy).z))]
const farX = Math.max(...ALL_COPIES.map((copy) => copyPlace(copy).x))
const rowCables = rows.flatMap((z) => [-farX, farX].map((x): Vec3[] => [[x, ROW_Y, z], [0, ROW_Y, z], [0, MAIN_Y, z]]))
const main = [-1, 1].map((side): Vec3[] => [[0, MAIN_Y, side * Math.max(...rows)], [0, MAIN_Y, 0]])
export const TOGETHER = [drops, rowCables, main]
export const APART = [main, rowCables, drops].map((stage) => stage.map(back))
/** New text comes from above into every copy. */
export const dropsIn = drops.map(([low, high]): Vec3[] => [[high[0], 70, high[2]], low])
/** From every copy to the storage at the back wall, and the way back. */
const toStorage: Vec3[] = [[0, MAIN_Y, Math.max(...rows)], [0, MAIN_Y, STORAGE.z], [0, TOP, STORAGE.z]]
export const TO_STORAGE = [drops, rowCables, [toStorage]]
/** From our copy to the middle of the room. */
const FROM_HERO: Vec3[][][] = [[drops[HERO - 1]], [[[hero.x, ROW_Y, hero.z], [0, ROW_Y, hero.z], [0, MAIN_Y, hero.z], [0, MAIN_Y, 0]]]]
/** From our copy to the middle of the room and on into every copy. */
export const FROM_US = [...FROM_HERO, ...APART]
/** When the light on a route that ends with APART reaches each copy. */
export function arrivalsApart(cables: Cable[], stagesBefore: number) {
  const [from, to] = [endOf(cables, stagesBefore + 1), endOf(cables, stagesBefore + 2)]
  return new Map(ALL_COPIES.map((copy) => [`copy ${copy}`, from + (to - from) * (Math.abs(copyPlace(copy).x) / farX)]))
}
export const FROM_STORAGE = [...TO_STORAGE].reverse().map((stage) => stage.map(back))
