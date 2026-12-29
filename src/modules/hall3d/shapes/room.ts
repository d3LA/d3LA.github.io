// The room: floor, walls, ceiling, fan walls, coolant units and the sealed hot aisles.
// Walls and ceiling are drawn from the inside only, so the ones in front of the camera disappear.
import type { Geometry, Material } from '../../rack3d/geometry'
import { both, sideBox, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { CEILING, CORRIDOR_X, GALLERY_X, HOT_HALF, POD_Z, ROW_END, WALL_X, WALL_Z } from '../layout'
import { HALL } from './materials'

const TILE = 24
/** The middle of every cold aisle. */
export const COLD_Z = [-97, -31, 31, 97]
const WALL = 1

type Room = { left: number; right: number }
const ROOMS: Room[] = [
  { left: -GALLERY_X, right: -WALL_X - WALL },
  { left: -WALL_X, right: WALL_X },
  { left: WALL_X + WALL, right: GALLERY_X },
  { left: GALLERY_X + WALL, right: CORRIDOR_X },
]

/** Covers an area with square tiles. The last ones are cut to size. */
function tiles(x0: number, x1: number, z0: number, z1: number, put: (x: number, z: number, x1: number, z1: number) => void) {
  for (let x = x0; x < x1; x += TILE) {
    for (let z = z0; z < z1; z += TILE) put(x, z, Math.min(x + TILE, x1), Math.min(z + TILE, z1))
  }
}

export function floor(g: Geometry, art: Art, isDark: boolean) {
  const [left, top, right, bottom] = art[isDark ? 'floorDark' : 'floorLight']
  const slab = isDark ? HALL.slabDark : HALL.slabLight
  g.part('Floor', () => {
    tiles(-GALLERY_X, CORRIDOR_X, -WALL_Z, WALL_Z, (x, z, x1, z1) => {
      const [u, v] = [left + ((right - left) * (x1 - x)) / TILE, top + ((bottom - top) * (z1 - z)) / TILE]
      g.quad([[x, 0, z1], [x1, 0, z1], [x1, 0, z], [x, 0, z]], [0, 1, 0], slab, [[left, v], [u, v], [u, top], [left, top]])
    })
    g.box(-GALLERY_X - 1.5, CORRIDOR_X + 1.5, -3, -0.05, -WALL_Z - 1.5, WALL_Z + 1.5, slab, 0.1)
  })
}

export function walls(g: Geometry, art: Art, isDark: boolean) {
  const wall = isDark ? HALL.wallDark : HALL.wallLight
  const cap = isDark ? HALL.capDark : HALL.capLight
  const acrossX = (x: number, faces: 1 | -1, z0: number, z1: number, material: Material) => {
    const corners: Vec3[] = [[x, 0, z1], [x, 0, z0], [x, CEILING, z0], [x, CEILING, z1]]
    g.quad(faces > 0 ? corners : corners.reverse(), [faces, 0, 0], material)
  }
  const acrossZ = (z: number, faces: 1 | -1, x0: number, x1: number, material: Material) => {
    const corners: Vec3[] = [[x0, 0, z], [x1, 0, z], [x1, CEILING, z], [x0, CEILING, z]]
    g.quad(faces > 0 ? corners : corners.reverse(), [0, 0, faces], material)
  }
  g.part('', () => {
    for (const { left, right } of ROOMS) {
      acrossX(left, 1, -WALL_Z, WALL_Z, wall)
      acrossX(right, -1, -WALL_Z, WALL_Z, wall)
      acrossZ(-WALL_Z, 1, left, right, wall)
      acrossZ(WALL_Z, -1, left, right, wall)
    }
    // The cut edge of the walls.
    const y = CEILING
    const edge = (x0: number, x1: number, z0: number, z1: number) =>
      g.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], cap)
    for (const x of [-GALLERY_X - WALL, -WALL_X - WALL, WALL_X, GALLERY_X, CORRIDOR_X]) {
      edge(x, x + WALL, -WALL_Z - WALL, WALL_Z + WALL)
    }
    edge(-GALLERY_X, CORRIDOR_X, -WALL_Z - WALL, -WALL_Z)
    edge(-GALLERY_X, CORRIDOR_X, WALL_Z, WALL_Z + WALL)
  })
  g.part('Door', () => {
    for (const [x, faces] of [[20, 1], [-60, -1], [111, 1], [139, 1]] as const) {
      const z = faces > 0 ? -WALL_Z + 0.3 : WALL_Z - 0.3
      const [left, top, right, bottom] = art.door
      const corners: Vec3[] = [[x - 9, 0, z], [x + 9, 0, z], [x + 9, 23, z], [x - 9, 23, z]]
      const places: [number, number][] = [[left, bottom], [right, bottom], [right, top], [left, top]]
      if (faces > 0) g.quad(corners, [0, 0, 1], wall, places)
      else g.quad(corners.reverse(), [0, 0, -1], wall, places.reverse())
    }
  })
}

