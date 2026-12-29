// The walls, the roofs and the middle part of the building.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { HALLS, ROOMS, SPINE, WALL_HEIGHT, hallPlace, HALL } from '../layout'
import { GEAR, type LookSet, type Shade } from './materials'
import { flat, house, pieces, roofOver, wallX, wallZ } from './tools'

type Box = [number, number, number, number]
export const hallBox = (hall: number): Box => {
  const { x, z } = hallPlace(hall)
  return [x - HALL.x, x + HALL.x, z - HALL.z, z + HALL.z]
}
export const SPINE_BOX: Box = [-SPINE.x, SPINE.x, SPINE.north, SPINE.south]

export function shell(g: Geometry, art: Art, look: LookSet, shade: Shade) {
  const outside = { material: look.parapet, area: art[shade === 'dark' ? 'facadeNight' : 'facadeDay'] }
  for (let hall = 1; hall <= HALLS; hall += 1) {
    g.part(`Hall ${hall}`, () => house(g, hallBox(hall), WALL_HEIGHT, outside, look.inside, look.cap))
  }
  g.part('', () => {
    house(g, SPINE_BOX, WALL_HEIGHT + 1.5, outside, look.inside, look.cap)
    flat(g, -SPINE.x + 0.5, SPINE.x - 0.5, SPINE.north + 0.5, SPINE.south - 0.5, 0.22, look.floor)
    for (const [z] of [ROOMS.coreNorth, ROOMS.center, ROOMS.coreSouth, ROOMS.offices]) {
      g.box(-SPINE.x, SPINE.x, 0.2, 4.4, z - 0.12, z + 0.12, look.partition, 0)
    }
  })
  g.part('Loading docks', () => {
    for (let i = 0; i < 6; i += 1) {
      const x = -27.5 + i * 11
      wallZ(g, SPINE.north - 0.05, -1, x - 2.2, x + 2.2, 0.9, 5.2, GEAR.gray, art.dockDoor)
      g.box(x - 2.6, x + 2.6, 5.3, 5.6, SPINE.north - 2, SPINE.north, look.parapet, 0.05)
    }
    // Two trucks give a sense of size.
    for (const x of [-16.5, 16.5]) {
      g.box(x - 1.25, x + 1.25, 1.1, 3.9, SPINE.north - 14.5, SPINE.north - 0.9, GEAR.white, 0.06)
      g.box(x - 1.2, x + 1.2, 0.6, 3.2, SPINE.north - 17.4, SPINE.north - 15.1, GEAR.supply, 0.2)
      for (const z of [2.6, 4, 13.4, 16.6]) both((s) => g.cylinder([x + s * 1.1 - 0.12, 0.55, SPINE.north - z], 0.5, 0.24, 0, GEAR.black, 10))
    }
  })
  g.part('Entrance', () => {
    g.box(-15, 15, 5, 5.5, SPINE.south - 0.5, SPINE.south + 8, look.parapet, 0.08)
    for (const x of [-13.5, -4.5, 4.5, 13.5]) g.cylinder([x, 0.2, SPINE.south + 7], 0.22, 4.8, 1, GEAR.steel, 10)
    // The guard house and the barrier at the road.
    g.box(-13, -9, 0.2, 3.4, 249, 254, look.parapet, 0.06)
    g.box(-13.6, -8.4, 3.4, 3.7, 248.4, 254.6, look.roof, 0.05)
    g.box(-8.8, 7, 1.05, 1.2, 251, 251.15, GEAR.back, 0.02)
  })
}

export function roof(g: Geometry, box: Box, y: number, look: LookSet) {
  g.part('Roof', () => {
    roofOver(g, box, y, look)
    // Air intakes in two lines.
    const [x0, x1, z0, z1] = box
    pieces(x0 + 6, x1 - 6, 14, (a) => {
      for (const z of [z0 + 8, z1 - 8]) {
        g.box(a + 3, a + 8, y + 0.5, y + 2.3, z - 1.6, z + 1.6, look.parapet, 0.08)
        g.box(a + 3.4, a + 7.6, y + 2.3, y + 2.5, z - 1.2, z + 1.2, GEAR.dark, 0.04)
      }
    })
  })
}

// ---- The middle of the building ----

const CABINET = 0.8
/** Double rows of racks that run from west to east. `z` is the middle of the hot aisle. */
function rackRows(g: Geometry, z: number, blocks: [from: number, count: number][], faces: string[], art: Art) {
  both((s) => {
    for (const [from, count] of blocks) {
      const [a, b] = [z + s * 0.9, z + s * 2.1].sort((p, q) => p - q)
      g.box(from, from + count * CABINET, 0.2, 2.5, a, b, GEAR.black, 0)
      for (let i = 0; i < count; i += 1) {
        const x = from + i * CABINET
        wallZ(g, z + s * 2.11, s, x + 0.01, x + 0.79, 0.23, 2.48, GEAR.black, art[faces[Math.floor(i / 4) % faces.length]])
      }
    }
  })
  for (const [from, count] of blocks) {
    const to = from + count * CABINET
    for (const x of [from - 0.06, to + 0.06]) g.box(x - 0.05, x + 0.05, 0.2, 2.7, z - 1, z + 1, GEAR.white, 0)
    flat(g, from, to, z - 2.6, z - 2.2, 3, GEAR.fiber)
    flat(g, from, to, z + 2.2, z + 2.6, 3, GEAR.fiber)
    for (const x of [from + 1, (from + to) / 2, to - 1]) g.box(x - 0.1, x + 0.1, 2.9, 2.98, z - 2.7, z + 2.7, GEAR.tray, 0)
  }
}

