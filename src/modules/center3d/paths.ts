// The lines that light follows across the site: fiber, power and water.
import type { Vec3 } from '../rack3d/vector'
import {
  COOLERS,
  HALL,
  PLANT,
  SITE,
  SPINE,
  STRIPS,
  UNITS_PER_BLOCK,
  UNIT_PITCH,
  WING,
  blockOf,
  blockPlace,
  cabinetPlace,
  generatorPlace,
  hallOf,
  hallPlace,
  inUnit,
  rackPlace,
  switchgearX,
  transformerX,
  unitPlace,
} from './layout'
import { BOARD_Z, MAIN, PUMP_X, PUMP_Z, SWITCHBOARD, TRANSFORMER_X, TRANSFORMER_Z } from './shapes/block'
import { CENTER_ROWS } from './shapes/building'
import { OVER } from './shapes/unit'
import { BRIDGE_X, BUS, CHILLER_Z, COOLER_COLUMNS, LINES_X, PYLON_Z, coolerZ, TRANSFORMER_Z as GRID_Z } from './shapes/yard'

export const back = (path: Vec3[]) => [...path].reverse()
export const lengthOf = (path: Vec3[]) =>
  path.reduce((sum, [x, y, z], i) => {
    if (!i) return 0
    const [a, b, c] = path[i - 1]
    return sum + Math.hypot(x - a, y - b, z - c)
  }, 0)

// ---- Fiber ----

const TRAY_Y = OVER.tray + 0.42
const ROUTE_Y = 4.75
/** Where the fiber route runs beside the spine. */
const SPINE_X = 24

/** From the front of a rack into the tray, along it and down to a network rack. */
export function rackToLeaf(unit: number, rack: number, cabinet: number, y = 1.3): Vec3[] {
  const from = rackPlace(rack)
  const to = cabinetPlace(cabinet)
  const f = from.face
  const points: Vec3[] = [
    [f * 2.02, y, from.z],
    [f * 2.06, TRAY_Y, from.z],
    [f * 1.85, TRAY_Y, from.z + 0.3],
    [to.face * 1.85, TRAY_Y, to.z],
    [to.face * 2.4, TRAY_Y, to.z],
    [to.face * 2.36, 1.6, to.z],
  ]
  return points.map((point) => inUnit(unit, point))
}

/** From a network rack over the hall's fiber route to a switch rack in the spine. */
export function leafToSpine(unit: number, lane: number, cabinet = lane % 3): Vec3[] {
  const { row } = unitPlace(unit)
  const hall = hallOf(unit)
  const { z: hallZ, side } = hallPlace(hall)
  const { face, z } = cabinetPlace(cabinet)
  const shift = (lane % 4) * 0.16 - 0.24
  const [, , edge] = inUnit(unit, [0, 0, 8.7])
  const [trayX] = inUnit(unit, [face * 1.85 + shift * 0.5, 0, 0])
  const along = hallZ + row * 0.7 + shift
  const center = CENTER_ROWS[(hall <= 2 ? 0 : 2) + (unit % 2)]
  const rackX = side * (5 + ((unit * 7 + lane * 3) % 18))
  const front = center + (lane % 2 ? 2.35 : -2.35)
  return [
    inUnit(unit, [face * 2.36, 1.6, z]),
    inUnit(unit, [face * 2.4, TRAY_Y, z]),
    inUnit(unit, [face * 1.85 + shift * 0.5, TRAY_Y, z + 0.3]),
    [trayX, TRAY_Y, edge],
    [trayX, ROUTE_Y, along],
    [side * SPINE_X + shift, ROUTE_Y, along],
    [side * SPINE_X + shift, ROUTE_Y, front],
    [rackX, ROUTE_Y, front],
    [rackX, 1.8, front],
  ]
}

/** The two ways into the building for outside fibers. 1 comes from the north and 2 from the south. */
export function carrierPath(way: 1 | 2): Vec3[] {
  const y = 0.7
  if (way === 1) {
    return [[-150, y, SITE.north], [-150, y, -138], [-216, y, -138], [-216, y, -3], [-SPINE.x, y, -3], [-33, y, -3], [-33, y, -28]]
  }
  return [[5, y, SITE.south], [5, y, 239], [216, y, 239], [216, y, 3], [SPINE.x, y, 3], [33, y, 3], [33, y, 28]]
}

