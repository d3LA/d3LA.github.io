// Where the cameras stand and where light runs between the person and the hall. Places outside are counted in
// meters in `layout.ts`. `onSite` turns them into the units of the drawing.
import { around, type Shot } from '../../rack3d/camera'
import type { Vec3 } from '../../rack3d/vector'
import { FRONT, NETWORK, PHONE } from '../layout'
import { ENTRY } from '../paths'
import { TRAY_Y } from '../racks'
import { BUILDING, CORRIDOR, GATE, METER, onSite } from '../site/layout'
import { EAST, HOME, HUT, HUT_YAW, SHORTCUT, SITES, TOWER, TO_CARRIER, TO_EDGE, TO_EXCHANGE, WEST, along, onLand, type Point, type SiteName } from './layout'
import { SITE_RACKS, gateX, rackX, siteAt } from './sites'

/** The light runs this many meters above the ground, so it can be seen. The real fiber lies in the ground. */
const LIFT = 1.4
const LIGHT_Y = TRAY_Y + 0.6
const [px, py, pz] = PHONE
const last = <T,>(list: T[]) => list[list.length - 1]
const back = (path: Vec3[]) => [...path].reverse()
const over = (route: Point[], lift = LIFT) => along(route, lift).map(onSite)
export const landAt = (point: Point, lift = 0) => onSite(onLand(point, lift))
/** A box on the land, given in meters. */
const wide = (shot: Shot): Shot => ({ ...shot, low: onSite(shot.low), high: onSite(shot.high) })

// ---- Light ----

/** Radio waves from the phone to the antenna, in a wide bow over the roofs. */
const ANTENNA = onSite([TOWER.x - 4, TOWER.top - 5, TOWER.z + 2])
export const WAVE: Vec3[] = Array.from({ length: 25 }, (_, i) => {
  // Close steps at the start keep the bow round where the camera is close.
  const t = (i / 24) ** 2
  const at = (from: number, high: number, to: number) => (1 - t) ** 2 * from + 2 * t * (1 - t) * high + t * t * to
  return [at(px, px + 260, ANTENNA[0]), at(py + 0.75, 960, ANTENNA[1]), at(pz, pz - 200, ANTENNA[2])]
})
const wallOfTower = TOWER.x + TOWER.half + 0.7
/** From the antenna down the mast and the wall of the house to the street. */
const DOWN: Vec3[] = [
  ANTENNA,
  ...([[TOWER.x + 0.8, TOWER.top - 9, TOWER.z + 0.8], [TOWER.x + 0.8, TOWER.roof + 1, TOWER.z + 0.8], [wallOfTower, TOWER.roof + 1.6, TOWER.z], [wallOfTower, LIFT, TOWER.z]] as Vec3[]).map(onSite),
  landAt(TO_CARRIER[0], LIFT),
]

/** The front of a rack in a building, at this height. */
const front = (name: SiteName, rack: number, y: number): Vec3 => {
  const { x, z } = siteAt(name)
  return [x + rackX(SITE_RACKS[name].length, rack), y, z - FRONT + 0.7]
}
/** From one rack to the next one over the cable tray. */
const hop = (from: Vec3, to: Vec3): Vec3[] => [from, [from[0], LIGHT_Y, from[2]], [to[0], LIGHT_Y, to[2]], to]
/** From a wall up to the tray and along it to a place over a rack. */
const enter = (wall: Vec3, to: Vec3): Vec3[] => [wall, [wall[0], LIGHT_Y, wall[2]], [to[0], LIGHT_Y, wall[2]], [to[0], LIGHT_Y, to[2]]]
/** Out of a rack and over the tray to a wall. */
const leave = (from: Vec3, wall: Vec3): Vec3[] => [from, ...back(enter(wall, from))]
const down = (to: Vec3): Vec3 => [to[0], LIGHT_Y, to[2]]

const GATEWAY = front('carrier', 2, 13)
const NAMES_AT = front('carrier', 4, 11)
const PHONE_SIDE = front('exchange', 2, 13)
const SWITCH = front('exchange', 4, 13)
const SERVICE_SIDE = front('exchange', 6, 13)
const EDGE_ROUTER = front('edge', 2, 13)
const EDGE_SERVER = front('edge', 4, 11)

