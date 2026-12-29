// Where everything stands on the site. 1 unit is 1 meter: x runs east, y points up and z runs south.
// The parts and their order follow NVIDIA's public example of a 250 MW site. That page gives areas and
// counts but no plan with measurements, so the positions follow its picture and the sizes fit its areas.
import type { Vec3 } from '../rack3d/vector'

export const HALLS = 4
export const BLOCKS_PER_HALL = 6
export const UNITS_PER_BLOCK = 4
export const UNITS_PER_HALL = BLOCKS_PER_HALL * UNITS_PER_BLOCK
export const UNITS = HALLS * UNITS_PER_HALL
export const RACKS_PER_UNIT = 16
export const GPUS_PER_RACK = 72
export const GPUS_PER_UNIT = RACKS_PER_UNIT * GPUS_PER_RACK
export const GPUS_PER_HALL = UNITS_PER_HALL * GPUS_PER_UNIT
export const GPUS = HALLS * GPUS_PER_HALL

/** The middle part of the building, which runs from north to south. */
export const SPINE = { x: 38, north: -112, south: 120 }
/** One wing for each hall. `near` and `far` count from the open lane between the wings. */
export const WING = { inner: 38, outer: 194, near: 9, far: 101 }
export const WALL_HEIGHT = 8
/** The parts of the spine from north to south. */
export const ROOMS = {
  loading: [-112, -84],
  coreNorth: [-84, -20],
  center: [-20, 20],
  coreSouth: [20, 84],
  offices: [84, 120],
} as const

/** Half the size of a hall, measured from its middle. */
export const HALL = { x: (WING.outer - WING.inner) / 2, z: (WING.far - WING.near) / 2 }
/** From the middle of a hall to the edges of its strips: racks, mechanical gallery, electrical gallery. */
export const STRIPS = { corridor: 2, racks: 18, mechanical: 32, electrical: 46 }
/** From the middle of a hall to its two rows of units. */
export const UNIT_ROW = (STRIPS.corridor + STRIPS.racks) / 2
export const UNIT_PITCH = 9
const BLOCK = 40
const BLOCK_PITCH = 44
/** Where the first block starts, beside the corridor to the spine. */
const FIRST_BLOCK = -HALL.x + 10

/** Halls 1 and 2 stand in the north, 3 and 4 in the south. Even numbers are in the east. */
export const hallPlace = (hall: number) => ({
  x: (hall % 2 ? -1 : 1) * (WING.inner + HALL.x),
  z: (hall <= 2 ? -1 : 1) * (WING.near + HALL.z),
  /** East is 1 and west is -1. The halls in the west are the same hall turned around. */
  side: hall % 2 ? -1 : 1,
})

/** Units 1 to 12 of a hall stand in its north row, counted from the spine outward. */
export function unitPlace(unit: number) {
  const hall = Math.ceil(unit / UNITS_PER_HALL)
  const i = (unit - 1) % UNITS_PER_HALL
  const row = i < UNITS_PER_HALL / 2 ? -1 : 1
  const { x, z, side } = hallPlace(hall)
  const along = blockStart(Math.floor((i % 12) / UNITS_PER_BLOCK)) + 2 + UNIT_PITCH * ((i % UNITS_PER_BLOCK) + 0.5)
  return { hall, row, x: x + side * along, z: z + row * UNIT_ROW, turned: row > 0 }
}
const blockStart = (k: number) => FIRST_BLOCK + BLOCK_PITCH * k

/** A block is four units with the galleries behind them. Six blocks make a hall. */
export function blockPlace(block: number) {
  const hall = Math.ceil(block / BLOCKS_PER_HALL)
  const i = (block - 1) % BLOCKS_PER_HALL
  const row = i < BLOCKS_PER_HALL / 2 ? -1 : 1
  const { x, z, side } = hallPlace(hall)
  return { hall, row, x: x + side * (blockStart(i % 3) + BLOCK / 2), z, turned: row > 0 }
}
export const blockOf = (unit: number) => Math.ceil(unit / UNITS_PER_BLOCK)
export const hallOf = (unit: number) => Math.ceil(unit / UNITS_PER_HALL)
export const unitIn = (hall: number, i: number) => (hall - 1) * UNITS_PER_HALL + i
export const unitsOf = (hall: number) => Array.from({ length: UNITS_PER_HALL }, (_, i) => unitIn(hall, i + 1))
export const blocksOf = (hall: number) =>
  Array.from({ length: BLOCKS_PER_HALL }, (_, i) => (hall - 1) * BLOCKS_PER_HALL + i + 1)

