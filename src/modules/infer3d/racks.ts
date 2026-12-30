// The racks of our block. How many racks there are and what they hold follows the pictures in NVIDIA’s SuperPOD
// design. The floor plan, the depth of the racks and the way of the cables are our own choice.
import type { Area, Geometry, Material } from '../rack3d/geometry'
import { SIDES, type Art } from '../rack3d/parts/helpers'
import { MAT, material } from '../rack3d/parts/materials'
import type { Vec3 } from '../rack3d/vector'
import { HALL } from '../hall3d/shapes/materials'
import type { Shade } from '../center3d/shapes/materials'
import { CHAT_COLORS } from './drawings'
import { FRONT, NETWORK, NETWORK_HEIGHT, NETWORK_RACKS, NETWORK_UNITS, PHONE, RACK, RACK_UNITS, ROW_Z, SERVER_BACK, SERVER_UNITS, SERVER_Y, STRIP_UNITS, TABLE, TERRACE, networkX, numbersTo, unitY } from './layout'

const PANEL = material('#1d1e21', 0.2, 0.5)
const RAIL = material('#8d9196', 0.9, 0.4)
const DEVICE = material('#2b2f34', 0.3, 0.5)
const WOOD = material('#b98d5e', 0, 0.55)
const LEG = material('#3a3d42', 0.5, 0.45)
const PHONE_CASE = material('#1a1b1e', 0.4, 0.3)

/** The posts, the sides, the top and the bottom of a rack. */
export function cabinet(g: Geometry, x: number, z: number, top: number) {
  const [half, deep] = [RACK.width / 2 - 0.02, RACK.depth / 2]
  for (const s of SIDES) {
    const [near, far] = s < 0 ? [x - half, x - half + 0.28] : [x + half - 0.28, x + half]
    for (const [from, to] of [[deep - 0.4, deep], [-deep, -deep + 0.4]]) g.box(near, far, 0.3, top, z + from, z + to, HALL.cabinet, 0.03)
    const [inner, outer] = s < 0 ? [x - half, x - half + 0.06] : [x + half - 0.06, x + half]
    g.box(inner, outer, 0.4, top, z - deep + 0.4, z + deep - 0.4, HALL.cabinetSide, 0)
    for (const from of [FRONT, SERVER_BACK - 0.3]) g.box(x + s * 2.58 - 0.12, x + s * 2.58 + 0.12, unitY(1), top - 0.4, z + from, z + from + 0.14, RAIL, 0)
    for (const from of [-deep + 1, deep - 1]) g.cylinder([x + s * 2.4, 0, z + from], 0.24, 0.32, 1, LEG, 10)
  }
  g.box(x - half, x + half, top - 0.3, top, z - deep, z + deep, HALL.cabinet, 0.03)
  g.box(x - half, x + half, 0.3, 1.1, z - deep, z + deep, HALL.cabinet, 0.03)
}

/** One rack for two servers. Its back points to +z. */
export function rack(g: Geometry, art: Art) {
  g.part('Rack', () => {
    cabinet(g, 0, 0, RACK.height)
    // Panels close every empty place at the front, so warm air cannot flow back.
    const [lower, upper] = SERVER_UNITS
    for (const [from, to] of [[1, lower], [lower + 8, upper], [upper + 8, RACK_UNITS + 1]]) g.box(-2.41, 2.41, unitY(from), unitY(to), FRONT - 0.06, FRONT + 0.02, PANEL, 0.02)
    for (const unit of SERVER_UNITS) for (const s of SIDES) g.box(s * 2.36 - 0.1, s * 2.36 + 0.1, unitY(unit) - 0.08, unitY(unit) - 0.02, FRONT + 0.2, SERVER_BACK - 0.3, RAIL, 0)
  })
  STRIP_UNITS.forEach((unit, i) => {
    g.part(`Power strip ${i + 1}`, () => g.box(-2.25, 2.25, unitY(unit) + 0.02, unitY(unit + 3) - 0.02, SERVER_BACK - 3, SERVER_BACK, DEVICE, 0.01, { faces: '+z', area: art.strip }))
  })
}