const [carrier, exchange, edge] = [siteAt('carrier'), siteAt('exchange'), siteAt('edge')]
const IN_WALL = 12
const lift = onSite([0, LIFT, 0])[1]
const toCarrier: Vec3[] = [...over(TO_CARRIER), [carrier.x - carrier.halfX + IN_WALL, lift, carrier.z + 40]]
const toExchange: Vec3[] = [[carrier.x, lift, carrier.z + carrier.halfZ - IN_WALL], ...over(TO_EXCHANGE), [exchange.x - exchange.halfX + IN_WALL, lift, exchange.z - 60]]
const toEdge: Vec3[] = [[exchange.x + exchange.halfX - IN_WALL, lift, exchange.z - 60], ...over(TO_EDGE), [edge.x - 80, lift, edge.z + edge.halfZ - IN_WALL]]
const [west, east] = BUILDING.x
const WALL: Vec3 = [west + 6, lift, GATE.z + 6]
const toCenter: Vec3[] = [[edge.x + edge.halfX - IN_WALL, lift, edge.z], ...over(EAST), WALL]

const gateFront = GATE.z - FRONT + 0.7
const gateAt = (n: number, y: number): Vec3 => [gateX(n), y, gateFront]
export const PANEL_AT = gateAt(1, 12)
export const BORDER_AT = gateAt(2, 13)
export const BALANCER_AT = gateAt(3, 11)

/** The stages of the question, in the order in which it takes them. `INSIDE` says where the last hall begins. */
export const OUT: Record<'wave' | SiteName | 'fiber' | 'gate', Vec3[][][]> = {
  wave: [[WAVE]],
  carrier: [[DOWN], [toCarrier], [enter(last(toCarrier), GATEWAY)], [[down(GATEWAY), GATEWAY]], [hop(GATEWAY, NAMES_AT)], [back(hop(GATEWAY, NAMES_AT))]],
  exchange: [[leave(GATEWAY, toExchange[0])], [toExchange], [enter(last(toExchange), PHONE_SIDE)], [[down(PHONE_SIDE), PHONE_SIDE]], [hop(PHONE_SIDE, SWITCH)], [hop(SWITCH, SERVICE_SIDE)]],
  edge: [[leave(SERVICE_SIDE, toEdge[0])], [toEdge], [enter(last(toEdge), EDGE_ROUTER)], [[down(EDGE_ROUTER), EDGE_ROUTER]], [hop(EDGE_ROUTER, EDGE_SERVER)]],
  fiber: [[leave(EDGE_SERVER, toCenter[0])], [toCenter]],
  gate: [[enter(WALL, PANEL_AT)], [[down(PANEL_AT), PANEL_AT]], [hop(PANEL_AT, BORDER_AT)], [hop(BORDER_AT, BALANCER_AT)]],
}
export const INSIDE = 3

/** The way of the answer over the land. It takes the other long route and leaves the exchange aside. */
const homeWest: Vec3[] = [[east - 6, lift, WEST[0][1] * METER], ...over(WEST), [edge.x, lift, edge.z - edge.halfZ + IN_WALL]]
const homeShort: Vec3[] = [[edge.x - edge.halfX + IN_WALL, lift, edge.z - 100], ...over(SHORTCUT), [carrier.x + carrier.halfX - IN_WALL, lift, carrier.z - 80]]
export const HOMEWARD: Vec3[][][] = [
  [homeWest],
  [[last(homeWest), homeShort[0]]],
  [homeShort],
  [[last(homeShort), last(toCarrier)]],
  [back(toCarrier)],
  [back(DOWN)],
  [back(WAVE)],
]
/** The whole way of the question over the land, for the map. */
export const OUTWARD: Vec3[][][] = [
  [WAVE],
  [DOWN],
  [toCarrier],
  [[last(toCarrier), toExchange[0]]],
  [toExchange],
  [[last(toExchange), toEdge[0]]],
  [toEdge],
  [[last(toEdge), toCenter[0]]],
  [toCenter],
]
/** Both long routes between the front door and the data center. */
export const LONG_EAST = toCenter
export const LONG_WEST = homeWest
/** From the exchange to the next front door, which lies beyond the drawing. */
export const TO_NEXT_DOOR: Vec3[] = over([[SITES.exchange.x + 6, SITES.exchange.z + SITES.exchange.halfZ], [SITES.exchange.x + 6, 232]])
export const AT_NEXT_DOOR = landAt([SITES.exchange.x + 6, 222], 6)
export const EXCHANGE_IN = toExchange

