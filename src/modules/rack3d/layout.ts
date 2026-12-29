// Where everything sits. 1 unit is 100 mm: x points right, y points up and z points to the front.
// The order of the trays follows NVIDIA's DGX GB200 guide. The numbers are this page's own.
import type { Vec3 } from './vector'

/** The height of one rack unit. */
export const UNIT = 0.4445
/** The four GPU positions across a tray. The four cable cartridges line up with them. */
export const GPU_X = [-1.5, -0.55, 0.55, 1.5]
/** The front of a closed tray. */
export const TRAY_Z = 4.2
/** How far a tray slides out when it opens. */
export const SLIDE = 8.6
export const RACK_TOP = 22.49

export type SlotKind = 'compute' | 'switch' | 'shelf' | 'management'
export type Slot = { kind: SlotKind; slot: number; n: number }

/** The bottom of a rack slot. Slots count from the top. */
export const slotY = (slot: number) => RACK_TOP - (slot + 1) * UNIT

function block(kind: SlotKind, firstSlot: number, count: number, highest: number): Slot[] {
  return Array.from({ length: count }, (_, i) => ({ kind, slot: firstSlot + i, n: highest - i }))
}

/** The 37 machines in the rack, from top to bottom. */
export const SLOTS: Slot[] = [
  { kind: 'management', slot: 3, n: 1 },
  { kind: 'management', slot: 4, n: 2 },
  ...block('shelf', 6, 4, 8),
  ...block('compute', 11, 10, 18),
  ...block('switch', 21, 9, 9),
  ...block('compute', 30, 8, 8),
  ...block('shelf', 39, 4, 4),
]

export const TRAYS = 18
export const SWITCH_TRAYS = 9
export const GPUS = 72

function heightOf(kind: SlotKind, n: number) {
  const found = SLOTS.find((slot) => slot.kind === kind && slot.n === n)
  if (!found) throw new Error(`There is no ${kind} ${n}`)
  return slotY(found.slot)
}

export const trayY = (n: number) => heightOf('compute', n)
export const switchY = (n: number) => heightOf('switch', n)
export const shelfY = (n: number) => heightOf('shelf', n)

// GPUs count from 0 to 71: tray 1 holds 0 to 3, tray 2 holds 4 to 7.
export const gpuIndex = (tray: number, gpu: number) => (tray - 1) * 4 + gpu
export const trayOf = (index: number) => Math.floor(index / 4) + 1
export const gpuOf = (index: number) => index % 4

// NVLink paths count from 0 to 17, two for each switch tray.
export const laneTray = (lane: number) => Math.floor(lane / 2) + 1
export const laneChip = (lane: number) => lane % 2

/** One NVLink from a GPU to a switch chip: rear connector, cartridge, switch tray, chip. */
export function linkPath(tray: number, gpu: number, switchTray: number, chip: number, lane: number): Vec3[] {
  const x = GPU_X[gpu] + (lane - 8.5) * 0.034
  const z = -3.72 - (lane % 3) * 0.16
  const from = trayY(tray) + 0.21
  const to = switchY(switchTray) + 0.21
  const chipX = (chip ? 0.5 : -0.5) + (gpu - 1.5) * 0.1
  return [
    [x, from, -2.95],
    [x, from, z],
    [x, to, z],
    [x, to, -3.25],
    [chipX, to, -2.9],
    [chipX, to, -2.5],
  ]
}

export type GpuPosition = { tray: number; gpu: number }

/** From GPU A through one switch chip to GPU B. */
export function tracePath(a: GpuPosition, b: GpuPosition, lane: number): Vec3[] {
  const there = linkPath(a.tray, a.gpu, laneTray(lane), laneChip(lane), lane)
  const back = linkPath(b.tray, b.gpu, laneTray(lane), laneChip(lane), lane)
  if (a.gpu === b.gpu) {
    // Both GPUs use the same cartridge, so move one path aside to keep the two apart.
    for (let i = 0; i < 4; i += 1) {
      const [x, y, z] = back[i]
      back[i] = [x + 0.017, y, i === 1 || i === 2 ? z - 0.08 : z]
    }
  }
  return [...there, ...back.reverse()]
}