/** From the fiber entrance to the switches of the tenant network in the same core. */
export function entranceToCore(way: 1 | 2): Vec3[] {
  const s = way === 1 ? -1 : 1
  return [
    [s * 33, 0.7, s * 28],
    [s * 33, ROUTE_Y, s * 28],
    [s * SPINE_X, ROUTE_Y, s * 32.6],
    [s * 6, ROUTE_Y, s * 32.6],
    [s * 6, 1.6, s * 32.6],
  ]
}

/** From the tenant network in a core to one unit and down to its Ethernet rack. */
export function coreToUnit(way: 1 | 2, unit: number): Vec3[] {
  const s = way === 1 ? -1 : 1
  const { row } = unitPlace(unit)
  const { z: hallZ, side } = hallPlace(hallOf(unit))
  const { face, z } = cabinetPlace(3)
  const [trayX, , edge] = inUnit(unit, [face * 1.85, 0, 8.7])
  const along = hallZ + row * 0.7
  return [
    [s * 6, 1.6, s * 32.6],
    [s * 6, ROUTE_Y, s * 32.6],
    [side * SPINE_X, ROUTE_Y, s * 32.6],
    [side * SPINE_X, ROUTE_Y, along],
    [trayX, ROUTE_Y, along],
    [trayX, TRAY_Y, edge],
    inUnit(unit, [face * 1.85, TRAY_Y, z]),
    inUnit(unit, [face * 2.4, TRAY_Y, z]),
    inUnit(unit, [face * 2.36, 1.6, z]),
  ]
}

/** From a network rack to the storage racks in the north core. */
export function unitToStorage(unit: number, lane: number): Vec3[] {
  const { row } = unitPlace(unit)
  const { z: hallZ, side } = hallPlace(hallOf(unit))
  const { face, z } = cabinetPlace(3)
  const [trayX, , edge] = inUnit(unit, [face * 1.85, 0, 8.7])
  const along = hallZ + row * 0.7
  const rowZ = -(48 + lane * 9) + 2.35
  const x = side * (3 + lane * 3)
  return [
    inUnit(unit, [face * 2.36, 1.6, z]),
    inUnit(unit, [face * 2.4, TRAY_Y, z]),
    inUnit(unit, [face * 1.85, TRAY_Y, z + 0.3]),
    [trayX, TRAY_Y, edge],
    [trayX, ROUTE_Y, along],
    [side * SPINE_X, ROUTE_Y, along],
    [side * SPINE_X, ROUTE_Y, rowZ],
    [x, ROUTE_Y, rowZ],
    [x, 1.8, rowZ],
  ]
}

// ---- Power ----

/** From the power lines to one of the four grid transformers. */
export function gridToTransformer(n: number, wire = 0): Vec3[] {
  const line = LINES_X[n <= 2 ? 0 : 1] + wire * 7
  const x = transformerX(n) + wire * 2.6
  const z = BUS.z + wire * 3.5
  const [a, b] = PYLON_Z
  return [
    [line, 27, a],
    [line, 25, (a + b) / 2],
    [line, 27, b],
    [LINES_X[n <= 2 ? 0 : 1] + wire * 4.2, BUS.y + 1.5, BUS.z - 10],
    [LINES_X[n <= 2 ? 0 : 1] + wire * 4.2, BUS.y, z],
    [x, BUS.y, z],
    [x, BUS.y, GRID_Z - 9],
    [x, 7.6, GRID_Z - 1],
    [x, 5, GRID_Z - 1],
  ]
}

/** From a grid transformer to its main switchgear. */
export function transformerToSwitchgear(n: number): Vec3[] {
  const x = switchgearX(n)
  return [
    [transformerX(n), 3, GRID_Z],
    [transformerX(n), 0.7, GRID_Z + 8],
    [transformerX(n), 0.7, -236],
    [x, 0.7, -228],
    [x, 0.7, -212],
    [x, 4.1, -208],
    [x, 4.1, -180],
  ]
}

const LOOP_Z = SWITCHBOARD.z + 2.2
/**
 * The 34.5 kV loop of a hall: from one main switchgear past its six switchboards and on to another
 * switchgear. The halls in the south are reached around the end of the building.
 */
