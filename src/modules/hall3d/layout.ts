// Where everything stands in the hall. 1 unit is 100 mm: x runs along the rows, y points up and z
// runs across the pods. The order of the racks follows Schneider Electric's floor plan for GB200.
// Distances are read from that drawing and scaled to the 510 square meters the document gives.
import { UNIT } from '../rack3d/layout'
import type { Vec3 } from '../rack3d/vector'

/** The middle of each pod. A pod is two rows with one hot aisle between them. */
export const POD_Z = [-62, 0, 62]
/** Half of the 2 m wide hot aisle. */
export const HOT_HALF = 10
/** From the middle of a pod to the middle of its rows. */
const ROW_Z = 16
/** GPU racks are less deep than the others, so they move forward to line up at the front. */
const GPU_FORWARD = 1
export const ROW_END = 62
export const WALL_X = 96
export const WALL_Z = 133
/** The outer walls of the two galleries behind the fan walls. */
export const GALLERY_X = 126
/** The outer wall of the corridor with the coolant distribution units. */
export const CORRIDOR_X = 152
export const CEILING = 45
export const RACK_HEIGHT = 23

export const ROWS = 6
export const GPU_RACKS = 48
export const GPUS_PER_RACK = 72
export const CDUS = 9
export const FAN_WALLS = 6

export type SupportKind = 'storage' | 'ethernet' | 'spine' | 'leaf' | 'core' | 'control' | 'management'
export type MachineKind = 'gpu' | 'support' | 'empty' | 'cdu' | 'fan'
/** One thing that stands on the floor. `n` counts from 1 for each kind. */
export type Machine = { kind: MachineKind; n: number }
export type Place = Machine & {
  row: number
  /** From the left, seen from the front of the row. */
  position: number
  x: number
  z: number
  /** The odd rows face the other way. */
  turned: boolean
  support?: SupportKind
}

/** The 18 positions of a row from the left: what stands there and its middle. */
const POSITIONS: { x: number; support?: SupportKind; kind: 'gpu' | 'support' | 'empty' }[] = [
  { x: -58, kind: 'support', support: 'storage' },
  { x: -50, kind: 'support', support: 'ethernet' },
  { x: -42, kind: 'support', support: 'spine' },
  { x: -34, kind: 'support', support: 'leaf' },
  { x: -27, kind: 'empty' },
  ...[-21, -15, -9, -3, 3, 9, 15, 21].map((x) => ({ x, kind: 'gpu' as const })),
  { x: 27, kind: 'empty' },
  { x: 34, kind: 'support', support: 'leaf' },
  { x: 42, kind: 'support', support: 'core' },
  { x: 50, kind: 'support', support: 'control' },
  { x: 58, kind: 'support', support: 'management' },
]

export const podOf = (row: number) => Math.ceil(row / 2)
/** The middle of a row, from the front to the rear of its racks. */
export const rowZ = (row: number) => POD_Z[podOf(row) - 1] + (row % 2 ? -ROW_Z : ROW_Z)

/** All 108 rack positions, row by row. */
export const PLACES: Place[] = []
const counts = { gpu: 0, support: 0, empty: 0 }
for (let row = 1; row <= ROWS; row += 1) {
  const turned = row % 2 === 1
  const side = turned ? -1 : 1
  POSITIONS.forEach(({ x, kind, support }, i) => {
    counts[kind] += 1
    const forward = kind === 'gpu' ? GPU_FORWARD : 0
    PLACES.push({
      kind,
      n: counts[kind],
      row,
      position: i + 1,
      x: side * x,
      z: rowZ(row) + side * forward,
      turned,
      support,
    })
  })
}

export function placeOf(kind: 'gpu' | 'support' | 'empty', n: number) {
  const found = PLACES.find((place) => place.kind === kind && place.n === n)
  if (!found) throw new Error(`There is no ${kind} rack ${n}`)
  return found
}

/** The first rack of this support kind in a row. */
export function supportIn(row: number, support: SupportKind, last = false) {
  const found = PLACES.filter((place) => place.row === row && place.support === support)
  return found[last ? found.length - 1 : 0]
}

/** A point given from the middle of a rack, moved to where the rack stands. */
export function inHall({ x, z, turned }: Pick<Place, 'x' | 'z' | 'turned'>, [px, py, pz]: Vec3): Vec3 {
  const side = turned ? -1 : 1
  return [x + side * px, py, z + side * pz]
}

