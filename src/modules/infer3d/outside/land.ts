// The country between the city and the data center: hills, a lake, roads, trees and the huts on the long way.
import { seededRandom } from '../../rack3d/drawings'
import { Geometry, type Material } from '../../rack3d/geometry'
import { normalize, type Vec3 } from '../../rack3d/vector'
import { CARS, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { noise } from '../../region3d/land'
import { LAND_LOOKS } from '../../region3d/shapes/land'
import { hut } from '../../region3d/shapes/places'
import { CENTER, CITY, EAST, EAST_ROAD, HUTS, LAKE, LAND, SHORTCUT, SITES, SITE_NAMES, TO_CARRIER, TO_EDGE, TO_EXCHANGE, WEST, WEST_ROAD, along, heightAt, hidesHut, inLake, mountainAt, onLand, spots } from './layout'

const STEP = 7
const BOTTOM = -20
const blend = (a: Material, b: Material, t: number): Material => ({
  ...a,
  rgb: a.rgb.map((value, i) => value + (b.rgb[i] - value) * t) as Vec3,
  rough: a.rough + (b.rough - a.rough) * t,
})
const pass = (value: number, low: number, high: number) => Math.min(1, Math.max(0, (value - low) / (high - low)))

const columns = Math.round((LAND.x[1] - LAND.x[0]) / STEP) + 1
const rows = Math.round((LAND.z[1] - LAND.z[0]) / STEP) + 1
const xOf = (column: number) => LAND.x[0] + (column * (LAND.x[1] - LAND.x[0])) / (columns - 1)
const zOf = (row: number) => LAND.z[0] + (row * (LAND.z[1] - LAND.z[0])) / (rows - 1)
/** Both themes use the same land, so its heights are worked out only once. */
let heights: Float32Array | null = null
const heightsOfLand = () => (heights ??= Float32Array.from({ length: columns * rows }, (_, i) => heightAt(xOf(i % columns), zOf(Math.floor(i / columns)))))

export function land(g: Geometry, shade: Shade) {
  const [look, all] = [LAND_LOOKS[shade], heightsOfLand()]
  const height = (column: number, row: number) => all[Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))]
  g.part('', () => {
    g.sheet(columns, rows, (column, row) => {
      const [x, y, z] = [xOf(column), height(column, row), zOf(row)]
      const [dx, dz] = [height(column + 1, row) - height(column - 1, row), height(column, row + 1) - height(column, row - 1)]
      const patch = noise(x / 60 + 20, z / 60) * 0.65 + noise(x / 19, z / 19 + 11) * 0.35
      let ground = blend(look.low, look.forest, pass(patch, 0.42, 0.7))
      ground = blend(ground, look.rock, pass(y + 0.6 * Math.hypot(dx, dz), 30, 52) * pass(mountainAt(x, z), 0.05, 0.25))
      ground = blend(ground, look.snow, pass(y + 12 * patch, 78, 92))
      ground = blend(ground, look.beach, pass(inLake(x, z), -0.3, -0.05))
      return { point: [x, y, z], normal: normalize([-dx * 1.3, 2 * STEP, -dz * 1.3]), material: ground }
    })
    // The cut edge of the country.
    const wall = (a: [number, number], b: [number, number], normal: Vec3) =>
      g.quad([[xOf(a[0]), BOTTOM, zOf(a[1])], [xOf(b[0]), BOTTOM, zOf(b[1])], [xOf(b[0]), height(...b), zOf(b[1])], [xOf(a[0]), height(...a), zOf(a[1])]], normal, look.edge)
    for (let i = 1; i < columns; i += 1) {
      wall([i - 1, rows - 1], [i, rows - 1], [0, 0, 1])
      wall([i, 0], [i - 1, 0], [0, 0, -1])
    }
    for (let i = 1; i < rows; i += 1) {
      wall([columns - 1, i], [columns - 1, i - 1], [1, 0, 0])
      wall([0, i - 1], [0, i], [-1, 0, 0])
    }
    const { x, z, halfX, halfZ, level } = LAKE
    const [a, b, c, d] = [x - halfX * 1.25, x + halfX * 1.25, z - halfZ * 1.25, z + halfZ * 1.25]
    g.quad([[a, level, d], [b, level, d], [b, level, c], [a, level, c]], [0, 1, 0], LOOKS[shade].water)
  })
}