/** Seen from below only. The hot aisles open into the space above it. */
export function ceiling(g: Geometry, art: Art) {
  const place = (x: number, z: number, x1: number, z1: number, y: number, material: Material, name?: string) => {
    const corners: Vec3[] = [[x, y, z], [x1, y, z], [x1, y, z1], [x, y, z1]]
    if (!name) {
      g.quad(corners, [0, -1, 0], material)
      return
    }
    const [left, top, right, bottom] = art[name]
    const [u, v] = [left + ((right - left) * (x1 - x)) / TILE, top + ((bottom - top) * (z1 - z)) / TILE]
    g.quad(corners, [0, -1, 0], material, [[left, top], [u, top], [u, v], [left, v]])
  }
  g.part('', () => {
    tiles(-GALLERY_X, CORRIDOR_X, -WALL_Z, WALL_Z, (x, z, x1, z1) =>
      place(x, z, x1, z1, CEILING, HALL.wallLight, 'ceiling'))
    for (const z of POD_Z) {
      tiles(-ROW_END, ROW_END, z - HOT_HALF, z + HOT_HALF, (x, a, x1, b) =>
        place(x, a, x1, b, CEILING - 0.1, HALL.duct, 'returnGrille'))
    }
  })
  g.part('', () => {
    for (const z of [...COLD_Z, -118, 118]) {
      for (let x = -84; x < 84; x += 14) place(x + 1, z - 0.8, x + 13, z + 0.8, CEILING - 0.4, HALL.lamp)
    }
    for (const z of POD_Z) {
      for (let x = -56; x < 56; x += 28) place(x + 6, z - 0.4, x + 22, z + 0.4, CEILING - 0.4, HALL.lamp)
    }
    for (const x of [-111, 111, 142]) {
      for (let z = -120; z < 120; z += 24) place(x - 0.8, z + 4, x + 0.8, z + 20, CEILING - 0.4, HALL.lamp)
    }
  })
}

/** Panels that close a hot aisle at both ends and lead the hot air up to the ceiling. */
export function containment(g: Geometry) {
  const top = CEILING - 0.6
  g.part('Sealed hot aisle', () => {
    both((s) => {
      for (let x = -ROW_END; x < ROW_END - 1; x += 15.5) {
        const z = s * (HOT_HALF + 0.2)
        g.box(x + 0.15, x + 15.35, 23.2, top, z - 0.12, z + 0.12, HALL.glass, 0.12)
      }
      for (let z = -HOT_HALF; z < HOT_HALF; z += 10) {
        sideBox(g, s, ROW_END - 0.2, ROW_END + 0.05, 23.2, top, z + 0.1, z + 9.9, HALL.glass, 0.12)
        sideBox(g, s, ROW_END - 0.2, ROW_END + 0.05, 0.3, 22.8, z + 0.1, z + 9.9, HALL.glass, 0.16)
      }
    })
  })
}

/** The solid frame of the pod. */
export function podFrame(g: Geometry) {
  g.part('', () => {
    both((s) => {
      for (const z of [-HOT_HALF, 0, HOT_HALF]) {
        sideBox(g, s, ROW_END - 0.3, ROW_END + 0.2, 0, 23.2, z - 0.25, z + 0.25, HALL.white, 0.05)
      }
      sideBox(g, s, ROW_END - 0.3, ROW_END + 0.2, 22.8, 23.4, -HOT_HALF, HOT_HALF, HALL.white, 0.05)
      g.box(-ROW_END, ROW_END, 23, 23.5, s * (HOT_HALF + 0.2) - 0.25, s * (HOT_HALF + 0.2) + 0.25, HALL.white, 0.05)
      sideBox(g, s, ROW_END + 0.05, ROW_END + 0.4, 10, 13, 0.6, 0.9, HALL.clamp, 0.05)
    })
  })
}

/** A fan wall. It stands in the gallery and blows through the wall toward +x. */
export function fanWall(g: Geometry, art: Art) {
  g.part('Fan wall', () => {
    const [columns, rows, size] = [5, 3, 8.8]
    const half = (columns * size) / 2
    g.box(-16, 0, 0.6, 29.4, -half - 0.6, half + 0.6, HALL.white, 0.15)
    g.box(0, 0.4, 0, 29.8, -half - 1, half + 1, HALL.tapOff, 0.1)
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        const z = -half + i * size
        const y = 1.6 + j * 9.2
        g.box(0.4, 0.9, y, y + size, z + 0.1, z + size - 0.1, HALL.tapOff, 0.1, { faces: '+x', area: art.wallFan })
      }
    }
    for (const [z, material] of [[-6, HALL.supply], [6, HALL.back]] as const) {
      g.tube([[-8, 29.4, z], [-8, 33.4, z], [-24, 33.4, z]], 0.8, material, 2, 12, undefined, 5)
      g.cylinder([-8, 29.4, z], 1, 0.6, 1, HALL.clamp, 14)
    }
  })
}

/** The chilled water pipes along one gallery, 24 units behind the fan walls. */
export function galleryPipes(g: Geometry) {
  g.part('Chilled water for the fan walls', () => {
    for (const [y, shift, material] of [[33.4, -6, HALL.supply], [36.4, 6, HALL.back]] as const) {
      g.tube([[-24, y, -WALL_Z], [-24, y, POD_Z[2] + 10]], 0.9, material, 0.1, 14, undefined, 1)
      if (y > 34) for (const z of POD_Z) g.tube([[-24, y, z + shift], [-24, 33.4, z + shift]], 0.8, material, 0.1, 12, undefined, 1)
    }
  })
}

/** A coolant distribution unit with its front toward +x. */
export function coolantUnit(g: Geometry, art: Art) {
  g.part('Coolant unit', () => {
    g.box(-4.7, 4.7, 0.5, 21.8, -6.3, 6.3, HALL.white, 0.2, { faces: '+x', area: art.coolantUnit })
    g.box(-4.4, 4.4, 0, 0.5, -6, 6, HALL.cabinet, 0.05)
    g.box(-4.75, -4.65, 2, 20, -5.6, 5.6, HALL.duct, 0.05)
  })
}
