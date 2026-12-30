// Where the cameras stand and where light runs, for all parts of the page.
import { around, type Shot } from '../rack3d/camera'
import type { Vec3 } from '../rack3d/vector'
import { ALL_RACKS, FRONT, GPUS, HERO, NETWORK, NETWORK_HEIGHT, OUT, PLUGS, PORT, PROCESSOR, RACK, ROOM, SERVER, SERVER_BACK, SERVER_Y, deep, gpuAt, inRoom, inServer, isTurned, levelOf, networkX, numbersTo, nvSwitchAt, rackOf, rackPlace, travelOf, type Piece } from './layout'
import { CROSS_X, NETWORK_FRONT, TRAY_Y, TRAY_Z, networkY } from './racks'

const HALF_D = SERVER.depth / 2
const { low, high } = ROOM
export const ROOM_SHOT: Shot = { low: [low[0] + 4, 0, low[1] + 8], high: [high[0] - 4, TRAY_Y, high[1] - 2], yaw: 0.4, pitch: 0.66, labelsAbove: true }
export const NETWORK_SHOT: Shot = { ...around([NETWORK.x, NETWORK_HEIGHT / 2, NETWORK.z + 4], [15.5, NETWORK_HEIGHT / 2, 2]), yaw: 0.3, pitch: 0.14, labelsAbove: true }
/** The rack with the entry switch. */
const ENTRY_RACK = 4
export const ENTRY_SHOT: Shot = { ...around([networkX(ENTRY_RACK), 9.6, NETWORK_FRONT], [4.6, 7.2, 1]), yaw: 0.36, pitch: 0.16 }

/** Seen from the back of this rack, wherever its row points. */
const yawAt = (rack: number, yaw: number) => (isTurned(rack) ? Math.PI : 0) + yaw
export const rackShot = (rack: number): Shot => ({ ...around(inRoom(rack, [0, RACK.height / 2, SERVER_BACK - 1]), [3.1, RACK.height / 2, 3]), yaw: yawAt(rack, 0.34), pitch: 0.16 })

/** A box in a server, given from its middle. */
function boxIn(server: number, from: Vec3, to: Vec3): Pick<Shot, 'low' | 'high'> {
  const [a, b] = [inServer(server, from), inServer(server, to)]
  return { low: a.map((value, i) => Math.min(value, b[i])) as Vec3, high: a.map((value, i) => Math.max(value, b[i])) as Vec3 }
}
/** All trays, which stand behind the rack like steps. */
export const stepsShot = (server: number): Shot => ({
  ...boxIn(server, [-2.6, -1.9, HALF_D - 0.5], [2.6, 1.6, HALF_D + travelOf('power', 'all')]),
  yaw: yawAt(rackOf(server), 0.5),
  pitch: 0.84,
})
/** One tray from above, or the front of the server from the aisle. */
export function pieceShot(server: number, piece: Piece): Shot {
  const rack = rackOf(server)
  switch (piece) {
    case 'gpus':
      return { ...boxIn(server, [-2.4, -0.4, OUT + deep(730)], [2.4, 1.5, OUT + HALF_D]), yaw: yawAt(rack, 0.46), pitch: 0.8 }
    case 'board':
      return { ...boxIn(server, [-2.4, -1.4, OUT + deep(730)], [2.4, -0.5, OUT + HALF_D]), yaw: yawAt(rack, 0.42), pitch: 0.92 }
    case 'power':
      return { ...boxIn(server, [-2.6, -1.9, HALF_D], [2.6, -0.2, HALF_D + 3.5]), yaw: yawAt(rack, 0.46), pitch: 0.42 }
    case 'front':
      return { ...boxIn(server, [-2.5, -1.9, -HALF_D - 3], [2.5, 1.9, -HALF_D]), yaw: yawAt(rack, Math.PI - 0.46), pitch: 0.2 }
  }
}
export const gpusShot = (server: number) => pieceShot(server, 'gpus')
export const chipShot = (server: number, gpu: number): Shot => {
  const [x, , z] = gpuAt(gpu)
  return { ...boxIn(server, [x - 0.62, 0.15, OUT + z - 0.95], [x + 0.62, 0.45, OUT + z + 0.95]), yaw: yawAt(rackOf(server), 0.4), pitch: 1.2 }
}
/** The GPU tray with the columns that stand on it. */
export const MEMORY_SHOT: Shot = { ...boxIn(HERO, [-2.2, 0.4, OUT + deep(620)], [2.2, 4.5, OUT + deep(130)]), yaw: 0.5, pitch: 0.4 }

