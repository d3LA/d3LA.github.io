// The room and the racks. The rack follows Meta’s Open Rack V3. Sizes are Meta’s. Where the shelves stand
// in it is our own choice, because Meta only says that the switch is at the top.
import type { Geometry } from '../rack3d/geometry'
import { SIDES, type Art } from '../rack3d/parts/helpers'
import { MAT, material } from '../rack3d/parts/materials'
import { HALL } from '../hall3d/shapes/materials'
import type { Shade } from '../center3d/shapes/materials'
import { BAY, EMPTY, FRONT, RACK, RACKS_PER_COPY, ROOM, SERVER, SERVER_Y, SHELVES, STORAGE, SWITCH_HEIGHT, SWITCH_Y, numbersTo, rackX, storageX, unitY } from './layout'

const STEEL = material('#a7adb2', 0.6, 0.42)
const PANEL = material('#4a5056', 0.3, 0.5)
const SHELF = material('#8d9196', 0.9, 0.4)
const BAR = material('#c98a55', 1, 0.3)
const STORE = material('#b9bfc3', 0.3, 0.5)
const DRIVES = material('#5f676d', 0.3, 0.5)
const RUNNING = material('#7fd08c', 0, 0.4, 0.9)
const CABLE = material('#23262a', 0, 0.6)
const FLOORS = {
  light: { slab: material('#c3c8ca', 0, 0.75), joint: material('#aab0b3', 0, 0.8) },
  dark: { slab: material('#292824', 0, 0.75), joint: material('#1d1c19', 0, 0.8) },
}
const HALF = BAY / 2
const BACK = FRONT - SERVER.depth

export function room(g: Geometry, shade: Shade) {
  const { slab, joint } = FLOORS[shade]
  g.box(-ROOM.halfX, ROOM.halfX, -4, 0, -ROOM.halfZ, ROOM.halfZ, slab, 0.5)
  for (let x = -ROOM.halfX + 20; x < ROOM.halfX; x += 20) g.box(x - 0.12, x + 0.12, 0, 0.03, -ROOM.halfZ, ROOM.halfZ, joint, 0)
}

/** The frame of one rack with its panels and the copper bar that brings the power. */
export function frame(g: Geometry, x: number) {
  const [half, deep, top] = [RACK.width / 2 - 0.02, RACK.depth / 2, RACK.height]
  for (const s of SIDES) {
    const [near, far] = s < 0 ? [x - half, x - half + 0.28] : [x + half - 0.28, x + half]
    g.box(near, far, 0.2, top, deep - 0.4, deep, HALL.cabinet, 0.03)
    g.box(near, far, 0.2, top, -deep, -deep + 0.4, HALL.cabinet, 0.03)
    const [inner, outer] = s < 0 ? [x - half, x - half + 0.06] : [x + half - 0.06, x + half]
    g.box(inner, outer, 0.3, top, -deep + 0.4, deep - 0.4, HALL.cabinetSide, 0)
  }
  g.box(x - half, x + half, top - 0.3, top, -deep, deep, HALL.cabinet, 0.03)
  g.box(x - half, x + half, 0.2, unitY(0) - 0.02, -deep, deep, HALL.cabinet, 0.03)
  for (const [low, high] of EMPTY) g.box(x - HALF, x + HALF, unitY(low), unitY(high), FRONT - 0.12, FRONT, PANEL, 0.03)
  for (const y of SERVER_Y) g.box(x - HALF, x + HALF, y - SERVER.height / 2 - 0.05, y - SERVER.height / 2 - 0.01, BACK, FRONT - 0.3, SHELF, 0)
}

/** A device with a drawn front. */
function device(g: Geometry, x: number, low: number, high: number, depth: number, width: number, front: Art[string]) {
  g.box(x - width / 2, x + width / 2, low, high, FRONT - depth, FRONT, STEEL, 0, { faces: '+z', area: front })
}

export function powerShelves(g: Geometry, x: number, art: Art) {
  for (const unit of SHELVES.power) device(g, x, unitY(unit) + 0.01, unitY(unit) + 0.47, 7.89, BAY, art.power)
}
export function batteries(g: Geometry, x: number, art: Art) {
  for (const unit of SHELVES.battery) device(g, x, unitY(unit) + 0.01, unitY(unit + 2) - 0.01, 7.89, BAY, art.battery)
}
/** All devices in the rack take their power from this bar at the back. */
export const powerBar = (g: Geometry, x: number) => g.box(x - 0.13, x + 0.13, unitY(0), unitY(44), BACK - 0.5, BACK - 0.02, BAR, 0.02)