export const CENTER_ROWS = [-14, -5, 5, 14]
/** The front of the rack that fails in Break something. */
export const SPINE_RACK: Vec3 = [6, 2.5, 7.12]
export const CENTER_BLOCKS: [number, number][] = [[-24.8, 28], [2.4, 28]]
/** The rows of the two network cores, counted from the network spine outward. */
export const CORE_ROWS = [30, 39, 48, 57, 66, 75]
const CORE_BLOCK: [number, number][] = [[-14.4, 36]]

export function spineInside(g: Geometry, art: Art) {
  g.part('Network spine', () => {
    for (const z of CENTER_ROWS) rackRows(g, z, CENTER_BLOCKS, ['spineCabinet'], art)
  })
  // One rack again, a little larger, so it can turn red by itself.
  g.part('Spine switch rack', () => {
    const [x, , z] = SPINE_RACK
    g.box(x - 0.41, x + 0.41, 0.2, 2.53, z - 1.24, z, GEAR.black, 0)
    wallZ(g, z + 0.02, 1, x - 0.39, x + 0.39, 0.23, 2.48, GEAR.black, art.spineCabinet)
  })
  for (const [n, s] of [[1, -1], [2, 1]]) {
    const name = n === 1 ? 'north' : 'south'
    g.part(`Network core ${name}`, () => {
      CORE_ROWS.forEach((z, i) => {
        const faces = i < 2 ? ['switchCabinet'] : n === 1 ? ['storageCabinet'] : ['serverCabinet']
        rackRows(g, s * z, CORE_BLOCK, faces, art)
      })
    })
  }
  g.part('Fiber routes', () => {
    both((s) => {
      for (const z of [-55, 55]) {
        flat(g, ...sorted(s * 22, s * SPINE.x), z - 1.1, z + 1.1, 4.3, GEAR.fiber)
        flat(g, s * 24 - 1.1, s * 24 + 1.1, ...sorted(z, Math.sign(z) * 8), 4.32, GEAR.fiber)
      }
      flat(g, s * 24 - 1.1, s * 24 + 1.1, -14, 14, 4.31, GEAR.fiber)
      for (const z of CENTER_ROWS) flat(g, ...sorted(0, s * 24), z - 0.6, z + 0.6, 4.3, GEAR.fiber)
    })
  })
}
const sorted = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a])

/** The rooms where the fibers of the carriers come in, on opposite sides of the building. */
export function fiberRooms(g: Geometry, art: Art, look: LookSet) {
  for (const [name, s] of [['west', -1], ['east', 1]] as const) {
    const [x0, x1] = sorted(s * 27, s * 37)
    const [z0, z1] = sorted(s * 21, s * 34)
    g.part(`Fiber entrance ${name}`, () => {
      g.box(x0, x1, 0.2, 3.6, s * 34 - 0.1, s * 34 + 0.1, look.partition, 0)
      g.box(s * 27 - 0.1, s * 27 + 0.1, 0.2, 3.6, z0, z1, look.partition, 0)
      for (let i = 0; i < 4; i += 1) {
        const x = s * 29 + s * i * 1.9
        g.box(x - 0.4, x + 0.4, 0.2, 2.5, s * 30 - 1.6, s * 30 + 1.6, GEAR.black, 0)
        both((f) => wallX(g, x + f * 0.41, f, s * 30 - 1.5, s * 30 + 1.5, 0.3, 2.4, GEAR.black, art.switchCabinet))
      }
    })
  }
}

export function offices(g: Geometry, look: LookSet) {
  g.part('Operations center', () => {
    const [z0, z1] = ROOMS.offices
    for (const x of [-22, -8, 8, 22]) g.box(x - 0.1, x + 0.1, 0.2, 3.4, z0, z1 - 14, look.partition, 0)
    // Desks in rows and a wall of screens.
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 4; i += 1) {
        const [x, z] = [-5.4 + i * 3.6, z0 + 7 + row * 4]
        g.box(x - 1.3, x + 1.3, 0.9, 1, z - 0.5, z + 0.5, GEAR.white, 0.02)
        g.box(x - 0.9, x + 0.9, 1, 1.6, z - 0.3, z - 0.24, GEAR.black, 0.02)
      }
    }
    g.box(-6.5, 6.5, 1.2, 3.6, z0 + 0.4, z0 + 0.5, GEAR.lamp, 0)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i += 1) g.box(s * 15 - 4, s * 15 + 4, 0.9, 1, z0 + 3 + i * 3.4, z0 + 4 + i * 3.4, GEAR.white, 0.02)
    }
  })
}
