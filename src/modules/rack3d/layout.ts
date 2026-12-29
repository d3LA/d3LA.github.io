// Where everything sits. 1 unit is 100 mm: x points right, y points up and z points to the front.
// The order of the trays follows NVIDIA's DGX GB200 guide and Meta's Catalina slides. The numbers
// are this page's own.
import { CATALINA } from './catalina/layout'
import type { Vec3 } from './vector'

/** One NVL72 rack, or the two racks that Meta calls Catalina. */
export type System = 'nvl72' | 'catalina'

/** The height of one rack unit. */
export const UNIT = 0.4445
/** The four GPU positions across a tray. The four cable cartridges line up with them. */
export const GPU_X = [-1.5, -0.55, 0.55, 1.5]
/** The front of a closed tray. */
export const TRAY_Z = 4.2
/** How far a tray slides out when it opens. */
export const SLIDE = 8.6
export const RACK_TOP = 22.49

export type SlotKind =
  | 'compute'
  | 'switch'
  | 'shelf'
  | 'management'
  | 'battery'
  | 'frontend'
  | 'controller'
  | 'patch'
/** One machine. `n` counts from the bottom of the first rack and goes on in the second one. */
export type Slot = { kind: SlotKind; n: number; rack: number; x: number; y: number }

export type Layout = {
  /** Every machine, rack by rack and from top to bottom. */
  slots: Slot[]
  /** The center of each rack. */
  rackX: number[]
  /** Which of the four GPU positions of a tray are in use. */
  columns: number[]
  gpusPerSuperchip: number
  /** How many machines of one kind a rack holds. */
  perRack: Partial<Record<SlotKind, number>>
}

/** The bottom of an NVL72 rack slot. Slots count from the top. */
export const slotY = (slot: number) => RACK_TOP - (slot + 1) * UNIT

function block(kind: SlotKind, firstSlot: number, count: number, highest: number): Slot[] {
  return Array.from({ length: count }, (_, i) => ({
    kind,
    n: highest - i,
    rack: 1,
    x: 0,
    y: slotY(firstSlot + i),
  }))
}

/** The 37 machines in the rack, from top to bottom. */
const NVL72: Layout = {
  slots: [
    { kind: 'management', n: 1, rack: 1, x: 0, y: slotY(3) },
    { kind: 'management', n: 2, rack: 1, x: 0, y: slotY(4) },
    ...block('shelf', 6, 4, 8),
    ...block('compute', 11, 10, 18),
    ...block('switch', 21, 9, 9),
    ...block('compute', 30, 8, 8),
    ...block('shelf', 39, 4, 4),
  ],
  rackX: [0],
  columns: [0, 1, 2, 3],
  gpusPerSuperchip: 2,
  perRack: { compute: 18, switch: 9, shelf: 8, management: 2 },
}

export const LAYOUTS: Record<System, Layout> = { nvl72: NVL72, catalina: CATALINA }

export const GPUS = 72
/** Every rack in both systems has nine switch trays with two chips each. */
export const LANES = 18

/** The compute tray, switch tray or shelf with this number. */
export function slotOf({ slots }: Layout, kind: SlotKind, n: number) {
  const found = slots.find((slot) => slot.kind === kind && slot.n === n)
  if (!found) throw new Error(`There is no ${kind} ${n}`)
  return found
}

export const inOneRack = ({ perRack }: Layout, kind: SlotKind) => perRack[kind] ?? 0
export const countOf = (layout: Layout, kind: SlotKind) => inOneRack(layout, kind) * layout.rackX.length
/** Splits a number into the rack and the number inside that rack, both from 1. */
export function rackAndNumber(layout: Layout, kind: SlotKind, n: number) {
  const each = inOneRack(layout, kind)
  return { rack: Math.ceil(n / each), number: ((n - 1) % each) + 1 }
}
export const numberIn = (layout: Layout, kind: SlotKind, rack: number, number: number) =>
  (rack - 1) * inOneRack(layout, kind) + number

const NAMES: Record<SlotKind, string> = {
  compute: 'compute tray',
  switch: 'switch tray',
  shelf: 'power shelf',
  management: 'management switch',
  battery: 'battery shelf',
  frontend: 'front-end switch',
  controller: 'rack management controller',
  patch: 'fiber patch panel',
}
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
/** Such as "compute tray 12" in one rack, or "compute tray 12 of rack 2" when there are two. */
export function nameOf(layout: Layout, kind: SlotKind, n: number) {
  const { rack, number } = rackAndNumber(layout, kind, n)
  const name = inOneRack(layout, kind) > 1 ? `${NAMES[kind]} ${number}` : NAMES[kind]
  return layout.rackX.length > 1 ? `${name} of rack ${rack}` : name
}

