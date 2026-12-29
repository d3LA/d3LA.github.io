// The lines that light follows through the hall: power, liquid, air and data.
import { LAYOUTS, SLIDE, TRAY_Z, slotOf } from '../rack3d/layout'
import type { Vec3 } from '../rack3d/vector'
import {
  CDU_X,
  CEILING,
  DEVICES,
  HOT_HALF,
  POD_Z,
  WALL_Z,
  cduZ,
  coreAt,
  fanPlace,
  inHall,
  leafAt,
  placeOf,
  podOf,
  rowAndRack,
  rowZ,
  spineAt,
  supportIn,
  unitY,
  type Place,
} from './layout'
import {
  BUSWAYS,
  CROSS_X,
  CROSS_Y,
  FEEDER,
  FEED_X,
  HEADER,
  MAINS,
  PIPES,
  TRAY,
  feederX,
  hosePath,
} from './shapes/overhead'

type Spot = {
  place: Place
  y: number
  /** Across the front of the rack. */
  x?: number
  /** The way from an open tray back to the front of the rack. */
  lead?: Vec3[]
}

const sideOf = (row: number) => (row % 2 ? -1 : 1)
/** The height of the lane light uses in the fiber tray. */
const FIBER_Y = TRAY.y + 0.9
const fiberZ = (row: number, lane: number) => rowZ(row) + sideOf(row) * (TRAY.z - 1.4 + lane * 0.7)

/** From the front of one device, up into the fiber tray and down to another device. */
export function fiberPath(from: Spot, to: Spot, lane = 0): Vec3[] {
  const start = drop(from, lane)
  const end = drop(to, lane)
  if (from.place.row === to.place.row) return [...start, ...end.reverse()]
  // The other row of the pod is across the hot aisle.
  const x = nearestCross(from.place.x) + (lane - 1.5) * 0.5
  const [a, b] = [fiberZ(from.place.row, lane), fiberZ(to.place.row, lane)]
  const high = CROSS_Y + 1.2
  return [...start, [x, FIBER_Y, a], [x, high, a], [x, high, b], [x, FIBER_Y, b], ...end.reverse()]
}

const nearestCross = (x: number) => CROSS_X.reduce((a, b) => (Math.abs(a - x) < Math.abs(b - x) ? a : b))

function drop({ place, y, x = 0, lead }: Spot, lane: number): Vec3[] {
  const out = TRAY.z + 2 + lane * 0.22
  // GPU racks are narrower, so their fibers come down closer to the middle.
  const side = place.kind === 'gpu' ? 2.45 : 3.1
  const forward = place.kind === 'gpu' ? -1 : 0
  return [
    ...(lead ?? [inHall(place, [x, y, 4.6]), inHall(place, [x, y, out + 0.5])]),
    inHall(place, [side, y, out + 0.5]),
    inHall(place, [side, FIBER_Y, out + forward + 0.5]),
    [inHall(place, [side, 0, 0])[0], FIBER_Y, fiberZ(place.row, lane)],
  ]
}

export const deviceAt = (place: Place, index: number): Spot => ({
  place,
  y: unitY((place.support ? DEVICES[place.support][index].at : 20) + 0.5),
})

/** The front of a compute tray in a GPU rack. */
export function trayFront(rack: number, tray: number, x = 1.2): Spot {
  return { place: placeOf('gpu', rack), y: slotOf(LAYOUTS.nvl72, 'compute', tray).y + 0.2, x }
}

/** The front of a compute tray that is pulled out. The fiber runs back along its side. */
export function openTrayFront(rack: number, tray: number, x: number, lane = 0): Spot {
  const place = placeOf('gpu', rack)
  const y = slotOf(LAYOUTS.nvl72, 'compute', tray).y + 0.32
  const front = TRAY_Z + SLIDE + 0.25
  const aside = 2.9 + lane * 0.16
  const lead: Vec3[] = [
    [x, y, front],
    [x, y, front + 0.9 + lane * 0.16],
    [aside, y, front + 0.9 + lane * 0.16],
    [aside, y, TRAY.z + 2.9 + lane * 0.22],
  ]
  return { place, y: y + 0.6, lead: lead.map((point) => inHall(place, point)) }
}

/** From the core switches down to one tray in every rack of the pod, in three stages. */
export function toEveryRack(row: number): Vec3[][][] {
  const rails = [0, 1, 2, 3]
  const rows = [row, row - 1]
  const racks = rows.flatMap((n) => Array.from({ length: 8 }, (_, i) => (n - 1) * 8 + i + 1))
  return [
    rows.flatMap((n) => rails.map((rail) => fiberPath(coreAt(row - 1, rail * 2), spineAt(n, rail, rail), rail))),
    racks.flatMap((rack) =>
      rails.map((rail) => fiberPath(spineAt(rowAndRack(rack).row, rail, rail), leafAt(rack, rail), rail))),
    racks.flatMap((rack) =>
      rails.map((rail) => fiberPath(leafAt(rack, rail), trayFront(rack, 6 + rail * 3, -1.6 + rail * 0.35), rail))),
  ]
}

