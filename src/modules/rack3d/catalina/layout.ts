// The two GPU racks of a Catalina pod. The order from top to bottom comes from the photo and the
// labels in Meta's Hot Chips 2025 slides. Heights are read from the photo, so they are close.
import type { Layout, Slot, SlotKind } from '../layout'

/** Open Rack counts in units of 48 mm. The trays inside keep the usual 44.45 mm. */
const OPEN = 0.48
const TRAY = 0.4445
const TOP = 22.35

/** Half the distance between the centers of the two racks. */
export const HALF_GAP = 3.05
const RACK_X = [-HALF_GAP, HALF_GAP]

type Panel = 'cover' | 'cap' | 'baffle'
/** What fills the rack from the top down: kind, height and how many. */
const STACK: [SlotKind | Panel | 'empty', number, number][] = [
  ['empty', OPEN * 2, 1],
  ['battery', OPEN * 2, 1],
  ['shelf', OPEN, 1],
  ['patch', OPEN, 1],
  ['controller', OPEN, 1],
  ['cover', 0.36, 1],
  ['frontend', OPEN * 2, 1],
  ['cap', 0.36, 1],
  ['compute', TRAY, 10],
  ['switch', TRAY, 9],
  ['compute', TRAY, 8],
  ['baffle', 0.36, 1],
  ['frontend', OPEN * 2, 1],
  ['management', OPEN, 1],
  ['shelf', OPEN, 2],
  ['battery', OPEN * 2, 2],
]
const PER_RACK: Layout['perRack'] = {
  compute: 18,
  switch: 9,
  shelf: 3,
  management: 1,
  battery: 3,
  frontend: 2,
  controller: 1,
  patch: 1,
}

const isPanel = (kind: string): kind is Panel | 'empty' => ['cover', 'cap', 'baffle', 'empty'].includes(kind)

function fill(rack: number) {
  const slots: Slot[] = []
  const panels: { kind: Panel; y: number }[] = []
  const left: Record<string, number> = { ...PER_RACK }
  let y = TOP
  for (const [kind, height, count] of STACK) {
    for (let i = 0; i < count; i += 1) {
      y -= height
      if (isPanel(kind)) {
        if (kind !== 'empty') panels.push({ kind, y })
        continue
      }
      const n = (rack - 1) * (PER_RACK[kind] ?? 0) + left[kind]
      left[kind] -= 1
      slots.push({ kind, n, rack, x: RACK_X[rack - 1], y })
    }
  }
  return { slots, panels }
}

const FIRST = fill(1)

/** Plain panels between the machines, the same in both racks. */
export const PANELS = FIRST.panels

export const CATALINA: Layout = {
  slots: [...FIRST.slots, ...fill(2).slots],
  rackX: RACK_X,
  // Each superchip board carries one GPU, at its left position.
  columns: [0, 2],
  gpusPerSuperchip: 1,
  perRack: PER_RACK,
}

/** The bottom of a machine in the first rack, for shapes that run along the whole rack. */
export function heightOf(kind: SlotKind, n: number) {
  const found = FIRST.slots.find((slot) => slot.kind === kind && slot.n === n)
  if (!found) throw new Error(`There is no ${kind} ${n}`)
  return found.y
}
