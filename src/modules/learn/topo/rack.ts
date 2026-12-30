import { leafOf, pointAt, type Fault, type Point } from './traffic'

// One rack with four servers. In one step, every GPU sends to the GPU with the same number in the
// next server. Server 1 has the problem with NIC 3, the other three are healthy.
// The simple view draws a GPU and its NIC as one box. The full view draws every part on the way.

export const RAILS = [0, 1, 2, 3, 4, 5, 6, 7]
export const SERVERS = [0, 1, 2, 3]
export const WIDTH = 480
/** Seconds on the screen: every GPU shows its data, then the transfers run, then all rest. */
export const HOLD = 1.2
export const REST = 2.2
const LATE = 1.8

/** `storage` and `drives` are only drawn in the full view, like the PCIe switch below the NVSwitch chips. */
export type Row = { top: number; cpu: [number, number]; nic: number; gpu: number; nvlink: number; chips: number; control: number; storage: number; drives: number }
/** `left` is room for the PCIe links that leave the CPUs on the left. */
export type Layout = { full: boolean; left: number; height: number; spine: number; leaf: number; frame: number; block: number; trip: number; rows: Row[] }

export const SIMPLE: Layout = {
  full: false,
  left: 0,
  height: 490,
  spine: 26,
  leaf: 106,
  frame: 168,
  block: 0,
  trip: 3.2,
  rows: [208, 276, 344, 412].map((y) => ({ top: y - 20, cpu: [y, y], nic: y, gpu: y, nvlink: y + 28, chips: y + 28, control: y, storage: y, drives: y })),
}
/** The simple view with room for CPU 0 of Server 1, which is on the way when NIC 3 has no network link. */
const ROOM = 30
export const SIMPLE_CPU: Layout = {
  ...SIMPLE,
  height: SIMPLE.height + ROOM,
  rows: SIMPLE.rows.map((row) => {
    const y = row.gpu + ROOM
    return { ...row, top: y - 20, cpu: [y - 46, y - 46], nic: y, gpu: y, nvlink: y + 28, chips: y + 28 }
  }),
}
/** The full view follows NVIDIA's topology figure of the DGX H100: CPU to NIC, then NIC to GPU. */
export const FULL: Layout = {
  full: true,
  left: 28,
  height: 1460,
  spine: 26,
  leaf: 134,
  frame: 196,
  block: 304,
  trip: 5.2,
  rows: SERVERS.map((server) => {
    const top = 204 + server * 314
    return { top, cpu: [top + 66, top + 92], nic: top + 34, gpu: top + 134, nvlink: top + 158, chips: top + 178, control: top + 206, storage: top + 254, drives: top + 286 }
  }),
}

export const railX = (rail: number) => 92 + rail * 50
export const leafX = (rail: number) => railX(rail) + 10
export const CPU_X = 37
export const SPINES = [134, 222, 310, 398]
/** The full view has four spine switches. The detour uses the second one. */
const DETOUR_X = SPINES[1]
/** GPU 0 to GPU 3 belong to CPU 0. */
export const cpuOf = (rail: number) => (rail < 4 ? 0 : 1)
/** Every server has its own cable to the leaf switch, so four cables run beside each other. */
const port = (rail: number, server: number) => railX(rail) + 17 + server * 4

/** Only the cables of Server 1 can be swapped. */
const leafFor = (server: number, nic: number, fault: Fault) => (server === 0 ? leafOf(nic, fault) : nic)

/** From a NIC to the leaf switch where its cable ends. */
export function cable(layout: Layout, server: number, nic: number, fault: Fault): Point[] {
  const leaf = leafFor(server, nic, fault)
  const x = port(nic, server)
  const y = layout.rows[server].nic
  const wire: Point[] = [[railX(nic), y], [x, y]]
  if (leaf !== nic) wire.push([x, layout.frame - 4], [port(leaf, server), layout.leaf + 24])
  return [...wire, [port(leaf, server), layout.leaf]]
}

/** From GPU 3 through CPU 0 to NIC 2. Data that arrives in Server 1 needs it when NIC 3 has no network link. */
function throughCpu(layout: Layout): Point[] {
  const { cpu, nic, gpu } = layout.rows[0]
  const [from, to] = [railX(3), railX(2)]
  return [[from, gpu], [from, nic], [from - 8, nic], [from - 8, cpu[0]], [CPU_X, cpu[0]], [to - 8, cpu[0]], [to - 8, nic]]
}

