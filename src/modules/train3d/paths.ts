// Where the cameras stand and where light runs, for all parts of the page.
import { around, type Shot } from '../rack3d/camera'
import type { Vec3 } from '../rack3d/vector'
import { ALL_STAGES, HERO, OUT, RACK, SERVER, SERVER_Z, TEAM, behind, copyPlace, gpuAt, numbersTo, nvSwitchAt, rackX, serverPlace, travelOf, type Piece } from './layout'

export const hero = copyPlace(HERO)
export const TOP = RACK.height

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
