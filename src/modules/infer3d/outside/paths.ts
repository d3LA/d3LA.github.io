// Where the cameras stand and where light runs between the person and the room.
import { around, type Shot } from '../../rack3d/camera'
import type { Vec3 } from '../../rack3d/vector'
import { FRONT, PHONE } from '../layout'
import { ENTRY } from '../paths'
import { TRAY_Y } from '../racks'
import { CENTER, EAST, GATE, HOME, SHORTCUT, SITES, TOWER, TO_CARRIER, TO_EDGE, TO_EXCHANGE, WEST, along, onLand, spots, HUTS, type SiteName } from './layout'
import { SITE_ROWS, SITE_TRAY, gateX, rackX } from './sites'

const LIFT = 1.4
const ROOM_Y = TRAY_Y + 0.5
const [px, py, pz] = PHONE

// ---- Light ----

/** Radio waves from the phone to the antenna, in a wide bow over the roofs. */
const ANTENNA: Vec3 = [TOWER.x - 4, TOWER.top - 5, TOWER.z + 2]
export const WAVE: Vec3[] = Array.from({ length: 17 }, (_, i) => {
  const t = i / 16
  const at = (from: number, over: number, to: number) => (1 - t) ** 2 * from + 2 * t * (1 - t) * over + t * t * to
  return [at(px, px + 26, ANTENNA[0]), at(py + 0.75, 96, ANTENNA[1]), at(pz, pz - 20, ANTENNA[2])]
})
const wallOfTower = TOWER.x + TOWER.half + 0.7
/** From the antenna down the mast and the wall of the house to the street. */
const DOWN: Vec3[] = [ANTENNA, [TOWER.x + 0.8, TOWER.top - 9, TOWER.z + 0.8], [TOWER.x + 0.8, TOWER.roof + 1, TOWER.z + 0.8], [wallOfTower, TOWER.roof + 1.6, TOWER.z], [wallOfTower, LIFT, TOWER.z], onLand(TO_CARRIER[0], LIFT)]

/** The front of a rack in a building, at this height. */
const front = (name: SiteName, row: number, rack: number, y: number): Vec3 => {
  const { z, racks } = SITE_ROWS[name][row]
  return [SITES[name].x + rackX(racks.length, rack), y, SITES[name].z + z - FRONT + 0.7]
}
const trayY = SITE_TRAY + 0.9
/** From one rack to the next one over the cable tray. */
const over = (from: Vec3, to: Vec3): Vec3[] => [from, [from[0], trayY, from[2]], [to[0], trayY, to[2]], to]
/** In from a wall to a rack. The fiber comes out of the ground and goes up to the tray. */
const enter = (wall: Vec3, to: Vec3): Vec3[] => [wall, [wall[0], trayY, wall[2]], [to[0], trayY, wall[2]], [to[0], trayY, to[2]], to]
const back = (path: Vec3[]) => [...path].reverse()

const GATEWAY = front('carrier', 0, 2, 13)
const NAMES_AT = front('carrier', 0, 4, 11)
const PHONE_SIDE = front('exchange', 0, 2, 13)
const SWITCH = front('exchange', 0, 4, 13)
const SERVICE_SIDE = front('exchange', 0, 6, 13)
const EDGE_ROUTER = front('edge', 0, 2, 13)
const EDGE_SERVER = front('edge', 0, 4, 11)

const [cx, ex, dx] = [SITES.carrier.x, SITES.exchange.x, SITES.edge.x]
const toCarrier: Vec3[] = [...along(TO_CARRIER, LIFT), [cx - SITES.carrier.halfX + 1.5, LIFT, SITES.carrier.z + 4]]
const toExchange: Vec3[] = [[cx, LIFT, SITES.carrier.z + SITES.carrier.halfZ - 1.5], ...along(TO_EXCHANGE, LIFT), [ex - SITES.exchange.halfX + 1.5, LIFT, 112]]
const toEdge: Vec3[] = [[ex + SITES.exchange.halfX - 1.5, LIFT, 112], ...along(TO_EDGE, LIFT), [dx - 8, LIFT, SITES.edge.z + SITES.edge.halfZ - 1.5]]
const last = <T,>(list: T[]) => list[list.length - 1]
const WALL: Vec3 = [CENTER.x[0] + 1.5, LIFT, EAST[EAST.length - 1][1]]
const toCenter: Vec3[] = [[dx + SITES.edge.halfX - 1.5, LIFT, 6], ...along(EAST, LIFT), WALL]

const gateFront = GATE.z - FRONT + 0.7
const gateAt = (n: number, y: number): Vec3 => [gateX(n), y, gateFront]
export const PANEL_AT = gateAt(1, 12)
export const BORDER_AT = gateAt(2, 13)
export const BALANCER_AT = gateAt(3, 11)

/** The stages of the question, in the order in which it takes them. */
export const OUT: Record<'wave' | 'carrier' | 'exchange' | 'edge' | 'fiber' | 'gate', Vec3[][][]> = {
  wave: [[WAVE]],
  carrier: [[DOWN], [toCarrier], [enter(last(toCarrier), GATEWAY)], [over(GATEWAY, NAMES_AT)], [back(over(GATEWAY, NAMES_AT))]],
  exchange: [[back(enter(toExchange[0], GATEWAY))], [toExchange], [enter(last(toExchange), PHONE_SIDE)], [over(PHONE_SIDE, SWITCH)], [over(SWITCH, SERVICE_SIDE)]],
  edge: [[back(enter(toEdge[0], SERVICE_SIDE))], [toEdge], [enter(last(toEdge), EDGE_ROUTER)], [over(EDGE_ROUTER, EDGE_SERVER)]],
  fiber: [[back(enter(toCenter[0], EDGE_SERVER))], [toCenter]],
  gate: [[enter(WALL, PANEL_AT)], [over(PANEL_AT, BORDER_AT)], [over(BORDER_AT, BALANCER_AT)]],
}

