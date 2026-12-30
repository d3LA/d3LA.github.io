// The training building: floors, walls, the rooms around the halls and the closed shell with its roof.
// The parts follow Meta’s descriptions. Their sizes and places are our own drawing.
import type { Geometry, Material } from '../../rack3d/geometry'
import { SIDES, both, type Art } from '../../rack3d/parts/helpers'
import { material } from '../../rack3d/parts/materials'
import { HALL as LOOK } from '../../hall3d/shapes/materials'
import { CARS, GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, pieces, wallX, wallZ } from '../../center3d/shapes/tools'
import { BRIDGE, CUT, FRONT_ROOMS, GROUND, HALL, HALL_STEP, LOFT, LOW_ROOF, MIDDLE, NETWORK_ROOM, OFFICES, POWER_ROOMS, ROOF, SPINE_ROOM, WING } from './layout'

export type Box = readonly [x0: number, x1: number, z0: number, z1: number]
const DESK = material('#d8d2c4', 0, 0.55)
const SEAT = material('#3f4a55', 0, 0.7)
const PALLET = material('#a57f4f', 0, 0.8)
const BOX = material('#b58c5c', 0, 0.85)
const PLANT = material('#5e8a4e', 0, 0.9)
const EDGE = 2

/** The walls of a room seen from inside. From outside they let the camera look in. */
export function roomWalls(g: Geometry, [x0, x1, z0, z1]: Box, look: { inside: Material; cap: Material }, height = CUT, low = 0) {
  wallX(g, x0, 1, z0, z1, low, height, look.inside)
  wallX(g, x1, -1, z0, z1, low, height, look.inside)
  wallZ(g, z0, 1, x0, x1, low, height, look.inside)
  wallZ(g, z1, -1, x0, x1, low, height, look.inside)
  for (const [a, b, c, d] of [[x0 - EDGE, x0, z0 - EDGE, z1 + EDGE], [x1, x1 + EDGE, z0 - EDGE, z1 + EDGE], [x0, x1, z0 - EDGE, z0], [x0, x1, z1, z1 + EDGE]]) flat(g, a, b, c, d, height, look.cap)
}
/** A door in a wall that faces along z. */
function door(g: Geometry, x: number, z: number, face: number, half: number, high = 12) {
  wallZ(g, z, face, x - half, x + half, 0, high, GEAR.gray)
  wallZ(g, z + face * 0.05, face, x - 0.15, x + 0.15, 0, high, GEAR.dark)
}
const slab = (g: Geometry, [x0, x1, z0, z1]: Box, shade: Shade) => g.box(x0, x1, GROUND - 3, -0.05, z0, z1, LOOKS[shade].edge, 0)

const HALL_BOXES = [0, HALL_STEP].map((x): Box => [x - HALL.halfX, x + HALL.halfX, -HALL.halfZ, HALL.halfZ])
/** The floors and the low walls of the south wing: two halls, the network room and the power rooms behind them. */
export function wing(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  g.part('Building', () => {
    slab(g, [WING.x[0], WING.x[1], WING.z[0], WING.z[1]], shade)
    flat(g, WING.x[0], WING.x[1], WING.z[0], WING.z[1], 0, look.cap)
  })
  for (const box of HALL_BOXES) {
    g.part('Hall', () => {
      const [x0, x1, z0, z1] = box
      flat(g, x0, x1, z0, z1, 0.05, look.floor)
      for (let x = x0 + 20; x < x1; x += 20) flat(g, x - 0.1, x + 0.1, z0, z1, 0.09, look.joint)
      for (let z = z0 + 20; z < z1; z += 20) flat(g, x0, x1, z - 0.1, z + 0.1, 0.09, look.joint)
      roomWalls(g, box, look)
      door(g, (x0 + x1) / 2 + (x0 < 0 ? 236 : -236), z0 + 0.1, 1, 9)
    })
    g.part('Power room', () => {
      const room: Box = [box[0], box[1], POWER_ROOMS.z[0], POWER_ROOMS.z[1]]
      flat(g, ...room, 0.05, look.partition)
      roomWalls(g, room, look, 8)
    })
  }
  g.part('Network room', () => {
    const room: Box = [NETWORK_ROOM.x[0], NETWORK_ROOM.x[1], NETWORK_ROOM.z[0], NETWORK_ROOM.z[1]]
    flat(g, ...room, 0.05, look.path)
    roomWalls(g, room, look, 9)
  })
  g.part('Corridor', () => flat(g, NETWORK_ROOM.x[0], NETWORK_ROOM.x[1], POWER_ROOMS.z[0], POWER_ROOMS.z[1], 0.05, look.path))
}

