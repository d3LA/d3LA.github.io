// The buildings on the way: the phone company, the internet exchange, the front door of the service and the
// data center with its entrance. What each one does is documented. How they look and what stands where is ours.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import { HALL } from '../../hall3d/shapes/materials'
import { GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, house, roofOver } from '../../center3d/shapes/tools'
import { ROOM, numbersTo } from '../layout'
import { deviceRack, every, type Device } from '../racks'
import { CENTER, GATE, SITES, type SiteName } from './layout'

export const FLOOR_Y = 0.28
export const RACK_WIDTH = 6
/** The cable trays above the racks of a building. */
export const SITE_TRAY = 22.6

const router = (name: string): Device[] => [...every('panel', 'Fiber panels', 1, 2, 1), ...every('router', name, 5, 2, 13, 10)]
const servers = (name: string): Device[] => [...every('ethernet', 'Switch', 2, 1, 1, 2), ...every('shelf', name, 6, 9, 3, 2)]
const panels: Device[] = every('panel', 'Fiber panels', 3, 14, 2)

/** The racks of each building from left to right. The first row stands closest to the viewer. */
export const SITE_ROWS: Record<SiteName, { z: number; racks: Device[][] }[]> = {
  carrier: [{ z: 5, racks: [panels, router('Gateway'), router('Gateway'), servers('DNS servers'), servers('Servers of the phone company'), servers('Servers of the phone company')] }],
  exchange: [
    { z: 10, racks: [panels, router('Router of the phone company'), router('Router of another network'), router('Switch of the exchange'), router('Router of another network'), router('Router of the service'), panels] },
    { z: -9, racks: numbersTo(7).map((n) => (n % 3 ? router('Router of another network') : panels)) },
  ],
  edge: [{ z: 7, racks: [panels, router('Router'), servers('Load balancers'), servers('Front end servers'), servers('Front end servers'), servers('Front end servers')] }],
}
export const rackX = (count: number, n: number) => (n - (count + 1) / 2) * RACK_WIDTH

/** The racks at the entrance of the data center: where the fibers end, the router and the load balancers. */
const GATE_RACKS: Device[][] = [panels, router('Border router'), servers('Load balancers')]
export const gateX = (n: number) => GATE.x + rackX(GATE.racks, n)

/** A tray with yellow fibers over a row of racks. */
function tray(g: Geometry, x0: number, x1: number, z: number) {
  g.part('Cable tray', () => {
    both((s) => g.box(x0, x1, SITE_TRAY, SITE_TRAY + 0.3, z + s * 0.9 - 0.04, z + s * 0.9 + 0.04, HALL.tray, 0))
    for (let x = x0 + 0.5; x < x1; x += 1.5) g.box(x - 0.08, x + 0.08, SITE_TRAY, SITE_TRAY + 0.06, z - 0.9, z + 0.9, HALL.tray, 0)
    for (const lane of [-0.5, -0.2, 0.1, 0.4]) g.tube([[x0, SITE_TRAY + 0.15, z + lane], [x1, SITE_TRAY + 0.15, z + lane]], 0.09, HALL.fiber, 0, 6)
  })
}

const wallOf = (art: Art, shade: Shade) => ({ material: LOOKS[shade].parapet, area: art[shade === 'dark' ? 'ribsNight' : 'ribsDay'] })