export const rackIn = (row: number, rack: number) => (row - 1) * 8 + rack
/** The row and the place among its eight GPU racks. */
export const rowAndRack = (n: number) => ({ row: Math.ceil(n / 8), rack: ((n - 1) % 8) + 1 })

/** Three units for each pod, in their own corridor. */
export const CDU_X = 134
export const cduZ = (n: number) => POD_Z[Math.ceil(n / 3) - 1] + (((n - 1) % 3) - 1) * 18.4
export const podOfCdu = (n: number) => Math.ceil(n / 3)
/** Fan walls 1 to 3 stand at the far end from the coolant units, 4 to 6 on their side. */
export const fanPlace = (n: number) => ({ x: n <= 3 ? -WALL_X : WALL_X, z: POD_Z[(n - 1) % 3] })

/** The bottom of a rack unit in a support rack, counted from the bottom. */
export const unitY = (unit: number) => 1.1 + unit * UNIT

/** What sits in each kind of support rack: the drawing, its height in rack units and where. */
export type Device = { art: string; units: number; at: number; name: string }
const stack = (art: string, name: string, units: number, first: number, count: number, step: number): Device[] =>
  Array.from({ length: count }, (_, i) => ({ art, name, units, at: first + i * step }))

export const DEVICES: Record<SupportKind, Device[]> = {
  storage: stack('storageNode', 'Storage server', 2, 6, 14, 2.5),
  ethernet: [
    ...stack('ethernetSwitch', 'Ethernet switch', 2, 26, 5, 3.5),
    ...stack('storageNode', 'Storage server', 2, 4, 5, 2.5),
  ],
  spine: stack('fabricSwitch', 'InfiniBand spine switch', 1, 14, 12, 2),
  leaf: stack('fabricSwitch', 'InfiniBand leaf switch', 1, 9, 16, 2),
  core: [
    ...stack('fabricSwitch', 'InfiniBand spine switch', 1, 22, 12, 2),
    ...stack('fabricSwitch', 'InfiniBand core switch', 1, 3, 9, 2),
  ],
  control: [
    ...stack('ethernetSwitch', 'Ethernet switch', 2, 34, 3, 3.5),
    ...stack('controlSwitch', 'Management network switch', 1, 18, 8, 1.75),
  ],
  management: stack('server', 'Management server', 1, 12, 13, 2),
}

/** The four leaf switches of a GPU rack, one for each rail. Racks 1 to 4 use the left leaf rack. */
export function leafAt(rack: number, rail: number): { place: Place; y: number } {
  const { row, rack: k } = rowAndRack(rack)
  const place = supportIn(row, 'leaf', k > 4)
  const device = DEVICES.leaf[((k - 1) % 4) * 4 + rail]
  return { place, y: unitY(device.at + 0.5) }
}

/** One of the six spine switches of a rail. Rails 0 and 1 use the left spine rack. */
export function spineAt(row: number, rail: number, spine: number): { place: Place; y: number } {
  const isLeft = rail < 2
  const place = supportIn(row, isLeft ? 'spine' : 'core')
  const list = isLeft ? DEVICES.spine : DEVICES.core
  return { place, y: unitY(list[(rail % 2) * 6 + spine].at + 0.5) }
}
export const coreAt = (row: number, core: number) => ({
  place: supportIn(row, 'core'),
  y: unitY(DEVICES.core[12 + core].at + 0.5),
})

/** The name the scene and the plans use for one machine. */
export const keyOf = ({ kind, n }: Machine) => `${kind} ${n}`

const SUPPORT_NAMES: Record<SupportKind, string> = {
  storage: 'storage rack',
  ethernet: 'storage and Ethernet rack',
  spine: 'InfiniBand spine rack',
  leaf: 'InfiniBand leaf rack',
  core: 'InfiniBand spine and core rack',
  control: 'Ethernet and management network rack',
  management: 'management server rack',
}
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

export function machineName({ kind, n }: Machine) {
  switch (kind) {
    case 'gpu': {
      const { row, rack } = rowAndRack(n)
      return `GPU rack ${rack} in row ${row}`
    }
    case 'support': {
      const { support, row } = placeOf('support', n)
      return `${support ? capital(SUPPORT_NAMES[support]) : 'Rack'} in row ${row}`
    }
    case 'empty':
      return `Empty rack in row ${placeOf('empty', n).row}`
    case 'cdu':
      return `Coolant unit ${((n - 1) % 3) + 1} of pod ${podOfCdu(n)}`
    case 'fan':
      return `Fan wall ${n}`
  }
}