/** The middle of the inlet of a power supply, from the middle of the rack. */
const inletX = (n: number) => -1.815 + (n - 1) * 0.732
/** Which strip feeds a power supply. As in NVIDIA’s plan, the first two share one, then the next two. */
export const stripOf = (supply: number) => Math.floor((supply - 1) / 2)

/** The way of a power cord, seen from the middle of the rack: from the supply around the side to its strip. */
export function cordPath(level: number, n: number): Vec3[] {
  const back = SERVER_BACK
  const side = n <= 3 ? -1 : 1
  const lane = side < 0 ? n - 1 : 6 - n
  // Two cords from the same side can share a strip, so the inner one takes the next socket.
  const isInner = n === 2 || n === 5 ? 1 : 0
  const [x, y] = [inletX(n), SERVER_Y[level] - 1.5]
  const out = back + 0.5 + lane * 0.13
  const edge = side * (2.44 + level * 0.16)
  const [socketX, socketY] = [side * (1.78 - (level + isInner) * 0.54), unitY(STRIP_UNITS[stripOf(n)]) + (level ? 0.72 : 0.3)]
  return [[x, y, back + 0.3], [x, y, out], [edge, y - 0.3, out], [edge, socketY, out], [socketX, socketY, out], [socketX, socketY, back + 0.1]]
}

/** The cables of one server at its back: six for power and thirteen for the networks. */
export function serverCables(g: Geometry, level: number) {
  const back = SERVER_BACK
  const middle = SERVER_Y[level]
  g.part('Power cords', () => {
    for (const n of numbersTo(6)) {
      const path = cordPath(level, n)
      const [[x, y], socket] = [path[0], path[path.length - 1]]
      g.box(x - 0.15, x + 0.15, y - 0.11, y + 0.11, back, back + 0.32, MAT.plug, 0.03)
      g.tube(path, 0.05, HALL.whip, 0.16, 6, undefined, 3)
      g.box(socket[0] - 0.14, socket[0] + 0.14, socket[1] - 0.1, socket[1] + 0.1, back, back + 0.24, MAT.plug, 0.03)
    }
  })
  /** Up along the side of the rack to the tray above it. */
  const rise = (x: number, y: number, lane: number, side: number, color: Material, radius: number) => {
    const out = back + 0.42 + lane * 0.09
    const edge = side * (2.66 + (lane % 3) * 0.08 + level * 0.02)
    g.box(x - 0.08, x + 0.08, y - 0.05, y + 0.05, back, back + 0.22, MAT.steel, 0)
    g.tube([[x, y, back + 0.2], [x, y, out], [edge, y + 0.1 + lane * 0.05, out], [edge, RACK.height + 0.5, out + 0.4], [edge, TRAY_Y + 0.12, out + 0.4]], radius, color, 0.2, 6, undefined, 3)
  }
  g.part('Fibers to the other servers', () => {
    ;[-0.38, -0.14, 0.14, 0.38].forEach((x, i) => {
      for (const half of [-0.045, 0.045]) rise(x + half, middle - 0.79, 2 + (i < 2 ? i : 3 - i) * 2 + (half > 0 ? 1 : 0), i < 2 ? -1 : 1, HALL.aqua, 0.032)
    })
  })
  g.part('Network cables', () => {
    for (const [x, side] of [[-1.61, -1], [1.14, 1]]) {
      rise(x, middle - 0.77, 0, side, HALL.supply, 0.04)
      rise(x + 0.22, middle - 0.77, 1, side, HALL.fiber, 0.032)
    }
    rise(-0.5, middle - 1.1, 6, -1, HALL.copperCable, 0.03)
  })
}

// ---- The cables above the racks ----

