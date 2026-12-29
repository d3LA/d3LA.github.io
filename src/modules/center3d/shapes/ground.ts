// The land: grass, yard, roads, parking, trees and the two rainwater basins.
import type { Geometry } from '../../rack3d/geometry'
import { roundedRectangle } from '../../rack3d/geometry'
import { both } from '../../rack3d/parts/helpers'
import { seededRandom } from '../../rack3d/drawings'
import type { Vec3 } from '../../rack3d/vector'
import { BASIN, SITE, SPINE, WING } from '../layout'
import { CARS, GEAR, type LookSet } from './materials'
import { flat, pieces } from './tools'

const YARD = { halfX: 306, north: -346, south: 128 }
const PARKING = { from: 34, to: 126, north: 152, south: 214 }

export function land(g: Geometry, look: LookSet) {
  g.part('', () => {
    slab(g, [-SITE.halfX, SITE.halfX, SITE.north, SITE.south], 26, 0, 6, look.grass, look.edge)
    slab(g, [-YARD.halfX, YARD.halfX, YARD.north, YARD.south], 14, 0.12, 0.1, look.yard, look.yard)
    // Joints of the concrete.
    pieces(-YARD.halfX, YARD.halfX, 18, (x) => x > -YARD.halfX && flat(g, x - 0.12, x + 0.12, YARD.north + 6, YARD.south - 6, 0.14, look.joint))
    pieces(YARD.north, YARD.south, 18, (z) => z > YARD.north && flat(g, -YARD.halfX + 6, YARD.halfX - 6, z - 0.12, z + 0.12, 0.14, look.joint))
  })
  g.part('', () => {
    // Roads around the building and out to the south.
    const road = (x0: number, x1: number, z0: number, z1: number) => flat(g, x0, x1, z0, z1, 0.17, look.road)
    road(-YARD.halfX, YARD.halfX, -146, -130)
    both((s) => {
      road(s * 220 - 7, s * 220 + 7, -130, 232)
      road(s * 146 - 6, s * 146 + 6, YARD.north, -146)
    })
    road(-SITE.halfX, SITE.halfX, 232, 246)
    road(-8, 8, 246, SITE.south)
    const dashes = (x0: number, x1: number, z0: number, z1: number, alongX: boolean) =>
      pieces(alongX ? x0 : z0, alongX ? x1 : z1, 9, (a, b) => {
        const end = a + (b - a) * 0.5
        if (alongX) flat(g, a, end, z0, z1, 0.2, look.line)
        else flat(g, x0, x1, a, end, 0.2, look.line)
      })
    dashes(-YARD.halfX, YARD.halfX, -138.15, -137.85, true)
    dashes(-SITE.halfX, SITE.halfX, 238.85, 239.15, true)
    dashes(-0.15, 0.15, 246, SITE.south, false)
    both((s) => dashes(s * 220 - 0.15, s * 220 + 0.15, -130, 232, false))
  })
  g.part('', () => {
    // The lawns, the way to the entrance and the parking places.
    both((s) => {
      slabAt(g, s * 82, 47, YARD.south + 2, 148, look.lawn)
      slabAt(g, s * 172, 38, YARD.south + 2, 226, look.lawn)
      const [a, b] = [s * PARKING.from, s * PARKING.to].sort((p, q) => p - q)
      flat(g, a, b, PARKING.north, PARKING.south, 0.15, look.road)
      for (const z of rowsOfCars()) {
        for (let x = a + 4; x < b - 2; x += 2.7) flat(g, x - 0.06, x + 0.06, z - 2.5, z + 2.5, 0.19, look.line)
      }
    })
    flat(g, -26, 26, SPINE.south, 232, 0.16, look.path)
    both((s) => {
      for (const z of [138, 160, 182, 204]) slabAt(g, s * 10, 5, z, z + 15, look.lawn)
    })
  })
  both((s) => {
    g.part(`Rainwater basin ${s < 0 ? 'west' : 'east'}`, () => {
      const outline = (inset: number, y: number): Vec3[] =>
        roundedRectangle(2 * (BASIN.halfX - inset), BASIN.south - BASIN.north - 2 * inset, 9 - inset / 2, 6).map(([x, z]) => [
          s * BASIN.x + x,
          y,
          (BASIN.north + BASIN.south) / 2 - z,
        ])
      g.loft([outline(-1.6, 0.13), outline(-1.4, 0.5), outline(0, 0.5), outline(3.2, 0.22)], look.bank, false)
      const water = outline(3, 0.26)
      const center: Vec3 = [s * BASIN.x, 0.26, (BASIN.north + BASIN.south) / 2]
      water.forEach((point, i) => {
        g.quad([center, point, water[(i + 1) % water.length], center], [0, 1, 0], look.water)
      })
    })
  })
  g.part('', () => trees(g, look))
  g.part('', () => cars(g))
}