// ---- Light in the server ----

const TOP = gpuAt(1)[1]
/** Each GPU has links to all four NVLink switches. Every link has its own lane between the columns. */
export const gpuPathsOf = (server: number) => numbersTo(GPUS).flatMap((gpu) => numbersTo(4).map((n): Vec3[] => {
  const [x, , z] = gpuAt(gpu)
  const [sx, , sz] = nvSwitchAt(n)
  const isInner = gpu > 4
  const lane = (n - 2.5) * 0.055
  const over = TOP + (isInner ? 0.22 : 0.12)
  const gap = x + (isInner ? 0.431 : 0) + lane
  const to = sx + (((gpu - 1) % 4) - 1.5) * 0.15 + (isInner ? 0.075 : 0)
  const start: Vec3 = [x + (n - 2.5) * 0.13, TOP, z + 0.56]
  return [start, [start[0], over, z + 0.62], [gap, over, z + 0.74], [gap, over, gpuAt(1)[2] + 0.66], [to, over, sz - 0.1], [to, TOP, sz]].map((at) => inServer(server, at as Vec3, OUT))
}))
export const back = (path: Vec3[]) => [...path].reverse()

/** From the port over the network card to the processor and on to the plugs of the GPUs. */
const over = -0.42
export const boardPath: Vec3[] = [[PORT[0], PORT[1], PORT[2] + 0.9], PORT, [PORT[0] + 0.1, over, deep(60)], [PROCESSOR[0] - 0.2, over, deep(200)], [PROCESSOR[0], over, PROCESSOR[2]], [PLUGS[0], over, deep(440)], [PLUGS[0], over, deep(690)], PLUGS].map((at) => inServer(HERO, at as Vec3, OUT))
/** The model comes from the drives at the front, passes the midplane and spreads over the GPUs. */
const inner = (at: Vec3, out = 0) => inServer(HERO, at, out)
export const loadPaths: Vec3[][][] = [
  [[inner([0, -1.5, -HALF_D + 1.4]), inner([0, -1.5, deep(735)]), inner([0, 0.6, deep(730)]), inner([0, 1.6, deep(690)], OUT)]],
  numbersTo(GPUS).map((gpu) => {
    const [x, , z] = gpuAt(gpu)
    const gap = x + 0.431
    return [inner([0, 1.6, deep(690)], OUT), inner([gap, 1.6, deep(640)], OUT), inner([gap, 1.6, z], OUT), inner([x + 0.32, 1.6, z], OUT)]
  }),
]

// ---- Light in the room ----