// GPUs count from 0 to 71. In an NVL72, tray 1 holds 0 to 3 and tray 2 holds 4 to 7.
export const gpusPerTray = ({ columns }: Layout) => columns.length
export const gpuX = ({ columns }: Layout, gpu: number) => GPU_X[columns[gpu]]
export const gpuIndex = (layout: Layout, tray: number, gpu: number) => (tray - 1) * gpusPerTray(layout) + gpu
export const trayOf = (layout: Layout, index: number) => Math.floor(index / gpusPerTray(layout)) + 1
export const gpuOf = (layout: Layout, index: number) => index % gpusPerTray(layout)
export const superchipOf = (layout: Layout, gpu: number) => Math.floor(gpu / layout.gpusPerSuperchip)

// NVLink paths count from 0 to 17, two for each switch tray of a rack.
export const laneTray = (lane: number) => Math.floor(lane / 2) + 1
export const laneChip = (lane: number) => lane % 2

/** One NVLink from a GPU to a switch chip: rear connector, cartridge, switch tray, chip. */
export function linkPath(
  layout: Layout,
  tray: number,
  gpu: number,
  switchTray: number,
  chip: number,
  lane: number,
): Vec3[] {
  const from = slotOf(layout, 'compute', tray)
  const to = slotOf(layout, 'switch', switchTray)
  const x = from.x + gpuX(layout, gpu) + (lane - 8.5) * 0.034
  const z = -3.72 - (lane % 3) * 0.16
  const chipX = to.x + (chip ? 0.5 : -0.5) + (layout.columns[gpu] - 1.5) * 0.1
  return [
    [x, from.y + 0.21, -2.95],
    [x, from.y + 0.21, z],
    [x, to.y + 0.21, z],
    [x, to.y + 0.21, -3.25],
    [chipX, to.y + 0.21, -2.9],
    [chipX, to.y + 0.21, -2.5],
  ]
}

export type GpuPosition = { tray: number; gpu: number }

/** The switch tray on a path, in the rack of this compute tray. */
export function switchTrayFor(layout: Layout, tray: number, lane: number) {
  const { rack } = rackAndNumber(layout, 'compute', tray)
  return numberIn(layout, 'switch', rack, laneTray(lane))
}

export const isSameRack = (layout: Layout, a: GpuPosition, b: GpuPosition) =>
  rackAndNumber(layout, 'compute', a.tray).rack === rackAndNumber(layout, 'compute', b.tray).rack

/** From GPU A through one switch chip to GPU B, or through two chips when B sits in the other rack. */
export function tracePath(layout: Layout, a: GpuPosition, b: GpuPosition, lane: number): Vec3[] {
  const chip = laneChip(lane)
  const [first, last] = [a, b].map(({ tray }) => switchTrayFor(layout, tray, lane))
  const there = linkPath(layout, a.tray, a.gpu, first, chip, lane)
  const back = linkPath(layout, b.tray, b.gpu, last, chip, lane)
  if (!isSameRack(layout, a, b)) {
    const cage = chip * 9 + Math.floor(gpuIndex(layout, a.tray, a.gpu) / 4) % 9
    return [...there, ...trunkPath(layout, first, cage, last, cage), ...back.reverse()]
  }
  if (a.gpu === b.gpu) {
    // Both GPUs use the same cartridge, so move one path aside to keep the two apart.
    for (let i = 0; i < 4; i += 1) {
      const [x, y, z] = back[i]
      back[i] = [x + 0.017, y, i === 1 || i === 2 ? z - 0.08 : z]
    }
  }
  return [...there, ...back.reverse()]
}

/** The 18 cages across the front of a switch tray, in three groups of six. Cages count from 0. */
export const cageX = (cage: number) => -1.86 + cage * 0.213 + Math.floor(cage / 6) * 0.05

/** From a switch tray, out of a front cage, along a cable and into a cage of another switch tray. */
export function trunkPath(layout: Layout, from: number, cage: number, to: number, otherCage: number): Vec3[] {
  const end = (tray: number, at: number): Vec3[] => {
    const { x, y } = slotOf(layout, 'switch', tray)
    const chipX = x + (at < 9 ? -0.5 : 0.5)
    const height = y + 0.29
    return [
      [chipX, height, -2],
      [x + cageX(at), height, 2.6],
      [x + cageX(at), height, TRAY_Z + 0.5],
    ]
  }
  const [start, finish] = [end(from, cage), end(to, otherCage).reverse()]
  const out = TRAY_Z + 0.95
  const turn = (point: Vec3): Vec3 => [point[0], point[1], out]
  return [...start, turn(start[2]), turn(finish[0]), ...finish]
}