/** A road as a ribbon on the ground. */
function road(g: Geometry, route: [number, number][], half: number, look: Material) {
  const path = along(route, 0, 5)
  const sides = path.map(([x, , z], i): [Vec3, Vec3] => {
    const [[ax, , az], [bx, , bz]] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]
    const long = Math.hypot(bx - ax, bz - az) || 1
    const [sx, sz] = [((bz - az) / long) * half, (-(bx - ax) / long) * half]
    const y = Math.max(...[-1, 0, 1].map((s) => onLand([x + s * sx, z + s * sz])[1])) + 0.5
    return [[x - sx, y, z - sz], [x + sx, y, z + sz]]
  })
  for (let i = 1; i < sides.length; i += 1) g.quad([sides[i - 1][0], sides[i][0], sides[i][1], sides[i - 1][1]], [0, 1, 0], look)
}

export function roads(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  g.part('Road', () => {
    for (const route of [EAST_ROAD, WEST_ROAD, TO_CARRIER, TO_EXCHANGE, TO_EDGE, SHORTCUT]) road(g, route, 5, look.road)
    // Trucks and cars give a sense of size.
    const random = seededRandom(5)
    for (const [route, count] of [[EAST_ROAD, 11], [WEST_ROAD, 8]] as const) {
      for (const { x, z, dx, dz } of spots(route, count)) {
        const isAcross = Math.abs(dx) > Math.abs(dz)
        const side = random() < 0.5 ? -2.2 : 2.2
        const [px, py, pz] = onLand([x - dz * side, z + dx * side], 0.6)
        const long = random() < 0.4 ? 5.4 : 2.4
        const [a, b] = isAcross ? [long, 1.1] : [1.1, long]
        g.box(px - a, px + a, py + 0.3, py + (long > 3 ? 3.6 : 1.7), pz - b, pz + b, CARS[Math.floor(random() * CARS.length)], 0.3)
      }
    }
  })
}

/** The huts with the amplifiers, beside both roads. */
export function huts(g: Geometry, shade: Shade) {
  const shape = new Geometry()
  hut(shape, LOOKS[shade], shade)
  g.part('Amplifier hut', () => {
    for (const route of [EAST, WEST]) {
      for (const { x, z, dx, dz } of spots(route, HUTS)) {
        g.copy(shape, onLand([x - dz * 17, z + dx * 17], 0.6), 1.15, Math.abs(dx) > Math.abs(dz) ? 0 : 1)
      }
    }
  })
}

export function trees(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  const random = seededRandom(31)
  const isBuilt = (x: number, z: number) =>
    (x > CITY.x[0] - 6 && x < CITY.x[1] + 6 && z > CITY.z[0] - 6 && z < CITY.z[1] + 6) ||
    (x > CENTER.x[0] - 6 && x < CENTER.x[1] + 6 && z > CENTER.z[0] - 6 && z < CENTER.z[1] + 6) ||
    SITE_NAMES.some((name) => Math.abs(x - SITES[name].x) < SITES[name].halfX + 12 && Math.abs(z - SITES[name].z) < SITES[name].halfZ + 12)
  const clear = [EAST, WEST, TO_CARRIER, TO_EXCHANGE, TO_EDGE, SHORTCUT].flatMap((route) => along(route, 0, 8))
  const yards = [EAST, WEST].flatMap((route) => spots(route, HUTS)).map(({ x, z, dx, dz }) => [x - dz * 17, z + dx * 17])
  g.part('', () => {
    for (let i = 0; i < 2600; i += 1) {
      const x = LAND.x[0] + 6 + random() * (LAND.x[1] - LAND.x[0] - 12)
      const z = LAND.z[0] + 6 + random() * (LAND.z[1] - LAND.z[0] - 12)
      const patch = noise(x / 60 + 20, z / 60) * 0.65 + noise(x / 19, z / 19 + 11) * 0.35
      // The height takes the longest to work out, so it comes last.
      if (patch < 0.5 || isBuilt(x, z) || hidesHut(x, z) || inLake(x, z) > -0.4 || clear.some(([cx, , cz]) => Math.hypot(cx - x, cz - z) < 11) || yards.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 17)) continue
      const y = heightAt(x, z)
      if (y > 62 || y < 0) continue
      const size = 2 + random() * 2.4
      const leaf = random() < 0.5 ? look.leaf : look.leaf2
      const ring = (wide: number, up: number): Vec3[] => Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.0472) * wide, y + up, z + Math.sin(-k * 1.0472) * wide])
      g.loft([ring(size, size * 0.5), ring(size * 0.62, size * 1.9), ring(0.05, size * 3.4)], leaf)
      g.box(x - 0.35, x + 0.35, y - 0.6, y + size * 0.6, z - 0.35, z + 0.35, look.trunk, 0)
    }
  })
}
