// The buildings on the way: the phone company, the internet exchange and the front door of the service.
// What each one does is documented. How they look and what stands where is ours. The outside is drawn in meters
// and the inside in the units of the hall, so both have the same size in the end.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import { material } from '../../rack3d/parts/materials'
import { HALL } from '../../hall3d/shapes/materials'
import { GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, pieces, wallX, wallZ } from '../../center3d/shapes/tools'
import { NETWORK_HEIGHT, RACK } from '../layout'
import { TRAY_Y, deviceRack, every, type Device } from '../racks'
import { roomWalls } from '../site/hall'
import { GATE, METER } from '../site/layout'
import { SITES, type SiteName } from './layout'

const router = (name: string): Device[] => [...every('panel', 'Fiber panels', 1, 2, 1), ...every('router', name, 5, 2, 13, 10)]
const servers = (name: string): Device[] => [...every('ethernet', 'Switch', 2, 1, 1, 2), ...every('shelf', name, 6, 9, 3, 2)]
const panels: Device[] = every('panel', 'Fiber panels', 3, 14, 2)

/** The racks that matter in each building, from left to right. The rows around them belong to others. */
export const SITE_RACKS: Record<SiteName, Device[][]> = {
  carrier: [panels, router('Gateway'), router('Gateway'), servers('DNS servers'), servers('Servers of the phone company'), servers('Servers of the phone company')],
  exchange: [panels, router('Router of the phone company'), router('Router of another network'), router('Switch of the exchange'), router('Router of another network'), router('Router of the service'), panels],
  edge: [panels, router('Router'), servers('Load balancers'), servers('Front end servers'), servers('Front end servers'), servers('Front end servers')],
}
export const rackX = (count: number, n: number) => (n - (count + 1) / 2) * RACK.width
export const NAMES: Record<SiteName, string> = { carrier: 'Phone company', exchange: 'Internet exchange', edge: 'Front door' }
/** The middle of a building and half its size, in the units of the drawing. */
export const siteAt = (name: SiteName) => {
  const { x, z, halfX, halfZ } = SITES[name]
  return { x: x * METER, z: z * METER, halfX: halfX * METER, halfZ: halfZ * METER }
}
/** The rows of racks in a building stand this far apart. */
const ROW_STEP = 34

/** The racks at the entrance of the data center: where the fibers end, the router and the load balancers. */
const GATE_RACKS: Device[][] = [panels, router('Border router'), servers('Load balancers')]
export const gateX = (n: number) => GATE.x + rackX(GATE.racks, n)

/** A tray with yellow fibers over a row of racks. */
function tray(g: Geometry, x0: number, x1: number, z: number) {
  g.part('Cable tray', () => {
    both((s) => g.box(x0, x1, TRAY_Y, TRAY_Y + 0.3, z + s * 0.9 - 0.04, z + s * 0.9 + 0.04, HALL.tray, 0))
    for (let x = x0 + 0.5; x < x1; x += 3) g.box(x - 0.08, x + 0.08, TRAY_Y, TRAY_Y + 0.06, z - 0.9, z + 0.9, HALL.tray, 0)
    for (const lane of [-0.5, -0.2, 0.1, 0.4]) g.tube([[x0, TRAY_Y + 0.15, z + lane], [x1, TRAY_Y + 0.15, z + lane]], 0.09, HALL.fiber, 0, 6)
  })
}