/** The middle part between the wings, with the room for the spine of the network. */
export function bridge(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  const [x0, x1] = BRIDGE.x
  g.part('Building', () => {
    slab(g, [x0, x1, BRIDGE.z[0], BRIDGE.z[1]], shade)
    flat(g, x0, x1, BRIDGE.z[0], BRIDGE.z[1], 0, look.cap)
  })
  g.part('Corridor', () => {
    for (const [a, b] of [[BRIDGE.z[0], SPINE_ROOM.z[0] - EDGE], [SPINE_ROOM.z[1] + EDGE, BRIDGE.z[1]]]) {
      flat(g, x0 + EDGE, x1 - EDGE, a, b, 0.05, look.path)
      roomWalls(g, [x0 + EDGE, x1 - EDGE, a, b], look, 9)
    }
  })
  g.part('Network core', () => {
    const room: Box = [x0 + EDGE, x1 - EDGE, SPINE_ROOM.z[0], SPINE_ROOM.z[1]]
    flat(g, ...room, 0.05, look.floor)
    roomWalls(g, room, look, 9)
  })
}

/** The rooms in front: deliveries, the entrance with its gates and the operations room. */
export function offices(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const [z0, z1] = OFFICES.z
  g.part('Building', () => {
    slab(g, [OFFICES.x[0], OFFICES.x[1], z0, z1], shade)
    flat(g, OFFICES.x[0], OFFICES.x[1], z0, z1, 0, look.cap)
  })
  const room = (name: string, [x0, x1]: readonly [number, number], fill: () => void) =>
    g.part(name, () => {
      const box: Box = [x0 + EDGE, x1 - EDGE, z0 + EDGE, z1 - EDGE]
      flat(g, ...box, 0.05, look.path)
      roomWalls(g, box, look)
      door(g, (x0 + x1) / 2, box[2] + 0.1, 1, 8)
      fill()
    })
  room('Receiving', FRONT_ROOMS.receiving, () => {
    const [x0] = FRONT_ROOMS.receiving
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 2; k += 1) {
      const [x, z] = [x0 + 17 + i * 20, z0 + 44 + k * 22]
      g.box(x - 6, x + 6, 0, 1.4, z - 6, z + 6, PALLET, 0)
      if ((i + 2 * k) % 5 !== 3) g.box(x - 5.6, x + 5.6, 1.4, 9 + ((i + k) % 2) * 6, z - 5.6, z + 5.6, BOX, 0.1)
    }
    // A finished rack waits to roll into the hall.
    for (const x of [x0 + 20, x0 + 30]) g.box(x - 3, x + 3, 0.6, 22.9, z0 + 14, z0 + 24.7, LOOK.cabinet, 0.05)
  })
  room('Entrance', FRONT_ROOMS.entrance, () => {
    const [x0, x1] = FRONT_ROOMS.entrance
    const middle = (x0 + x1) / 2
    g.box(middle - 13, middle + 13, 0, 10.5, z0 + 52, z0 + 57, DESK, 0.3)
    // Gates let one person through at a time.
    for (let i = 0; i < 6; i += 1) g.box(x0 + 11 + i * 12, x0 + 13 + i * 12, 0, 10, z0 + 24, z0 + 36, GEAR.steel, 0.2)
    for (const x of [x0 + 13, x1 - 13]) {
      g.box(x - 5, x + 5, 1, 4.4, z1 - 30, z1 - 24, SEAT, 0.5)
      g.cylinder([x, 0, z1 - 14], 1.8, 3.4, 1, GEAR.white, 14)
      g.cylinder([x, 3.4, z1 - 14], 3, 7, 1, PLANT, 9)
    }
  })
  room('Operations', FRONT_ROOMS.operations, () => {
    const [x0, x1] = FRONT_ROOMS.operations
    wallZ(g, z0 + EDGE + 0.3, 1, x0 + 10, x1 - 10, 6, 22, GEAR.dark, art.screens)
    for (let row = 0; row < 3; row += 1) for (let i = 0; i < 3; i += 1) {
      const [x, z] = [x0 + 21 + i * 28, z0 + 34 + row * 24]
      g.box(x - 9, x + 9, 7, 7.5, z - 4, z + 4, DESK, 0.1)
      both((s) => {
        g.box(x + s * 8.6 - 0.2, x + s * 8.6 + 0.2, 0, 7, z - 3.4, z + 3.4, GEAR.steel, 0)
        g.box(x + s * 4.2 - 3, x + s * 4.2 + 3, 8.4, 12, z - 2.4, z - 2.1, GEAR.black, 0)
      })
      g.box(x - 2.4, x + 2.4, 4.4, 5, z + 7, z + 11.6, SEAT, 0.3)
      g.box(x - 2.4, x + 2.4, 5, 10, z + 11.2, z + 11.8, SEAT, 0.2)
    }
  })
}