/** From the fiber room over the corridor to the entry switch of the hall. */
const middle = (CORRIDOR[0] + CORRIDOR[1]) / 2
export const TO_ENTRY: Vec3[][][] = [[[BALANCER_AT, down(BALANCER_AT), [GATE.x, LIGHT_Y, BALANCER_AT[2]], [GATE.x, LIGHT_Y, middle], [NETWORK.x + 9, LIGHT_Y, middle], [NETWORK.x + 9, LIGHT_Y, ENTRY[2] + 1], [ENTRY[0], LIGHT_Y, ENTRY[2]], ENTRY]]]

// ---- Cameras ----

/** The phone with the city behind it. */
export const PHONE_SHOT: Shot = { low: [px - 0.5, py - 0.87, pz - 0.1], high: [px + 0.5, py + 0.77, pz + 0.1], yaw: -0.1, pitch: 0.13 }
export const OVER_PHONE: Vec3 = [px, py + 2, pz]

/** The city stands in front and the data center at the horizon. This works on wide and on narrow screens. */
export const TRIP_SHOT = wide({ low: [-985, 0, -140], high: [56, 50, 140], yaw: -1.02, pitch: 0.5, labelsAbove: true })
export const TOWER_SHOT = wide({ low: [TOWER.x - 7, TOWER.top - 22, TOWER.z - 7], high: [TOWER.x + 7, TOWER.top + 4, TOWER.z + 7], yaw: -0.5, pitch: 0.2 })
export const siteShot = (name: SiteName): Shot => {
  const { x, z } = siteAt(name)
  const half = (SITE_RACKS[name].length * 6) / 2 + 1
  return { low: [x - half, 2, z - 6], high: [x + half, 23, z + 8], yaw: 0.3, pitch: 0.36, labelsAbove: true }
}
/** Along the long route, with a hut in front and the mountains behind it. */
export const HUT_AT = onSite(HUT)
export const FIBER_SHOT = wide({ low: [HUT[0] - 22, 0, HUT[2] - 26], high: [HUT[0] + 22, 18, HUT[2] + 8], yaw: HUT_YAW, pitch: 0.24, labelsAbove: true })
/** The data center from the street side. */
export const CENTER_SHOT: Shot = { low: [west - 60, 0, BUILDING.z[0] - 150], high: [east + 60, 70, BUILDING.z[1] + 60], yaw: -0.52, pitch: 0.42, labelsAbove: true }
export const GATE_SHOT: Shot = { ...around([GATE.x, 11, gateFront], [11, 11, 2]), yaw: -0.24, pitch: 0.2, labelsAbove: true }
export const CUT_SHOT = wide({ low: [-480, 0, -220], high: [20, 60, 130], yaw: -0.5, pitch: 0.62, labelsAbove: true })
export const DOOR_SHOT = wide({ low: [-690, 0, -40], high: [-430, 40, 230], yaw: 0.5, pitch: 0.6, labelsAbove: true })
export const OVER_WEST = onSite([-205, 60, -226])
const above = (x: number, y: number, z: number): Vec3 => onSite([x, y, z])
export const OVER: Record<'home' | 'tower' | SiteName | 'fiber' | 'center', Vec3> = {
  home: above(HOME.x, HOME.height + 12, HOME.z),
  tower: above(TOWER.x, TOWER.top + 3, TOWER.z),
  carrier: above(SITES.carrier.x, 18, SITES.carrier.z),
  exchange: above(SITES.exchange.x, 18, SITES.exchange.z),
  edge: above(SITES.edge.x, 18, SITES.edge.z),
  fiber: landAt([-235, 104], 8),
  center: [(west + east) / 2, 90, -60],
}
/** The antennas and what belongs to them, for labels. */
export const TOWER_AT = {
  antennas: above(TOWER.x + 3.6, TOWER.top - 3, TOWER.z + 2),
  radios: above(TOWER.x - 1.4, TOWER.top - 12, TOWER.z + 1),
  cabinet: above(TOWER.x + 7.5, TOWER.roof + 5.4, TOWER.z + 7),
}
/** Where a label for a rack in a building goes. */
export const atRack = (name: SiteName, rack: number, y = 21.4) => front(name, rack, y)