/** The way of the answer over the land. It takes the other long route and leaves the exchange aside. */
const homeWest: Vec3[] = [[WEST[0][0], LIFT, WEST[0][1] + 2], ...along(WEST, LIFT), [dx, LIFT, SITES.edge.z - SITES.edge.halfZ + 1]]
const homeShort: Vec3[] = [[dx - SITES.edge.halfX + 1, LIFT, -4], ...along(SHORTCUT, LIFT), [cx + SITES.carrier.halfX - 1, LIFT, 0]]
export const HOMEWARD: Vec3[][][] = [
  [homeWest],
  [[last(homeWest), [dx, trayY, -8], [dx - 12, trayY, -4], homeShort[0]]],
  [homeShort],
  [[last(homeShort), [cx + 12, trayY, 2], [cx - 12, trayY, 8], last(toCarrier)]],
  [back(toCarrier)],
  [back(DOWN)],
  [back(WAVE)],
]
/** The whole way of the question over the land, for the map. */
export const OUTWARD: Vec3[][][] = [
  [WAVE],
  [DOWN],
  [toCarrier],
  [[last(toCarrier), [cx - 12, trayY, 12], [cx, trayY, 20], toExchange[0]]],
  [toExchange],
  [[last(toExchange), [ex - 12, trayY, 116], [ex + 12, trayY, 116], toEdge[0]]],
  [toEdge],
  [[last(toEdge), [dx - 4, trayY, 14], [dx + 10, trayY, 8], toCenter[0]]],
  [toCenter],
]
/** Both long routes between the front door and the data center. */
export const LONG_EAST = toCenter
export const LONG_WEST = homeWest

/** From the entrance over the tray to the entry switch of the room. */
export const TO_ENTRY: Vec3[][][] = [[[BALANCER_AT, [BALANCER_AT[0], ROOM_Y, BALANCER_AT[2]], [ENTRY[0], ROOM_Y, BALANCER_AT[2]], ENTRY]]]

// ---- Cameras ----

/** The phone with the city behind it. */
export const PHONE_SHOT: Shot = { ...around([px, py - 0.05, pz], [0.5, 0.82, 0.1]), yaw: -0.1, pitch: 0.13 }
export const OVER_PHONE: Vec3 = [px, py + 2, pz]

/** The city stands in front and the data center at the horizon. This works on wide and on narrow screens. */
export const TRIP_SHOT: Shot = { low: [-985, 0, -140], high: [40, 50, 140], yaw: -1.02, pitch: 0.5, labelsAbove: true }
/** The person on the roof with the city behind them. */
export const CITY_SHOT: Shot = { low: [-900, 0, -30], high: [-700, 80, 130], yaw: -0.42, pitch: 0.42, labelsAbove: true }
export const TOWER_SHOT: Shot = { ...around([TOWER.x, TOWER.top - 9, TOWER.z], [7, 13, 7]), yaw: -0.5, pitch: 0.2 }
export const siteShot = (name: SiteName): Shot => {
  const { x, z, halfX, halfZ, height } = SITES[name]
  return { low: [x - halfX, 0, z - halfZ + 6], high: [x + halfX, height - 6, z + halfZ], yaw: 0.3, pitch: 0.42, labelsAbove: true }
}
/** Along the long route, with a hut in front and the mountains behind it. */
const [hut] = spots(EAST, HUTS).slice(1)
export const HUT_AT = onLand([hut.x - hut.dz * 17, hut.z + hut.dx * 17], 0.6)
export const FIBER_SHOT: Shot = { low: [HUT_AT[0] - 22, 0, HUT_AT[2] - 26], high: [HUT_AT[0] + 22, 18, HUT_AT[2] + 8], yaw: -0.92, pitch: 0.24, labelsAbove: true }
export const LONG_SHOT: Shot = { low: [-440, 0, -60], high: [-60, 90, 130], yaw: -0.35, pitch: 0.36, labelsAbove: true }
export const CENTER_SHOT: Shot = { low: [CENTER.x[0], 0, CENTER.z[0]], high: [CENTER.x[1], CENTER.height + 6, CENTER.z[1]], yaw: -0.62, pitch: 0.42, labelsAbove: true }
export const GATE_SHOT: Shot = { ...around([GATE.x, 11, gateFront], [11, 11, 2]), yaw: -0.24, pitch: 0.2, labelsAbove: true }
export const OVER: Record<'home' | 'tower' | SiteName | 'fiber' | 'center', Vec3> = {
  home: [HOME.x, HOME.height + 12, HOME.z],
  tower: [TOWER.x, TOWER.top + 3, TOWER.z],
  carrier: [cx, 34, SITES.carrier.z],
  exchange: [ex, 34, SITES.exchange.z],
  edge: [dx, 34, SITES.edge.z],
  fiber: onLand([-235, 104], 8),
  center: [-8, CENTER.height + 12, 12],
}
/** Where a label for a rack in a building goes. */
export const atRack = (name: SiteName, rack: number, y = 21.4, row = 0) => front(name, row, rack, y)
export const atGate = (n: number, y = 21.4) => gateAt(n, y)