const rowsOfCars = () => [157, 172.5, 178, 193.5, 199]

/** A plate with round corners and a visible edge. */
export function slab(
  g: Geometry,
  [x0, x1, z0, z1]: [number, number, number, number],
  radius: number,
  y: number,
  thick: number,
  top: LookSet['grass'],
  side: LookSet['grass'],
) {
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  const at = (height: number): Vec3[] =>
    roundedRectangle(x1 - x0, z1 - z0, radius, 6).map(([x, z]) => [cx + x, height, cz - z])
  const rim = at(y)
  g.loft([at(y - thick), rim], side, false)
  rim.forEach((point, i) => g.quad([[cx, y, cz], point, rim[(i + 1) % rim.length], [cx, y, cz]], [0, 1, 0], top))
}

const slabAt = (g: Geometry, x: number, half: number, z0: number, z1: number, look: LookSet['grass']) =>
  slab(g, [x - half, x + half, z0, z1], 2.5, 0.3, 0.2, look, look)

/** One tree. */
export function plant(g: Geometry, look: LookSet, random: () => number, x: number, z: number, size: number) {
  const material = random() < 0.5 ? look.leaf : look.leaf2
  g.cylinder([x, 0, z], 0.3 * size, 3 * size, 1, look.trunk, 5)
  // Two rough balls make a crown.
  for (const [y, radius] of [[4.4, 2.9], [6.6, 2]]) {
    const ring = (height: number, wide: number): Vec3[] =>
      Array.from({ length: 6 }, (_, i) => {
        const angle = (i / 6) * 6.283 + y
        return [x + Math.cos(angle) * wide * size, (y + height) * size, z - Math.sin(angle) * wide * size]
      })
    g.loft([ring(-radius * 0.8, radius * 0.45), ring(-radius * 0.2, radius), ring(radius * 0.45, radius * 0.8), ring(radius * 0.9, 0.15)], material)
  }
}

function trees(g: Geometry, look: LookSet) {
  const random = seededRandom(5)
  const tree = (x: number, z: number, size: number) => plant(g, look, random, x, z, size)
  // A belt around the site and rows beside the lawns.
  for (let i = 0; i < 150; i += 1) {
    const along = random() * 2 - 1
    const [x, z] = i % 3 === 0
      ? [along * 385, -372 + random() * 18]
      : [(i % 3 === 1 ? -1 : 1) * (330 + random() * 56), along * 370]
    if (Math.abs(z - 239) > 12) tree(x, z, 0.9 + random() * 0.7)
  }
  both((s) => {
    for (let x = 42; x < 128; x += 12) tree(s * x, 146, 0.75)
    for (let z = 140; z < 224; z += 14) for (const x of [138, 208]) tree(s * x, z, 0.8 + random() * 0.3)
    for (let z = 134; z < 224; z += 11) tree(s * 22, z, 0.62)
  })
}

function cars(g: Geometry) {
  const random = seededRandom(9)
  both((s) => {
    for (const z of rowsOfCars()) {
      for (let i = 0; i < 32; i += 1) {
        if (random() < 0.36) continue
        const x = s * (PARKING.from + 5.35 + i * 2.7)
        if (Math.abs(x) > PARKING.to - 3) continue
        const paint = CARS[Math.floor(random() * CARS.length)]
        g.box(x - 0.92, x + 0.92, 0.45, 1.05, z - 2.2, z + 2.2, paint, 0.12)
        g.box(x - 0.78, x + 0.78, 1.05, 1.5, z - 1.2, z + 1.1, GEAR.black, 0.12)
      }
    }
  })
}

/** The part of the open lane between two wings, for the cables and fibers that pass there. */
export const LANE = { from: SPINE.x, to: WING.outer + 26 }