/** From a tray over Ethernet to the storage racks of its row, in two stages. */
export function toStorage(rack: number, start: Spot): Vec3[][][] {
  const { row } = rowAndRack(rack)
  const [ethernet, storage] = [supportIn(row, 'ethernet'), supportIn(row, 'storage')]
  return [
    [fiberPath(start, deviceAt(ethernet, 0), 0)],
    [2, 6, 10].map((node, i) => fiberPath(deviceAt(ethernet, i + 1), deviceAt(storage, node), i + 1)),
  ]
}

/** From the wall of the hall to the Ethernet switches of a row. */
export function fromOutside(row: number): Vec3[] {
  const switches = deviceAt(supportIn(row, 'control'), 0)
  const end = drop(switches, 1).reverse()
  const x = 84
  return [[x, 38, WALL_Z], [x, 38, end[0][2]], [x, FIBER_Y, end[0][2]], ...end]
}

/** Power for one rack: from the wall, over a busway and down through its tap-off box. */
export function powerPath(place: Place, busway: number, shift = 0): Vec3[] {
  const { z, y } = BUSWAYS[busway]
  const side = sideOf(place.row)
  const at = rowZ(place.row) + side * z
  const x = place.x + side * (busway % 2 ? 1.35 : -1.35) + shift
  const back = rowZ(place.row) + side * -5.6
  return [
    [feederX(busway), FEEDER.y + 0.9, FEEDER.z0],
    [feederX(busway), FEEDER.y + 0.9, at],
    [FEED_X, y + 1.2, at],
    [x, y + 1.2, at],
    [x, y - 2.6, at + side * 0.9],
    [x, 25.4, back],
    [x, 20, back],
  ]
}

/** Coolant from one unit through a rack and back. */
export function coolantPaths(rack: number, unit: number): { cold: Vec3[]; hot: Vec3[] } {
  const place = placeOf('gpu', rack)
  const pod = podOf(place.row)
  const middle = POD_Z[pod - 1]
  const row = sideOf(place.row)
  const pipe = (side: number, high: number): Vec3[] => {
    const at = place.x + row * side * 2.14
    const z = cduZ(unit) + side * 2.6
    const hose = hosePath(at, side, row).map(([x, y, dz]) => [x, y, middle + dz] as Vec3)
    return [
      [CDU_X - 2, 21.8, z],
      [CDU_X - 2, high, z],
      [HEADER.x, high, z],
      [HEADER.x, high, middle + side * PIPES.z],
      [HEADER.x, PIPES.y, middle + side * PIPES.z],
      [at, PIPES.y, middle + side * PIPES.z],
      ...hose.slice(1),
      [at, 8, middle + row * (HOT_HALF + 2.75)],
    ]
  }
  return { cold: pipe(-1, HEADER.supplyY), hot: pipe(1, HEADER.backY).reverse() }
}

/** Water between a coolant unit and the chillers outside. */
export function chillerPaths(unit: number): { cold: Vec3[]; hot: Vec3[] } {
  const pipe = (side: number, high: number): Vec3[] => {
    const z = cduZ(unit) + side * 2.6
    return [
      [MAINS.x, high, WALL_Z],
      [MAINS.x, high, z],
      [CDU_X + 2, high, z],
      [CDU_X + 2, 21.8, z],
    ]
  }
  return { cold: pipe(-1, MAINS.supplyY), hot: pipe(1, MAINS.backY).reverse() }
}

/** Air from a fan wall to the front of a rack, through it, up the hot aisle and back over the ceiling. */
export function airPaths(fan: number, place: Place, lane = 0): { cold: Vec3[]; hot: Vec3[] } {
  const { x: from, z: fanZ } = fanPlace(fan)
  const side = sideOf(place.row)
  const inward = from < 0 ? 1 : -1
  const y = 6 + lane * 6
  const aisle = rowZ(place.row) + side * (12 + lane * 1.2)
  const middle = POD_Z[podOf(place.row) - 1]
  const cold: Vec3[] = [
    [from + inward * 1.5, y + 2, fanZ + (aisle > fanZ ? 8 : -8)],
    [from + inward * 14, y + 1, (fanZ + aisle) / 2],
    [from + inward * 28, y, aisle],
    [place.x, y, aisle],
    [place.x, y, rowZ(place.row) + side * 5.6],
  ]
  const top = CEILING + 5
  const gallery = from - inward * 14
  const hot: Vec3[] = [
    [place.x, y, rowZ(place.row) - side * 7],
    [place.x, y + 1, middle + side * 4],
    [place.x, top, middle + side * 2],
    [gallery, top, fanZ],
    [gallery, 31, fanZ],
  ]
  return { cold, hot }
}

/** The management network: from a rack to the 1 Gb/s switches of its row. */
export function managementPath(place: Place, lane = 0): Vec3[] {
  const control = supportIn(place.row, 'control')
  const height = place.kind === 'gpu' ? slotOf(LAYOUTS.nvl72, 'management', 1).y + 0.2 : 20
  return fiberPath({ place, y: height, x: 1.6 }, deviceAt(control, 3 + (lane % 8)), lane % 4)
}

/** The middle of the coolant unit's row of pipes, for a label. */
export const unitTop = (n: number): Vec3 => [CDU_X, 22, cduZ(n)]
export const podUnits = (pod: number) => [1, 2, 3].map((k) => (pod - 1) * 3 + k)