// ---- The closed building ----

const LONG = 100
/** Outer walls around a rectangle, from the ground to its roof. */
function walls(g: Geometry, [x0, x1, z0, z1]: Box, low: number, high: number, look: Material, ribs: Art[string]) {
  for (const [z, face] of [[z0, -1], [z1, 1]]) pieces(x0, x1, LONG, (a, b) => wallZ(g, z, face, a, b, low, high, look, ribs))
  for (const [x, face] of [[x0, -1], [x1, 1]]) pieces(z0, z1, LONG, (a, b) => wallX(g, x, face, a, b, low, high, look, ribs))
}
function roof(g: Geometry, [x0, x1, z0, z1]: Box, y: number, shade: Shade) {
  const look = LOOKS[shade]
  g.box(x0, x1, y - 1, y, z0, z1, look.roof, 0)
  for (const [a, b, c, d] of [[x0, x1, z0, z0 + 4], [x0, x1, z1 - 4, z1], [x0, x0 + 4, z0, z1], [x1 - 4, x1, z0, z1]]) g.box(a, b, y, y + 6, c, d, look.parapet, 0.3)
  pieces(x0, x1, 110, (a) => a > x0 && flat(g, a - 0.8, a + 0.8, z0 + 4, z1 - 4, y + 0.2, look.joint))
}