/** The floor, the walls at the back and everything inside. */
export function site(g: Geometry, art: Art, shade: Shade, name: SiteName) {
  const { x, z, halfX, halfZ, height } = SITES[name]
  const look = LOOKS[shade]
  g.part('Yard', () => {
    g.box(x - halfX - 13, x + halfX + 13, -1, 0.2, z - halfZ - 13, z + halfZ + 13, look.yard, 0.1)
    flat(g, x - halfX, x + halfX, z - halfZ, z + halfZ, FLOOR_Y, look.floor)
    // Coolers and a generator behind the building.
    for (let i = -2; i <= 2; i += 1) g.box(x + i * 9 - 3.4, x + i * 9 + 3.4, 0.2, 4.4, z - halfZ - 9, z - halfZ - 4, i === 2 ? GEAR.tank : GEAR.gray, 0.2)
  })
  g.part(NAMES[name], () => house(g, [x - halfX, x + halfX, z - halfZ, z + halfZ], height, wallOf(art, shade), look.inside, look.cap, ['south', 'east']))
  for (const row of SITE_ROWS[name]) {
    row.racks.forEach((devices, i) => deviceRack(g, art, [x + rackX(row.racks.length, i + 1), z + row.z], devices))
    tray(g, x - halfX + 1, x + halfX - 1, z + row.z)
  }
}
export const NAMES: Record<SiteName, string> = { carrier: 'Phone company', exchange: 'Internet exchange', edge: 'Front door' }

/** What has to go before a visitor can look inside: the roof and the walls in front. */
export function cover(g: Geometry, art: Art, shade: Shade, name: SiteName) {
  const { x, z, halfX, halfZ, height } = SITES[name]
  const look = LOOKS[shade]
  g.part(NAMES[name], () => {
    house(g, [x - halfX, x + halfX, z - halfZ, z + halfZ], height, wallOf(art, shade), look.inside, look.cap, ['north', 'west'])
    roofOver(g, [x - halfX, x + halfX, z - halfZ, z + halfZ], height, look)
    for (const s of [-1, 0, 1]) g.box(x + s * 13 - 3, x + s * 13 + 3, height + 0.5, height + 3.4, z - 6, z + 2, GEAR.gray, 0.2)
    // The door.
    g.box(x - 1.6, x + 1.6, 0.2, 5.4, z + halfZ, z + halfZ + 0.12, GEAR.dark, 0.02)
  })
}

/** The data center from the outside. */
export function shell(g: Geometry, art: Art, shade: Shade) {
  const { x: [x0, x1], z: [z0, z1], height } = CENTER
  const look = LOOKS[shade]
  g.part('Data center', () => {
    house(g, [x0, x1, z0, z1], height, wallOf(art, shade), look.inside, look.cap)
    roofOver(g, [x0, x1, z0, z1], height, look)
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 5; j += 1) {
        const [cx, cz] = [x0 + 17 + i * 27, z0 + 16 + j * 25]
        g.box(cx - 9, cx + 9, height + 0.5, height + 5.4, cz - 5, cz + 5, GEAR.gray, 0.3)
        both((s) => g.cylinder([cx + s * 4.4, height + 5.4, cz], 3.4, 0.5, 1, GEAR.black, 18))
      }
    }
  })
}
/** The ground around the data center and its floor. */
export function yard(g: Geometry, shade: Shade) {
  const { x: [x0, x1], z: [z0, z1] } = CENTER
  const look = LOOKS[shade]
  g.part('Data center', () => {
    g.box(x0 - 26, x1 + 26, -1, 0.2, z0 - 26, z1 + 22, look.yard, 0.1)
    for (let i = 0; i < 6; i += 1) {
      const z = z0 + 14 + i * 20
      g.box(x1 + 7, x1 + 19, 0.2, 6, z - 5, z + 5, GEAR.tank, 0.3)
      g.cylinder([x1 + 10, 6, z], 0.7, 3, 1, GEAR.dark, 10)
    }
  })
}
/** The entrance inside the data center, on its own piece of floor. */
export function gate(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  g.part('Floor', () => g.box(GATE.x - 16, ROOM.low[0], -1.5, 0, GATE.z - 16, ROOM.high[1], look.floor, 0.3))
  GATE_RACKS.forEach((devices, i) => deviceRack(g, art, [gateX(i + 1), GATE.z], devices))
  tray(g, GATE.x - 14, ROOM.low[0] + 2, GATE.z)
}
