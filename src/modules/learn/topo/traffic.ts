// The drawing shows the half of Server 1 that belongs to CPU 0, the switches its cables go to and
// the four NICs of Server 2 on the same switches.
// GPU 3, NIC 3 and both ways around it are all on that half.

export type Fault = 'healthy' | 'slow' | 'dead' | 'cable'
export type Way = 'nic3' | 'cpu' | 'nvlink'
export type Point = readonly [number, number]
export type Stop = { name: string; say: string; at: number }
export type Route = { points: Point[]; stops: Stop[]; length: number; blocked: boolean }

export const VIEW = { width: 480, height: 664 }
export const COLUMNS = [58, 166, 274, 382] as const
export const Y = { spine: 28, far: 92, leaf: 172, nic: 268, cpu: 340, pcie: 414, gpu: 498, nvswitch: 592 } as const

export const CPU_X = 220
/** Server 2 sits beside each leaf switch's line to the spine. */
export const FAR = { box: 54, port: 34 } as const
// The wires of PCIe 0 and PCIe 3 hop over the line of their neighbor, so the two do not look connected.
const HOP = [
  [8, 0],
  [5.7, 5.7],
  [0, 8],
  [-5.7, 5.7],
  [-8, 0],
]

/** The wire from a PCIe switch to CPU 0. */
export function wireToCpu(column: number): Point[] {
  const side = column < 2 ? 1 : -1
  const x = COLUMNS[column] + side * 24
  const wire: Point[] = [[COLUMNS[column], Y.pcie], [x, Y.pcie], [x, Y.cpu]]
  if (column === 0 || column === 3) {
    const neighbor = COLUMNS[column + side]
    for (const [across, up] of HOP) wire.push([neighbor - side * across, Y.cpu - up])
  }
  return [...wire, [CPU_X, Y.cpu]]
}

export const line = (points: Point[]) => points.map((point) => point.join(' ')).join(' L ')

/** The leaf switch that the cable of a NIC goes to. */
export function leafOf(nic: number, fault: Fault): number {
  if (fault !== 'cable') return nic
  return nic === 3 ? 2 : nic === 2 ? 3 : nic
}

const at = (column: number, y: number): Point => [COLUMNS[column], y]

export function routeFor(fault: Fault, way: Way): Route {
  const points: Point[] = [at(3, Y.gpu)]
  const stops: Stop[] = []
  let length = 0
  const go = (...next: Point[]) => {
    for (const point of next) {
      const last = points[points.length - 1]
      const step = Math.hypot(point[0] - last[0], point[1] - last[1])
      if (step === 0) continue
      points.push(point)
      length += step
    }
  }
  const stop = (name: string, say: string) => stops.push({ name, say, at: length })
  const arrive = (rail: number, say: string) => {
    go([COLUMNS[rail] + FAR.port, Y.leaf], [COLUMNS[rail] + FAR.port, Y.far])
    stop(`Server 2, NIC ${rail}`, say)
  }
  const changeRails = (say: string) => {
    go(at(2, Y.spine), at(3, Y.spine))
    stop('Spine switch', 'To change rails, the data has to go up to the spine.')
    go(at(3, Y.leaf))
    stop('Leaf switch 3', 'NIC 3 of Server 2 is on this leaf switch. The data does not go back up to the spine. It leaves through another port.')
    arrive(3, say)
  }
  const done = (blocked = false): Route => ({ points, stops, length, blocked })

  stop('GPU 3', 'GPU 3 sends data from its own memory.')

  if (fault === 'dead' && way !== 'nic3') {
    if (way === 'nvlink') {
      go(at(3, Y.nvswitch))
      stop('NVSwitch', 'Every GPU in the server is connected here by NVLink, so GPU 3 can reach any other GPU without a CPU.')
      go(at(2, Y.nvswitch), at(2, Y.gpu))
      stop('GPU 2', 'GPU 2 takes the data and passes it on. It is only the example here. Another GPU with a working NIC could do the same.')
      go(at(2, Y.pcie))
    } else {
      go(at(3, Y.pcie))
      stop('PCIe switch 3', 'NIC 2 is not on this PCIe switch, so the data goes on to the CPU.')
      go(...wireToCpu(3))
      stop('CPU 0', 'The CPU passes the data on to PCIe switch 2. In topo -m this way is called NODE.')
      go(...wireToCpu(2).reverse())
    }
    stop('PCIe switch 2', 'NIC 2 is on this PCIe switch.')
    go(at(2, Y.nic))
    stop('NIC 2', 'NIC 2 now carries the data of GPU 2 and GPU 3. Expect both to be slower.')
    go(at(2, Y.leaf))
    stop('Leaf switch 2', 'The data has left Server 1. GPU 3 of Server 2 receives through its own NIC 3, and that one is on another leaf switch.')
    changeRails('The data arrives after three network switches. With a working NIC 3 in Server 1 it needs only one.')
    return done()
  }

  go(at(3, Y.pcie))
  if (fault === 'dead') {
    stop('PCIe switch 3', 'The PCIe link to NIC 3 is dead, so the data stops here.')
    return done(true)
  }
  stop(
    'PCIe switch 3',
    fault === 'slow'
      ? 'It is still the same PCIe switch, so the label is still PIX. The link to NIC 3 has 8 lanes instead of 16 and the data has to wait.'
      : 'GPU 3 and NIC 3 share this PCIe switch, so the data never reaches a CPU. That is PIX.',
  )
  go(at(3, Y.nic))
  stop('NIC 3', 'NIC 3 sends the data out over its cable.')
  if (fault === 'cable') {
    go(at(2, Y.leaf))
    stop('Leaf switch 2', 'This is where the cable ends. NIC 3 of Server 2 is not on this leaf switch.')
    changeRails('The data arrives after three network switches. With the right cable it needs only one.')
    return done()
  }
  go(at(3, Y.leaf))
  stop('Leaf switch 3', 'NIC 3 of Server 2 is on this leaf switch too, so the data does not need the spine.')
  arrive(3, 'The data arrives after one network switch. NIC 3 hands it to GPU 3 of Server 2.')
  return done()
}

/** The point at a distance along the route. */
export function pointAt(points: Point[], distance: number): Point {
  let left = distance
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]
    const [bx, by] = points[i]
    const step = Math.hypot(bx - ax, by - ay)
    if (step > 0 && left <= step) return [ax + ((bx - ax) * left) / step, ay + ((by - ay) * left) / step]
    left -= step
  }
  return points[points.length - 1]
}