/** Inside a unit: the GPU racks stand on the gallery side, the network racks on the corridor side. */
export const GROUP_Z = 3.9
/** Half the width of the hot aisle. */
export const HOT_HALF = 0.9
export const RACK = { width: 0.6, height: 2.3, x: HOT_HALF + 0.51 }
export const CABINET = { width: 0.8, x: HOT_HALF + 0.7 }

/** A point given from the middle of a unit, moved to where the unit stands. */
export function inUnit(unit: number, [px, py, pz]: Vec3): Vec3 {
  const { x, z, turned } = unitPlace(unit)
  const side = turned ? -1 : 1
  return [x + side * px, py, z + side * pz]
}
/** Racks 1 to 8 face one cold aisle and 9 to 16 the other. */
export function rackPlace(rack: number) {
  const face = rack <= 8 ? 1 : -1
  return { face, x: face * RACK.x, z: -GROUP_Z + (((rack - 1) % 8) - 3.5) * RACK.width }
}
export function cabinetPlace(i: number) {
  const face = i < 6 ? 1 : -1
  return { face, x: face * CABINET.x, z: GROUP_Z + ((i % 6) - 2.5) * CABINET.width }
}

// ---- Outside the building ----

export const PLANT = { x: 263, halfX: 31, halfZ: 54, height: 13 }
export const COOLERS = { x: 268, halfX: 20, north: -330, south: -152 }
export const BASIN = { x: 200, halfX: 35, north: -325, south: -180 }
export const SWITCHGEAR = { halfX: 24, north: -214, south: -174, height: 9 }
export const SUBSTATION = { halfX: 126, north: -332, south: -240 }
export const YARD = { north: -224, south: -164 }
/** The site is 157 acres. */
export const SITE = { halfX: 400, north: -400, south: 394 }
/** The four transformers from the grid stand north of the four main switchgears. */
export const transformerX = (n: number) => (n - 2.5) * 52
export const switchgearX = (n: number) => (n - 2.5) * 11
export const GENERATORS = 10
export const generatorPlace = (n: number) => {
  const side = n <= GENERATORS / 2 ? -1 : 1
  return { x: side * (34 + ((n - 1) % 5) * 6.4), z: (YARD.north + YARD.south) / 2 }
}

// ---- Names ----

export type ThingKind =
  | 'site' | 'building' | 'hall' | 'unit' | 'block' | 'spine' | 'core' | 'substation' | 'switchgear' | 'battery'
  | 'generators' | 'plant' | 'coolers' | 'basin' | 'offices' | 'loading'
/** Something a visitor can look at. `n` counts from 1 for each kind. */
export type Thing = { kind: ThingKind; n: number }
export const keyOf = ({ kind, n }: Thing) => `${kind} ${n}`

const SINGLE: Partial<Record<ThingKind, string>> = {
  site: 'The site',
  building: 'The building',
  spine: 'Network spine',
  substation: 'Substation',
  switchgear: 'Main switchgear building',
  battery: 'Battery containers',
  generators: 'Standby generators',
  offices: 'Entrance and operations center',
  loading: 'Loading docks',
}
const end = (n: number) => (n === 1 ? 'west' : 'east')

export function thingName({ kind, n }: Thing) {
  switch (kind) {
    case 'hall':
      return `Hall ${n}`
    case 'unit':
      return `Unit ${n} in hall ${hallOf(n)}`
    case 'block':
      return `Power and cooling rooms of block ${n}`
    case 'core':
      return `Network core ${n === 1 ? 'north' : 'south'}`
    case 'plant':
      return `Cooling plant ${end(n)}`
    case 'coolers':
      return `Dry coolers ${end(n)}`
    case 'basin':
      return `Rainwater basin ${end(n)}`
    default:
      return SINGLE[kind] ?? kind
  }
}