const DOOR_Z = NETWORK_FRONT + 0.7
const doorX = networkX(ENTRY_RACK) + 1
export const ENTRY: Vec3 = [doorX, networkY(30, 2), DOOR_Z]
export const ROUTER: Vec3 = [doorX, networkY(33, 2), DOOR_Z]
const LEAF: Vec3 = [doorX + 1, networkY(26, 2), DOOR_Z]
const LIGHT_Y = TRAY_Y + 0.5
/** From the entrance of the data center to the entry switch. */
export const arrive: Vec3[] = [[-34, LIGHT_Y, DOOR_Z + 1], [doorX, LIGHT_Y, DOOR_Z + 1], ENTRY]
/** The entry switch, the router and the switch that leads to the servers. */
const choose: Vec3[] = [ENTRY, ROUTER, [LEAF[0], ROUTER[1], DOOR_Z], LEAF]
const EDGE = networkX(ENTRY_RACK) + 2.7
const leave: Vec3[] = [LEAF, [EDGE, LEAF[1], DOOR_Z], [EDGE, LIGHT_Y, DOOR_Z], [EDGE, LIGHT_Y, NETWORK.z], [CROSS_X, LIGHT_Y, NETWORK.z]]
/** Down behind a rack to a network port of one of its servers. */
export function dropTo(server: number, [portX, portY]: number[] = PORT): Vec3[] {
  const rack = rackOf(server)
  const y = SERVER_Y[levelOf(server)] + portY
  const from = inRoom(rack, [-2.75, LIGHT_Y, SERVER_BACK + 0.9])
  return [from, inRoom(rack, [-2.75, y, SERVER_BACK + 0.9]), inRoom(rack, [portX, y, SERVER_BACK + 0.9]), inRoom(rack, [portX, y, SERVER_BACK])]
}
const rowEnd = (side: number): Vec3 => [CROSS_X, LIGHT_Y, side * TRAY_Z]
const cross = (side: number): Vec3[] => [[CROSS_X, LIGHT_Y, NETWORK.z], rowEnd(side)]
const alongRow = (rack: number): Vec3[] => [rowEnd(isTurned(rack) ? -1 : 1), inRoom(rack, [-2.75, LIGHT_Y, SERVER_BACK + 0.9])]
export const TO_NETWORK = [[arrive]]
export const TO_HERO = [[choose], [leave], [cross(1)], [alongRow(rackOf(HERO))], [dropTo(HERO)]]
/** From the switches to all of these servers. */
export const toServers = (servers: number[]): Vec3[][][] => {
  const racks = [...new Set(servers.map(rackOf))]
  const sides = [...new Set(racks.map((rack) => (isTurned(rack) ? -1 : 1)))]
  return [[choose], [leave], sides.map(cross), racks.map(alongRow), servers.map((server) => dropTo(server))]
}
export const reversed = (stages: Vec3[][][]) => [...stages].reverse().map((stage) => stage.map(back))
/** The ports of the GPU network and the way to one of its switches. */
const FAST_PORT = [-0.38, -0.79]
const [fastX, fastY] = [networkX(1) + 1, networkY(16)]
const FAST_EDGE = networkX(1) + 2.7
const fromSwitch: Vec3[] = [[fastX, fastY, DOOR_Z], [FAST_EDGE, fastY, DOOR_Z], [FAST_EDGE, LIGHT_Y, DOOR_Z], [FAST_EDGE, LIGHT_Y, NETWORK.z], [CROSS_X, LIGHT_Y, NETWORK.z]]
export const OVER_HANDOVER: Vec3 = [networkX(1), NETWORK_HEIGHT + 2, NETWORK.z]
/** From every rack of the back row over the trays to a switch of the GPU network and on to the front row. */
export const HANDOVER: Vec3[][][] = [
  ALL_RACKS.filter(isTurned).map((rack) => back(dropTo(rack, FAST_PORT))),
  ALL_RACKS.filter(isTurned).map((rack) => back(alongRow(rack))),
  [back(cross(-1))],
  [back(fromSwitch)],
  [fromSwitch],
  [cross(1)],
  ALL_RACKS.filter((rack) => !isTurned(rack)).map(alongRow),
  ALL_RACKS.filter((rack) => !isTurned(rack)).map((rack) => dropTo(rack + 8, FAST_PORT)),
]
/** In front of a rack and at the back of a server, for labels. */
export const overRack = (rack: number): Vec3 => [rackPlace(rack).x, TRAY_Y + 1.5, rackPlace(rack).z]
export const backOf = (server: number, y = 0): Vec3 => inServer(server, [0, y, HALF_D + 0.6])
export const OVER_NETWORK: Vec3 = [NETWORK.x, NETWORK_HEIGHT + 2, NETWORK.z]
export const AISLE: Vec3 = [0, 1, FRONT + 5]