/** The ground around a building with its coolers and a generator, in meters. */
export function grounds(g: Geometry, shade: Shade, name: SiteName) {
  const { x, z, halfX, halfZ } = SITES[name]
  const look = LOOKS[shade]
  g.part('Yard', () => {
    g.box(x - halfX - 13, x + halfX + 13, -1, 0.2, z - halfZ - 13, z + halfZ + 13, look.yard, 0.1)
    for (let i = -2; i <= 2; i += 1) g.box(x + i * 9 - 3.4, x + i * 9 + 3.4, 0.2, 3.4, z - halfZ - 9, z - halfZ - 4, i === 2 ? GEAR.tank : GEAR.gray, 0.2)
  })
}
/** The closed building from the outside, in meters. */
export function cover(g: Geometry, art: Art, shade: Shade, name: SiteName) {
  const { x, z, halfX, halfZ, height } = SITES[name]
  const look = LOOKS[shade]
  const ribs = art[shade === 'dark' ? 'ribsNight' : 'ribsDay']
  g.part(NAMES[name], () => {
    for (const s of [-1, 1]) {
      pieces(x - halfX, x + halfX, 10, (a, b) => wallZ(g, z + s * halfZ, s, a, b, 0, height, look.parapet, ribs))
      pieces(z - halfZ, z + halfZ, 10, (a, b) => wallX(g, x + s * halfX, s, a, b, 0, height, look.parapet, ribs))
    }
    g.box(x - halfX, x + halfX, height, height + 0.4, z - halfZ, z + halfZ, look.roof, 0)
    for (const s of [-1, 1]) {
      g.box(x - halfX, x + halfX, height, height + 1.1, z + s * (halfZ - 0.2) - 0.2, z + s * (halfZ - 0.2) + 0.2, look.parapet, 0)
      g.box(x + s * (halfX - 0.2) - 0.2, x + s * (halfX - 0.2) + 0.2, height, height + 1.1, z - halfZ, z + halfZ, look.parapet, 0)
    }
    for (const s of [-1, 0, 1]) g.box(x + s * 13 - 3, x + s * 13 + 3, height + 0.4, height + 2.8, z - 6, z + 2, GEAR.gray, 0.2)
    // The doors for people and for deliveries.
    g.box(x - 1, x + 1, 0.2, 2.6, z + halfZ, z + halfZ + 0.12, GEAR.dark, 0.02)
    g.box(x + 8, x + 12, 0.2, 4.2, z + halfZ, z + halfZ + 0.12, GEAR.gray, 0.02)
  })
}

const PLAIN = material('#202124', 0.3, 0.42)
/** The hall in a building without its roof: the row that matters and the rows of everybody else around it. */
export function inside(g: Geometry, art: Art, shade: Shade, name: SiteName) {
  const { x, z, halfX, halfZ } = siteAt(name)
  const look = LOOKS[shade]
  const racks = SITE_RACKS[name]
  g.part('Yard', () => {
    flat(g, x - halfX, x + halfX, z - halfZ, z + halfZ, 0, look.floor)
    roomWalls(g, [x - halfX, x + halfX, z - halfZ, z + halfZ], look, 38, 4)
  })
  racks.forEach((devices, i) => deviceRack(g, art, [x + rackX(racks.length, i + 1), z], devices))
  tray(g, x - halfX + 12, x + halfX - 12, z)
  g.part('Racks of other customers', () => {
    const rows = Math.floor((halfZ - 40) / ROW_STEP)
    const [half, reach] = [(racks.length * RACK.width) / 2, halfX - 46]
    const faces = ['shelf', 'ethernet', 'panel', 'shelf'] as const
    for (let row = -rows; row <= rows; row += 1) {
      const count = Math.floor((2 * reach) / RACK.width)
      for (let i = 0; i < count; i += 1) {
        const at = x + rackX(count, i + 1)
        // Aisles cut every row into parts, and some places are empty.
        if ((row >= 0 && row < 4 && Math.abs(at - x) < half + 8 + row * 26) || i % 14 === 13 || (i * 7 + row * 11) % 17 === 3) continue
        const back = z + row * ROW_STEP
        g.box(at - 2.97, at + 2.97, 0.3, NETWORK_HEIGHT, back - 6, back + 6, PLAIN, 0)
        const face = faces[(i * 5 + row * 3 + 40) % 4]
        for (let k = 0; k < 4; k += 1) wallZ(g, back + 6.03, 1, at - 2.41, at + 2.41, 2 + k * 4.4, 3.3 + k * 4.4, GEAR.dark, art[face])
      }
    }
  })
}

/** The racks in the fiber room of the data center. */
export function gate(g: Geometry, art: Art) {
  GATE_RACKS.forEach((devices, i) => deviceRack(g, art, [gateX(i + 1), GATE.z], devices))
  tray(g, -60, 4, GATE.z)
}