export function loopPath(hall: number): { out: Vec3[]; along: Vec3[]; home: Vec3[] } {
  const { x: hallX, z: hallZ, side } = hallPlace(hall)
  const [from, to] = [switchgearX(hall), switchgearX(partnerOf(hall))]
  const y = 0.8
  const near = hallX - side * (HALL.x - 5)
  const far = hallX + side * (HALL.x - 14)
  const [north, south] = [hallZ + LOOP_Z, hallZ - LOOP_Z]
  const street = -156 - hall * 1.2
  if (hall <= 2) {
    return {
      out: [[from, 4.1, -180], [from, y, -172], [from, y, street], [near, y, street], [near, y, north]],
      along: [[near, y, north], [far, y, north], [far, y, south], [near, y, south]],
      home: [[near, y, south], [near - side * 2.4, y, south], [near - side * 2.4, y, street - 3], [to, y, street - 3], [to, y, -172], [to, 4.1, -180]],
    }
  }
  const outside = side * (WING.outer + 7)
  return {
    out: [[from, 4.1, -180], [from, y, -172], [from, y, street], [outside, y, street], [outside, y, north], [far, y, north]],
    along: [[far, y, north], [near, y, north], [near, y, south], [far, y, south]],
    home: [[far, y, south], [outside - side * 2, y, south], [outside - side * 2, y, street - 3], [to, y, street - 3], [to, y, -172], [to, 4.1, -180]],
  }
}
/** The other end of a hall's loop. It stays open while the first end works. */
export const partnerOf = (hall: number) => (hall % 4) + 1

/** A point of a block, given with its outer wall in the north. */
export function inBlock(block: number, [px, py, pz]: Vec3): Vec3 {
  const { x, z, turned } = blockPlace(block)
  const side = turned ? -1 : 1
  return [x + side * px, py, z + side * pz]
}

/** From the loop through a block's switchboard and one transformer to its low voltage board. */
export function loopToBoard(block: number, k: number): Vec3[] {
  const x = TRANSFORMER_X[k]
  const points: Vec3[] = [
    [SWITCHBOARD.x, 0.8, LOOP_Z],
    [SWITCHBOARD.x, 3.4, SWITCHBOARD.z],
    [x, 3.4, TRANSFORMER_Z],
    [x, 3.1, TRANSFORMER_Z + 1.4],
    [x, 3.1, BOARD_Z],
  ]
  return points.map((point) => inBlock(block, point))
}

/** The place of a unit among the four of its block, along the block. */
const alongBlock = (unit: number) => (((unit - 1) % UNITS_PER_BLOCK) - 1.5) * UNIT_PITCH
/** A point given in a unit, turned into the block that holds it. */
const unitX = (unit: number, x: number) => {
  const place = unitPlace(unit)
  // Blocks in the west and in the south count their units the other way.
  const mirrored = place.turned !== (hallPlace(place.hall).side < 0)
  return (mirrored ? -1 : 1) * alongBlock(unit) + x
}

/** From a low voltage board over the busway to one rack. */
export function boardToRack(unit: number, rack: number, k: number): Vec3[] {
  const { face, z } = rackPlace(rack)
  const x = unitX(unit, face * 1.6)
  const unitZ = -(STRIPS.racks + STRIPS.corridor) / 2
  const points: Vec3[] = [
    [TRANSFORMER_X[k], 3.1, BOARD_Z],
    [TRANSFORMER_X[k], 4.05, BOARD_Z + 0.6],
    [TRANSFORMER_X[k], 4.05, -19],
    [x, 4.05, -19],
    [x, 3.3, -18.4],
    [x, 3.3, unitZ + z],
    [x, 2.4, unitZ + z],
  ]
  return points.map((point) => inBlock(blockOf(unit), point))
}

export function generatorToBus(n: number): Vec3[] {
  const { x, z } = generatorPlace(n)
  return [[x, 5.4, z + 5], [x, 5.4, z - 9], [x, 0.7, z - 12], [x, 0.7, -231], [switchgearX(n <= 5 ? 2 : 3), 0.7, -231], [switchgearX(n <= 5 ? 2 : 3), 0.7, -212], [switchgearX(n <= 5 ? 2 : 3), 4.1, -206]]
}

export function batteryToBus(side: number, column: number): Vec3[] {
  const x = side * (74 + column * 11)
  const to = side < 0 ? switchgearX(1) : switchgearX(4)
  return [[x, 3.4, -168], [x, 3.4, -224], [x, 0.7, -228], [x, 0.7, -233], [to, 0.7, -233], [to, 0.7, -212], [to, 4.1, -206]]
}

