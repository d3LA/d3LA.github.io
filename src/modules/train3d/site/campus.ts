// The land around the buildings: roads, trees, the substation and the fiber from outside. Only the parts are
// public. Where they stand is our own drawing.
import { seededRandom } from '../../rack3d/drawings'
import { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { plant, slab } from '../../center3d/shapes/ground'
import { flat, pieces } from '../../center3d/shapes/tools'
import { BUILDINGS, CAMPUS, FIBER_IN, GROUND, METER, MIDDLE, SUBSTATION, WING } from './layout'

const { x: SX, z: SZ } = SUBSTATION
/** Half the substation. */
export const YARD = { x: 520, z: 250 } as const
export const BUS = { y: 100, z: SZ - 90 } as const
export const GRID_X = [-330, -110, 110, 330]
export const LINE_X = [SX - 380, SX + 380]
const FAR = -4100
const halfX = (WING.x[1] - WING.x[0]) / 2
const halfZ = WING.z[1] - MIDDLE.z

export function campus(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  const [x0, x1] = CAMPUS.x
  const [z0, z1] = CAMPUS.z
  g.part('', () => {
    slab(g, [x0, x1, z0, z1], 180, GROUND - 1.2, 46, look.grass, look.edge)
    for (const { x, z } of BUILDINGS) {
      const [mx, mz] = [x + MIDDLE.x, z + MIDDLE.z]
      slab(g, [mx - halfX - 90, mx + halfX + 90, mz - halfZ - 60, mz + halfZ + 210], 70, GROUND - 0.6, 0.6, look.yard, look.yard)
      flat(g, mx - 140, mx + 140, mz + halfZ + 115, mz + halfZ + 196, GROUND - 0.3, look.path)
      flat(g, mx + 200, mx + 520, mz + halfZ + 40, mz + halfZ + 120, GROUND - 0.3, look.road)
      for (let i = 0; i <= 11; i += 1) flat(g, mx + 201 + i * 28.9 - 0.6, mx + 201 + i * 28.9 + 0.6, mz + halfZ + 44, mz + halfZ + 100, GROUND - 0.1, look.line)
    }
  })
  g.part('', () => {
    const road = (a: number, b: number, c: number, d: number) => {
      flat(g, a, b, c, d, GROUND + 0.1, look.road)
      const isAcross = b - a > d - c
      const middle = isAcross ? (c + d) / 2 : (a + b) / 2
      if (isAcross) pieces(a, b, 90, (p, q) => flat(g, p, p + (q - p) * 0.5, middle - 1.2, middle + 1.2, GROUND + 0.3, look.line))
      else pieces(c, d, 90, (p, q) => flat(g, middle - 1.2, middle + 1.2, p, p + (q - p) * 0.5, GROUND + 0.3, look.line))
    }
    road(x0, x1, 560, 640)
    road(x0 + 120, x1 - 120, -1500, -1440)
    road(x0 + 120, x1 - 120, -2560, -2500)
    for (const x of [x0 + 150, MIDDLE.x - 950, MIDDLE.x + 950, x1 - 150]) road(x - 30, x + 30, -2500, 560)
  })
}

/** Trees along the edge and between the buildings, drawn in meters. */
export function trees(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  const random = seededRandom(23)
  const inMeters = new Geometry()
  const tree = (x: number, z: number) => plant(inMeters, look, random, x / METER, z / METER, 0.9 + random() * 0.8)
  const isFree = (x: number, z: number) =>
    BUILDINGS.every((home) => Math.abs(x - home.x - MIDDLE.x) > halfX + 110 || z - home.z - MIDDLE.z > halfZ + 230 || z - home.z - MIDDLE.z < -halfZ - 90) &&
    (Math.abs(x - SX) > YARD.x + 70 || Math.abs(z - SZ) > YARD.z + 90) &&
    [600, -1470, -2530].every((road) => Math.abs(z - road) > 90) &&
    [CAMPUS.x[0] + 150, MIDDLE.x - 950, MIDDLE.x + 950, CAMPUS.x[1] - 150].every((road) => Math.abs(x - road) > 75) &&
    LINE_X.every((line) => Math.abs(x - line) > 120 || z > SZ)
  g.part('', () => {
    for (let i = 0; i < 620; i += 1) {
      const [x, z] = [CAMPUS.x[0] + 60 + random() * (CAMPUS.x[1] - CAMPUS.x[0] - 120), CAMPUS.z[0] + 60 + random() * (CAMPUS.z[1] - CAMPUS.z[0] - 120)]
      if (isFree(x, z)) tree(x, z)
    }
    g.copy(inMeters, [0, GROUND, 0], METER)
  })
}

/** The place where the lines of the power company end. */
export function substation(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  g.part('Substation', () => {
    flat(g, SX - YARD.x, SX + YARD.x, SZ - YARD.z, SZ + YARD.z, GROUND - 0.2, look.joint)
    for (const [x, z, a, b] of [[SX, SZ - YARD.z, YARD.x, 0], [SX, SZ + YARD.z, YARD.x, 0], [SX - YARD.x, SZ, 0, YARD.z], [SX + YARD.x, SZ, 0, YARD.z]]) {
      for (const y of [4, 14, 24]) g.box(x - a - 0.3, x + a + 0.3, y, y + 0.6, z - b - 0.3, z + b + 0.3, GEAR.steel, 0)
      const count = (a || b) / 20
      for (let i = 0; i <= count; i += 1) {
        const [px, pz] = [x - a + (i * 2 * a) / count, z - b + (i * 2 * b) / count]
        g.box(px - 0.7, px + 0.7, GROUND, 25, pz - 0.7, pz + 0.7, GEAR.steel, 0)
      }
    }
    // The bars that all lines and transformers share.
    for (const dz of [-34, 0, 34]) g.tube([[SX - 440, BUS.y, BUS.z + dz], [SX + 440, BUS.y, BUS.z + dz]], 1.5, GEAR.steel, 0, 6)
    for (let i = 0; i <= 4; i += 1) {
      const x = SX - 440 + i * 220
      both((s) => g.box(x - 2.4, x + 2.4, GROUND, BUS.y + 20, BUS.z + s * 58 - 2.4, BUS.z + s * 58 + 2.4, GEAR.steel, 0))
      g.box(x - 2.4, x + 2.4, BUS.y + 15, BUS.y + 20, BUS.z - 60, BUS.z + 60, GEAR.steel, 0)
      for (const dz of [-34, 0, 34]) g.cylinder([x, BUS.y, BUS.z + dz], 1.6, 15, 1, GEAR.porcelain, 7)
    }
    for (const dx of GRID_X) {
      const [x, z] = [SX + dx, SZ + 80]
      g.box(x - 80, x + 80, GROUND, GROUND + 3, z - 56, z + 56, GEAR.gray, 0)
      g.box(x - 44, x + 44, 6, 50, z - 22, z + 22, GEAR.tank, 1.4)
      both((s) => {
        for (let i = 0; i < 4; i += 1) {
          const [a, b] = [z + s * 24, z + s * 40].sort((p, q) => p - q)
          g.box(x - 43 + i * 23, x - 26 + i * 23, 9, 46, a, b, GEAR.tank, 0.4, { faces: '+x-x+z-z', area: art.fins })
        }
        g.box(x + s * 92 - 2.4, x + s * 92 + 2.4, GROUND, 70, z - 66, z + 66, GEAR.gray, 0)
      })
      g.cylinder([x - 32, 62, z + 10], 7.6, 58, 0, GEAR.tank, 14)
      for (const d of [-26, 0, 26]) {
        g.cylinder([x + d, 50, z - 8], 2.4, 26, 1, GEAR.porcelain, 8)
        g.tube([[x + d, 76, z - 8], [x + d, BUS.y, BUS.z + 34]], 0.8, GEAR.steel, 0, 4)
      }
    }
  })
  g.part('Power lines', () => {
    for (const x of LINE_X) {
      const ends = [FAR, -3300, BUS.z - 80]
      for (const z of ends.slice(0, 2)) pylon(g, x, z)
      for (const shift of [-70, 0, 70]) {
        wire(g, [x + shift, 275, ends[0]], [x + shift, 275, ends[1]], 34)
        wire(g, [x + shift, 275, ends[1]], [x + shift * 0.5, BUS.y + 18, ends[2]], 26)
      }
    }
  })
}
function wire(g: Geometry, a: Vec3, b: Vec3, sag: number) {
  const points = Array.from({ length: 11 }, (_, i): Vec3 => {
    const t = i / 10
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
  })
  g.tube(points, 1.1, GEAR.steel, 0.1, 4, undefined, 1)
}
function pylon(g: Geometry, x: number, z: number) {
  const legs = [[-34, -34], [34, -34], [34, 34], [-34, 34]]
  const at = (i: number, y: number): Vec3 => {
    const narrow = 1 - Math.min(1, y / 340) * 0.86
    return [x + legs[i % 4][0] * narrow, y, z + legs[i % 4][1] * narrow]
  }
  for (let i = 0; i < 4; i += 1) {
    g.tube([at(i, GROUND), at(i, 340)], 1.8, GEAR.steel, 0, 4)
    for (let y = 0; y < 320; y += 64) g.tube([at(i, y), at(i + 1, y + 64)], 1, GEAR.steel, 0, 4)
  }
  for (const [y, half] of [[278, 80], [320, 50]]) g.box(x - half, x + half, y, y + 4, z - 3, z + 3, GEAR.steel, 0)
}

/** Where the fiber reaches the campus: a small house at the road. */
export function fiberHouse(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const [x, , z] = FIBER_IN
  g.part('Fiber from outside', () => {
    const at = x - 640
    g.box(at - 40, at + 40, GROUND, 36, z - 190, z - 130, look.parapet, 0.5, { faces: '+x-x+z-z', area: art[shade === 'dark' ? 'ribsNight' : 'ribsDay'] })
    g.box(at - 44, at + 44, 36, 40, z - 194, z - 126, look.roof, 0.4)
  })
}
