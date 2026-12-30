// The drawing shows the half of Server 1 that belongs to CPU 0, the switches its cables go to and
// the four NICs of Server 2 on the same switches.
// GPU 3, NIC 3 and both ways around it are all on that half.

/** dead: the PCIe link from CPU 0 to NIC 3. down: the network link of NIC 3. */
export type Fault = 'healthy' | 'slow' | 'dead' | 'down' | 'cable'
export type Way = 'nic3' | 'cpu' | 'nvlink'
export type Point = readonly [number, number]
export type Stop = { name: string; say: string; at: number }
export type Route = { points: Point[]; stops: Stop[]; length: number; blocked: boolean }

export const VIEW = { width: 480, height: 606 }
export const COLUMNS = [58, 166, 274, 382] as const
export const Y = { spine: 28, far: 92, leaf: 172, nic: 268, cpu: 346, gpu: 440, nvswitch: 534 } as const

export const CPU_X = 220
/** Server 2 sits beside each leaf switch's line to the spine. */
export const FAR = { box: 54, port: 34 } as const
// The wires of NIC 0 and NIC 3 hop over the line of their neighbor, so the two do not look connected.
const HOP = [
  [8, 0],
  [5.7, 5.7],
  [0, 8],
  [-5.7, 5.7],
  [-8, 0],
]

/** The PCIe link from a NIC to CPU 0. In a DGX H100 this is also the way from the CPU to the GPU. */
export function wireToCpu(column: number): Point[] {
  const side = column < 2 ? 1 : -1
  const x = COLUMNS[column] + side * 24
  const wire: Point[] = [[COLUMNS[column], Y.nic], [x, Y.nic], [x, Y.cpu]]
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
  const points: Point[] = [fault === 'dead' ? [CPU_X, Y.cpu] : at(3, Y.gpu)]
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
  const arrive = (say: string) => {
    go([COLUMNS[3] + FAR.port, Y.leaf], [COLUMNS[3] + FAR.port, Y.far])
    stop('Server 2, NIC 3', say)
  }
  const changeRails = (say: string) => {
    go(at(2, Y.spine), at(3, Y.spine))
    stop('Spine switch', 'To change rails, the data has to go up to the spine.')
    go(at(3, Y.leaf))
    stop('Leaf switch 3', 'NIC 3 of Server 2 is on this leaf switch. The data does not go back up to the spine. It leaves through another port.')
    arrive(say)
  }
  const done = (blocked = false): Route => ({ points, stops, length, blocked })

  if (fault === 'dead') {
    stop('CPU 0', 'CPU 0 runs the program that controls GPU 3. Its only PCIe way to the GPU goes through NIC 3.')
    go(...wireToCpu(3).slice(1).reverse().slice(1, -1), [COLUMNS[3] - 24, Y.nic + 62])
    stop('PCIe link to NIC 3', 'This link is dead. CPU 0 can reach neither NIC 3 nor GPU 3, so GPU 3 has no part in the job any more.')
    return done(true)
  }

  stop('GPU 3', 'GPU 3 sends data from its own memory.')
  if (fault === 'down' && way !== 'nic3') {
    if (way === 'nvlink') {
      go(at(3, Y.nvswitch))
      stop('NVSwitch', 'Every GPU in the server is connected here by NVLink, so GPU 3 can reach any other GPU without a CPU.')
      go(at(2, Y.nvswitch), at(2, Y.gpu))
      stop('GPU 2', 'GPU 2 takes the data and passes it on. It is only the example here. Another GPU with a working NIC could do the same.')
    } else {
      go(at(3, Y.nic))
      stop('NIC 3', 'NIC 3 has no network link, but it still passes PCIe data on to CPU 0.')
      go(...wireToCpu(3))
      stop('CPU 0', 'CPU 0 passes the data on to NIC 2.')
      go(...wireToCpu(2).reverse())
    }
    go(at(2, Y.nic))
    stop('NIC 2', 'NIC 2 now carries the data of GPU 2 and GPU 3. Expect both to be slower.')
    go(at(2, Y.leaf))
    stop('Leaf switch 2', 'The data has left Server 1. GPU 3 of Server 2 receives through its own NIC 3, and that one is on another leaf switch.')
    changeRails('The data arrives after three network switches. With a working network link it needs only one.')
    return done()
  }

  go(at(3, Y.nic))
  stop(
    'NIC 3',
    fault === 'slow'
      ? 'The link between GPU 3 and NIC 3 has 8 lanes instead of 16, so the data has to wait. It is still the same way, so the label does not change.'
      : 'NIC 3 takes the data straight from GPU 3 and sends it out over its cable. No CPU is on the way.',
  )
  if (fault === 'down') {
    go(at(3, Y.nic - 38))
    stop('Cable of NIC 3', 'The cable or one of its two ports has failed, so the data stops here.')
    return done(true)
  }
  if (fault === 'cable') {
    go(at(2, Y.leaf))
    stop('Leaf switch 2', 'This is where the cable ends. NIC 3 of Server 2 is not on this leaf switch.')
    changeRails('The data arrives after three network switches. With the right cable it needs only one.')
    return done()
  }
  go(at(3, Y.leaf))
  stop('Leaf switch 3', 'NIC 3 of Server 2 is on this leaf switch too, so the data does not need the spine.')
  arrive('The data arrives after one network switch. NIC 3 hands it to GPU 3 of Server 2.')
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