type Leg = { points: Point[]; seconds: number }
export type Transfer = {
  id: string
  from: number
  to: number
  rail: number
  legs: Leg[]
  /** Infinity when the data never arrives. */
  seconds: number
  late: boolean
  /** False when the GPU that should send is lost. */
  sent: boolean
}

/** All 32 transfers of one step. Each has a leg up to a leaf switch, a middle and a leg down. */
export function transfersFor(layout: Layout, fault: Fault): Transfer[] {
  const { rows, trip, spine, leaf } = layout
  return SERVERS.flatMap((from) =>
    RAILS.map((rail) => {
      const to = (from + 1) % SERVERS.length
      const base = { id: `${from}-${rail}`, from, to, rail }
      const meetsServer1 = from === 0 || to === 0
      // Without its PCIe link, Server 1 has lost NIC 3 and GPU 3.
      const lost = fault === 'dead' && meetsServer1 && rail === 3
      if (lost && from === 0) return { ...base, legs: [{ points: [[railX(rail), rows[0].gpu]], seconds: 0 }], seconds: Infinity, late: true, sent: false }

      // Without a network link on NIC 3, Server 1 uses NIC 2 for GPU 3. The other servers keep using their own NIC 3.
      const nicOf = (server: number) => (fault === 'down' && server === 0 && rail === 3 ? 2 : rail)
      // From the GPU to its leaf switch. The way down is the same in reverse.
      const climb = (server: number, sending: boolean): Point[] => {
        const row = rows[server]
        const nic = nicOf(server)
        const [own, x] = [railX(rail), railX(nic)]
        const wire = cable(layout, server, nic, fault)
        // The data stops on the cable, a little above the lost NIC.
        if (lost && !sending) return [[wire[1][0], row.nic - 34], ...wire.slice(2)]
        if (nic === rail) return [[own, row.gpu], ...wire]
        // NCCL can send over NVLink through another GPU. It cannot receive that way.
        if (!sending) return [...throughCpu(layout), ...wire]
        return [[own, row.gpu], [own, row.nvlink], [x, row.nvlink], [x, row.chips], [x, row.nvlink], [x, row.gpu], ...wire]
      }
      const up = climb(from, true)
      const down = climb(to, false).reverse()
      const [leafUp, leafDown] = [leafFor(from, nicOf(from), fault), leafFor(to, nicOf(to), fault)]
      const detour = leafUp !== leafDown
      const middle: Point[] = [up[up.length - 1], down[0]]
      if (detour) {
        const over: Point[] = layout.full ? [[DETOUR_X, spine]] : [[leafX(leafUp), spine], [leafX(leafDown), spine]]
        middle.splice(1, 0, [leafX(leafUp), leaf], ...over, [leafX(leafDown), leaf])
      }
      const slow = meetsServer1 && ((fault === 'slow' && rail === 3) || (fault === 'down' && (rail === 2 || rail === 3)))
      // A slow or shared NIC slows the whole way. A detour only makes the middle longer.
      const seconds = trip * (slow || detour ? LATE : 1)
      const across = detour ? seconds - trip * 0.92 : seconds * 0.08
      const legs = [
        { points: up, seconds: (seconds - across) / 2 },
        { points: middle, seconds: across },
        { points: down, seconds: (seconds - across) / 2 },
      ]
      return { ...base, legs, seconds: lost ? Infinity : seconds, late: slow || detour || lost, sent: true }
    }),
  )
}

const lengthOf = (points: Point[]) =>
  points.reduce((sum, point, i) => (i === 0 ? 0 : sum + Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1])), 0)

/** Where a transfer is after some seconds. */
export function placeOf(transfer: Transfer, seconds: number): Point {
  let left = Math.max(0, seconds)
  for (const leg of transfer.legs) {
    if (left < leg.seconds) return pointAt(leg.points, (lengthOf(leg.points) * left) / leg.seconds)
    left -= leg.seconds
  }
  const last = transfer.legs[transfer.legs.length - 1].points
  return last[last.length - 1]
}