/** The switch at the top of a rack, which joins its two servers to the network. */
export function rackSwitch(g: Geometry, x: number, art: Art) {
  device(g, x, SWITCH_Y, SWITCH_Y + SWITCH_HEIGHT, 7.4, 4.83, art.rackSwitch)
  for (const s of SIDES) {
    const [near, far] = s < 0 ? [x - HALF, x - 2.42] : [x + 2.42, x + HALF]
    g.box(near, far, SWITCH_Y, SWITCH_Y + SWITCH_HEIGHT, FRONT - 0.12, FRONT - 0.04, PANEL, 0)
  }
}

/** Where the cable of each network card starts on the front, from the middle of the server. */
const PORTS = [-1.62, -0.61, 0.71, 1.62].flatMap((x) => [0.51, 0.73].map((y) => [x, y]))
/** Copper cables from the eight network cards of a server to the switch. They run up at both sides. */
export function serverCables(g: Geometry, server: number) {
  PORTS.forEach(([x, y], i) => {
    const side = x < 0 ? -1 : 1
    const lane = i % 4
    const from = SERVER_Y[server] + y
    const edge = side * (2.5 + lane * 0.1)
    const out = FRONT + 0.14 + server * 0.12
    const port = side * (0.32 + lane * 0.46 + server * 0.2)
    const to = SWITCH_Y + 0.3 + server * 0.62 + (lane % 2) * 0.3
    g.tube([[x, from, FRONT - 0.02], [x, from, out + lane * 0.03], [edge, from - 0.1, out + lane * 0.03], [edge, to, out + lane * 0.03], [port, to, out + lane * 0.03], [port, to, FRONT - 0.02]], 0.042, CABLE, 0.16, 5, undefined, 3)
    g.box(x - 0.1, x + 0.1, from - 0.055, from + 0.055, FRONT, FRONT + 0.1, MAT.steel, 0)
  })
}
/** Fibers go up from the switch to the rest of the network. */
export function fibers(g: Geometry, x: number) {
  for (let i = 0; i < 4; i += 1) {
    const at = x + 1.6 + i * 0.16
    g.tube([[at, SWITCH_Y + 1.5, FRONT - 0.02], [at, SWITCH_Y + 1.5, FRONT + 0.3], [at, RACK.height + 0.12, FRONT + 0.3], [at, RACK.height + 0.12, FRONT - 1.4], [at, RACK.height + 2, FRONT - 1.4]], 0.04, HALL.fiber, 0.2, 5, undefined, 3)
  }
}

/** The racks with the drives that keep the saved states. */
export function storage(g: Geometry) {
  g.part('Storage', () => {
    for (const rack of numbersTo(STORAGE.racks)) {
      const x = storageX(rack)
      g.box(x - 3.4, x + 3.4, 0, RACK.height, STORAGE.z - 5, STORAGE.z + 5, STORE, 0.1)
      for (let shelf = 0; shelf < 7; shelf += 1) g.box(x - 2.9, x + 2.9, 1.4 + shelf * 2.9, 3.8 + shelf * 2.9, STORAGE.z + 5, STORAGE.z + 5.1, DRIVES, 0)
    }
  })
}

/** One copy of the model from outside: eight racks with two closed servers each. */
export function copy(g: Geometry, art: Art) {
  g.part('Copy', () => {
    for (const rack of numbersTo(RACKS_PER_COPY)) {
      const x = rackX(rack)
      frame(g, x)
      powerShelves(g, x, art)
      batteries(g, x, art)
      device(g, x, SWITCH_Y, SWITCH_Y + SWITCH_HEIGHT, 7.4, 4.83, art.rackSwitch)
      SERVER_Y.forEach((y, server) => {
        device(g, x, y - SERVER.height / 2, y + SERVER.height / 2, SERVER.depth, BAY, art.server)
        g.box(x - 0.44, x - 0.34, y + 1.04, y + 1.14, FRONT, FRONT + 0.03, RUNNING, 0)
        // From here the cables look like one bundle at each side.
        for (const s of SIDES) g.box(x + s * 2.64 - 0.13, x + s * 2.64 + 0.13, y + 0.5, SWITCH_Y + 0.4 + server * 0.6, FRONT + 0.05, FRONT + 0.25, CABLE, 0)
      })
    }
  })
}
