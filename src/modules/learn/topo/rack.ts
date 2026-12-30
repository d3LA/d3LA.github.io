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

export type Row = { top: number; cpu: [number, number]; nic: number; pcie: number; gpu: number; nvlink: number; chips: number }
export type Layout = { full: boolean; height: number; spine: number; leaf: number; frame: number; block: number; trip: number; rows: Row[] }

export const SIMPLE: Layout = {
  full: false,
  height: 490,
  spine: 26,
  leaf: 106,
  frame: 168,
  block: 0,
  trip: 3.2,
  rows: [208, 276, 344, 412].map((y) => ({ top: y - 20, cpu: [y, y], nic: y, pcie: y, gpu: y, nvlink: y + 28, chips: y + 28 })),
}
/** The simple view with room for CPU 0 of Server 1, which is on the way when NIC 3 is dead. */
const ROOM = 30
export const SIMPLE_CPU: Layout = {
  ...SIMPLE,
  height: SIMPLE.height + ROOM,
  rows: SIMPLE.rows.map((row) => {
    const y = row.gpu + ROOM
    return { top: y - 20, cpu: [y - 46, y - 46], nic: y, pcie: y, gpu: y, nvlink: y + 28, chips: y + 28 }
  }),
}
export const FULL: Layout = {
  full: true,
  height: 1112,
  spine: 26,
  leaf: 134,
  frame: 196,
  block: 216,
  trip: 5.2,
  rows: SERVERS.map((server) => {
    const top = 204 + server * 226
    return { top, cpu: [top + 90, top + 62], nic: top + 32, pcie: top + 116, gpu: top + 154, nvlink: top + 177, chips: top + 196 }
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

/** From GPU 3 through CPU 0 to NIC 2. Data that arrives in Server 1 needs it when NIC 3 is dead. */
export function throughCpu(layout: Layout): Point[] {
  const { cpu, nic, pcie, gpu } = layout.rows[0]
  const [from, to] = [railX(3), railX(2)]
  return [[from, gpu], [from, pcie], [from - 8, pcie], [from - 8, cpu[0]], [CPU_X, cpu[0]], [to - 8, cpu[0]], [to - 8, pcie], [to, pcie], [to, nic]]
}

type Leg = { points: Point[]; seconds: number }
export type Transfer = { id: string; from: number; to: number; rail: number; legs: Leg[]; seconds: number; late: boolean }

/** All 32 transfers of one step. Each has a leg up to a leaf switch, a middle and a leg down. */
export function transfersFor(layout: Layout, fault: Fault): Transfer[] {
  const { rows, trip, spine, leaf } = layout
  return SERVERS.flatMap((from) =>
    RAILS.map((rail) => {
      const to = (from + 1) % SERVERS.length
      // Without NIC 3, Server 1 uses NIC 2 for GPU 3. The other servers keep using their own NIC 3.
      const nicOf = (server: number) => (fault === 'dead' && server === 0 && rail === 3 ? 2 : rail)

      // From the GPU to its leaf switch. The way down is the same in reverse.
      const climb = (server: number, sending: boolean): Point[] => {
        const row = rows[server]
        const nic = nicOf(server)
        const [own, x] = [railX(rail), railX(nic)]
        const wire = cable(layout, server, nic, fault)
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
      const meetsServer1 = from === 0 || to === 0
      const slow = meetsServer1 && ((fault === 'slow' && rail === 3) || (fault === 'dead' && (rail === 2 || rail === 3)))
      const late = slow || detour
      // A slow or shared NIC slows the whole way. A detour only makes the middle longer.
      const seconds = trip * (late ? LATE : 1)
      const across = detour ? seconds - trip * 0.92 : seconds * 0.08
      const legs = [
        { points: up, seconds: (seconds - across) / 2 },
        { points: middle, seconds: across },
        { points: down, seconds: (seconds - across) / 2 },
      ]
      return { id: `${from}-${rail}`, from, to, rail, legs, seconds, late }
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
  const last = transfer.legs[2].points
  return last[last.length - 1]
}