export const TRAY_Y = RACK.height + 2
/** The middle of the tray over each row, above the backs of the racks. */
export const TRAY_Z = ROW_Z + SERVER_BACK + 0.9
/** The tray that joins both rows with the switches. */
export const CROSS_X = NETWORK.x - RACK.width / 2

/** Open trays carry the cables over the racks. */
export function trays(g: Geometry) {
  const [half, far] = [0.9, RACK.width * 4]
  g.part('Cable trays', () => {
    for (const z of [-TRAY_Z, TRAY_Z]) {
      for (const s of SIDES) g.box(-far, far, TRAY_Y, TRAY_Y + 0.3, z + s * half - 0.04, z + s * half + 0.04, HALL.tray, 0)
      for (let x = -far + 0.5; x < far; x += 1.5) g.box(x - 0.08, x + 0.08, TRAY_Y, TRAY_Y + 0.06, z - half, z + half, HALL.tray, 0)
    }
    for (const s of SIDES) g.box(CROSS_X + s * half - 0.04, CROSS_X + s * half + 0.04, TRAY_Y, TRAY_Y + 0.3, -TRAY_Z, NETWORK.z, HALL.tray, 0)
    for (let z = -TRAY_Z + 1.5; z < NETWORK.z; z += 1.5) g.box(CROSS_X - half, CROSS_X + half, TRAY_Y, TRAY_Y + 0.06, z - 0.08, z + 0.08, HALL.tray, 0)
    for (const s of SIDES) g.box(networkX(1) - 2, networkX(NETWORK_RACKS) + 2, TRAY_Y, TRAY_Y + 0.3, NETWORK.z + s * half - 0.04, NETWORK.z + s * half + 0.04, HALL.tray, 0)
  })
  g.part('Cables above the racks', () => {
    for (let lane = 0; lane < 5; lane += 1) {
      const shift = (lane - 2) * 0.28
      const color = [HALL.aqua, HALL.supply, HALL.aqua, HALL.fiber, HALL.aqua][lane]
      for (const z of [-TRAY_Z, TRAY_Z]) g.tube([[-far + 1, TRAY_Y + 0.15, z + shift], [far - 1, TRAY_Y + 0.15, z + shift]], 0.1, color, 0, 6)
      g.tube([[CROSS_X + shift, TRAY_Y + 0.2, -TRAY_Z], [CROSS_X + shift, TRAY_Y + 0.2, NETWORK.z]], 0.1, color, 0, 6)
      g.tube([[networkX(1), TRAY_Y + 0.15, NETWORK.z + shift], [networkX(NETWORK_RACKS), TRAY_Y + 0.15, NETWORK.z + shift]], 0.1, color, 0, 6)
      // Down into every switch rack.
      for (const n of numbersTo(NETWORK_RACKS)) {
        const x = networkX(n) + 1.6 + shift
        g.tube([[x, TRAY_Y + 0.2, NETWORK.z], [x, NETWORK_HEIGHT - 0.2, NETWORK.z]], 0.1, color, 0, 6)
      }
    }
  })
}

// ---- The racks with the switches ----

export type DeviceKind = 'infiniband' | 'ethernet' | 'watch' | 'manager' | 'router' | 'panel' | 'shelf'
/** What stands in each switch rack: its first unit from the top, as in NVIDIA’s picture. */
export type Device = { kind: DeviceKind; name: string; from: number; units: number }
export const every = (kind: DeviceKind, name: string, from: number, count: number, step: number, units = 1): Device[] =>
  numbersTo(count).map((n) => ({ kind, name, from: from + (n - 1) * step, units }))