/** The whole building from outside, with the slats for the fresh air and the fans that let the warm air out. */
export function shell(g: Geometry, art: Art, shade: Shade, name: string) {
  const look = LOOKS[shade]
  const night = shade === 'dark'
  const ribs = art[night ? 'ribsNight' : 'ribsDay']
  g.part(name, () => {
    for (const north of [false, true]) {
      const turn = ([x0, x1, z0, z1]: Box): Box => (north ? [2 * MIDDLE.x - x1, 2 * MIDDLE.x - x0, 2 * MIDDLE.z - z1, 2 * MIDDLE.z - z0] : [x0, x1, z0, z1])
      const box = turn([WING.x[0], WING.x[1], WING.z[0], WING.z[1]])
      walls(g, box, GROUND, ROOF, look.parapet, ribs)
      roof(g, box, ROOF, shade)
      // The seam between the halls and the cooling floor.
      const [x0, x1, z0, z1] = box
      for (const [z, s] of [[z0, -1], [z1, 1]]) g.box(x0, x1, LOFT - 3, LOFT, Math.min(z, z + s * 1.5), Math.max(z, z + s * 1.5), look.cap, 0)
      // Slats on the side of the yard. Air comes in over the power rooms.
      const [slats, out] = north ? [z1 + 0.6, 1] : [z0 - 0.6, -1]
      for (const x of [0, HALL_STEP]) pieces(x - 280, x + 280, 70, (a, b) => wallZ(g, slats, out, a + 1.5, b - 1.5, LOFT + 6, ROOF - 10, GEAR.gray, art.slats))
      // Fans for the warm air at both ends.
      for (const [x, s] of [[x0, -1], [x1, 1]]) for (const z of [-105, -35, 35, 105]) {
        const at = north ? 2 * MIDDLE.z - z : z
        wallX(g, x + s * 0.6, s, at - 14, at + 14, LOFT + 8, LOFT + 36, GEAR.gray, art.outFan)
      }
    }
    const middle: Box = [BRIDGE.x[0], BRIDGE.x[1], BRIDGE.z[0], BRIDGE.z[1]]
    walls(g, middle, GROUND, LOW_ROOF, look.parapet, ribs)
    roof(g, middle, LOW_ROOF, shade)
    // The rooms where the fibers from outside arrive stand on top of the network core.
    const top: Box = [MIDDLE.x - 60, MIDDLE.x + 60, MIDDLE.z - 50, MIDDLE.z + 50]
    walls(g, top, LOW_ROOF, LOW_ROOF + 34, look.parapet, ribs)
    roof(g, top, LOW_ROOF + 34, shade)
    const front: Box = [OFFICES.x[0], OFFICES.x[1], OFFICES.z[0], OFFICES.z[1]]
    walls(g, front, GROUND, 48, look.parapet, ribs)
    roof(g, front, 48, shade)
    const z = OFFICES.z[1] + 0.5
    for (const [a, b] of [FRONT_ROOMS.entrance, FRONT_ROOMS.operations]) pieces(a + 4, b - 4, 40, (c, d) => wallZ(g, z, 1, c, d, 1, 40, look.parapet, art[night ? 'glassNight' : 'glassDay']))
    for (const x of DOCKS) wallZ(g, z, 1, x - 14, x + 14, GROUND + 6, 34, GEAR.gray, art.dockDoor)
  })
}
const DOCKS = [232, 275]

/** A truck at the dock and the cars of the people who work here. */
export function vehicles(g: Geometry) {
  g.part('Trucks', () => {
    const [x, back] = [DOCKS[0], OFFICES.z[1] + 3]
    g.box(x - 12.5, x + 12.5, 9, 36, back, back + 76, GEAR.white, 0.4)
    g.box(x - 11.6, x + 11.6, 4, 30, back + 80, back + 101, GEAR.supply, 1.6)
    g.box(x - 10, x + 10, 16, 26, back + 100.4, back + 101.4, GEAR.black, 0.3)
    for (const z of [14, 27, 68, 92]) both((s) => g.cylinder([x + s * 11 - 1.5, 3, back + z], 5, 3, 0, GEAR.black, 14))
  })
  g.part('', () => {
    for (const [i, paint] of [[0, 1], [1, 5], [3, 4], [4, 0], [6, 3], [7, 2], [9, 6]] as const) {
      const [x, z] = [560 + i * 28, 250]
      g.box(x - 9, x + 9, 1, 7, z - 22, z + 22, CARS[paint], 2)
      g.box(x - 7.6, x + 7.6, 7, 12.4, z - 13, z + 10, GEAR.black, 2)
    }
  })
}
/** Posts that carry the roof of the halls and the cooling floor above. */
export function columns(g: Geometry) {
  g.part('', () => {
    for (const s of SIDES) for (let i = 0; i <= 6; i += 1) {
      const x = -280 + i * 93.3
      g.box(x - 1.6, x + 1.6, 0, CUT, s * 166 - 1.6, s * 166 + 1.6, GEAR.steel, 0)
    }
  })
}