/** From the main switchgears to the network core. */
export const coreFeed = (n: number): Vec3[] => [
  [switchgearX(n), 4.1, -180],
  [switchgearX(n), 0.8, -172],
  [switchgearX(n), 0.8, SPINE.north + 3],
  [(n - 2.5) * 14, 3.4, SPINE.north + 8],
  [(n - 2.5) * 14, 3.4, -80],
]

// ---- Heat ----

/** From one rack to a coolant unit, with the warm liquid. The way back is the same with the cold pipe. */
export function rackToPump(unit: number, rack: number, pump: number, isCold = false): Vec3[] {
  const { face, z } = rackPlace(rack)
  const side = isCold ? -1 : 1
  const pipe = unitX(unit, side * 0.45)
  const unitZ = -(STRIPS.racks + STRIPS.corridor) / 2
  const lane = -23.6 - side * 0.35
  const points: Vec3[] = [
    [unitX(unit, face * 0.92), 1.2, unitZ + z],
    [unitX(unit, face * 0.86), 2.55, unitZ + z],
    [pipe, 2.9, unitZ + z],
    [pipe, OVER.pipe + 0.24, unitZ + z],
    [pipe, OVER.pipe + 0.24, -18.6],
    [pipe, 4.35, -19.4],
    [pipe, 4.35, lane],
    [PUMP_X[pump], 4.35, lane],
    [PUMP_X[pump] + side * 0.7, 2.6, PUMP_Z + 0.6],
  ]
  return points.map((point) => inBlock(blockOf(unit), point))
}

/** From a coolant unit through the hall and over the bridge to the plant. */
export function pumpToPlant(block: number, pump: number, isCold = false): Vec3[] {
  const { hall } = blockPlace(block)
  const { side } = hallPlace(hall)
  const y = (isCold ? MAIN.supply : MAIN.back) + 0.55
  const shift = isCold ? -0.7 : 0.7
  const from = inBlock(block, [PUMP_X[pump] + shift, 2.6, PUMP_Z])
  const up = inBlock(block, [PUMP_X[pump] + shift, y, PUMP_Z])
  const main = inBlock(block, [PUMP_X[pump] + shift, y, MAIN.z])
  const bridge = side * BRIDGE_X + (isCold ? -1.1 : 1.1)
  const turn = Math.sign(main[2]) * 25.4
  return [from, up, main, [bridge, y + 0.2, main[2]], [bridge, y + 0.2, turn], [side * (PLANT.x - PLANT.halfX + 1), y + 0.2, turn]]
}

/** Through the plant, past one chiller, to the pipes of the dry coolers. */
export function throughPlant(side: number, from: number, isCold = false): Vec3[] {
  const x = side * PLANT.x + (isCold ? -3.4 : 3.4)
  const y = isCold ? 8.3 : 9.7
  const column = COOLER_COLUMNS[isCold ? 2 : 1] + (isCold ? 4.9 : -4.9)
  return [
    [side * (PLANT.x - PLANT.halfX + 1), (isCold ? MAIN.supply : MAIN.back) + 0.75, Math.sign(from) * 25.4],
    [x, y, Math.sign(from) * 25.4],
    [x, y, CHILLER_Z[1]],
    [x, y, -PLANT.halfZ + 3],
    [side * COOLERS.x + column, 2, -PLANT.halfZ - 1],
    [side * COOLERS.x + column, 2, COOLERS.south],
  ]
}

/** Along the row of dry coolers and into one of them. */
export function toCooler(side: number, column: number, row: number, isCold = false): Vec3[] {
  const pipe = COOLER_COLUMNS[isCold ? 2 : 1] + (isCold ? 4.9 : -4.9)
  const x = side * COOLERS.x
  const z = coolerZ(row)
  return [
    [x + pipe, 2, COOLERS.south],
    [x + pipe, 2, z],
    [x + COOLER_COLUMNS[column], 2, z],
    [x + COOLER_COLUMNS[column], 4.4, z],
  ]
}

/** Warm air above a dry cooler. */
export function plume(side: number, column: number, row: number): Vec3[] {
  const x = side * COOLERS.x + COOLER_COLUMNS[column]
  const z = coolerZ(row)
  return [[x, 4.6, z], [x, 14, z], [x + 3, 26, z + 2]]
}

/** The longest way from a leaf switch to the spine in this model, in meters. */
export const LONGEST_LINK = Math.round(
  Math.max(...Array.from({ length: 96 }, (_, i) => Math.max(...[0, 1, 2].map((lane) => lengthOf(leafToSpine(i + 1, lane)))))),
)