const COMPUTE = [...every('infiniband', 'InfiniBand switches for the GPUs', 2, 8, 2), ...every('manager', 'Network manager', 18, 1, 1), ...every('infiniband', 'InfiniBand switches for the GPUs', 20, 8, 2)]
const ENTRY = [
  ...every('infiniband', 'InfiniBand switches for the GPUs', 2, 8, 2),
  ...every('ethernet', 'Ethernet switches', 18, 3, 4, 2),
  ...every('ethernet', 'Entry switch', 30, 1, 1, 2),
  ...every('manager', 'Management servers', 33, 2, 2, 2),
]
const CONTENT: Device[][] = [
  COMPUTE,
  COMPUTE,
  ENTRY,
  ENTRY,
  [...every('infiniband', 'InfiniBand switches for the storage', 1, 12, 2), ...every('watch', 'Switches for the management ports', 26, 8, 2)],
]
/** The middle of a device, counted in units from the top. */
export const networkY = (from: number, units = 1) => unitY(NETWORK_UNITS + 2 - from - units) + (units * 0.4445) / 2
/** The front of the switch racks. They point to +z. */
export const NETWORK_FRONT = NETWORK.z - FRONT

export function networkRacks(g: Geometry, art: Art) {
  CONTENT.forEach((devices, i) => deviceRack(g, art, [networkX(i + 1), NETWORK.z], devices, (name) => `${name} ${i + 1}`))
}

/** One rack with devices whose fronts point to +z. */
export function deviceRack(g: Geometry, art: Art, [x, z]: [number, number], devices: Device[], nameOf = (name: string) => name) {
  const front = z - FRONT
  g.part('Rack', () => {
    cabinet(g, x, z, NETWORK_HEIGHT)
    g.box(x - 2.41, x + 2.41, unitY(1), unitY(NETWORK_UNITS + 1), front - 0.3, front - 0.2, PANEL, 0)
  })
  for (const name of new Set(devices.map((device) => device.name))) {
    g.part(nameOf(name), () => {
      for (const { kind, from, units } of devices.filter((device) => device.name === name)) {
        const [y, half] = [networkY(from, units), units * 0.4445 * 0.5 - 0.015]
        g.box(x - 2.41, x + 2.41, y - half, y + half, front - 6, front, DEVICE, 0, { faces: '+z', area: art[kind] })
      }
    })
  }
}

// ---- The phone ----

/** The phone with the question, and with the answer below it. */
export type Screen = 'asks' | 'reads'

export function table(g: Geometry) {
  const [x, y, z] = TABLE
  g.part('Table', () => {
    g.cylinder([x, y - 0.25, z], 3.4, 0.25, 1, WOOD, 40)
    g.cylinder([x, TERRACE + 0.2, z], 0.28, y - TERRACE - 0.45, 1, LEG, 16)
    g.cylinder([x, TERRACE, z], 1.9, 0.35, 1, LEG, 32)
  })
  g.part('Phone', () => {
    const [px, py, pz] = PHONE
    g.box(px - 0.355, px + 0.355, py - 0.735, py + 0.735, pz - 0.08, pz, PHONE_CASE, 0.018)
    g.box(px - 0.3, px + 0.3, y, y + 0.1, pz - 0.34, pz + 0.12, LEG, 0.03)
    g.box(px - 0.1, px + 0.1, y + 0.1, y + 0.7, pz - 0.2, pz - 0.08, LEG, 0.02)
  })
}
/** What the phone shows, a hair in front of its case. Only the parts with text come from the pictures. */
export function phoneScreen(g: Geometry, art: Art, name: Screen, shade: Shade) {
  const [half, top, z] = [0.34, PHONE[1] + 0.704, PHONE[2]]
  const page = material(CHAT_COLORS[shade].page, 0, 0.5)
  const scale = (2 * half) / 71
  const piece = (from: number, to: number, area?: Area) =>
    g.box(PHONE[0] - half, PHONE[0] + half, top - to * scale, top - from * scale, z, z + 0.006, page, 0, area && { faces: '+z', area })
  const text = name === 'reads' ? 90 : 50
  g.part('Phone', () => {
    piece(0, text, art[`${name} ${shade}`])
    piece(text, 125)
    piece(125, 147, art[`types ${shade}`])
  })
}
