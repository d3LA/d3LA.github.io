// The country itself: land with mountains, the sea around it and the lights of small towns.
import { seededRandom } from '../../rack3d/drawings'
import type { Geometry, Material } from '../../rack3d/geometry'
import { material } from '../../rack3d/parts/materials'
import { normalize, type Vec3 } from '../../rack3d/vector'
import { flat, wallX, wallZ } from '../../center3d/shapes/tools'
import { MAP, cityPlace, ALL_CITIES } from '../layout'
import { heightAt, mountainAt, noise } from '../land'

export const LAND_LOOKS = {
  light: {
    low: material('#74875a', 0, 0.95), dry: material('#a8976a', 0, 0.95), forest: material('#4a5f3c', 0, 0.95),
    rock: material('#7d7467', 0, 0.9), snow: material('#eef1f1', 0, 0.8), beach: material('#cdb981', 0, 0.95),
    sea: material('#3d6a86', 0, 0.9), edge: material('#7d7563', 0, 0.9), deep: material('#3f7592', 0, 0.8),
    town: material('#d6d2c6', 0, 0.8), route: material('#7d4300', 0, 0.7),
  },
  dark: {
    low: material('#262c1e', 0, 0.95), dry: material('#35301f', 0, 0.95), forest: material('#1d2718', 0, 0.95),
    rock: material('#403c35', 0, 0.9), snow: material('#7f7d75', 0, 0.8), beach: material('#3a3527', 0, 0.95),
    sea: material('#070f15', 0, 0.95), edge: material('#232119', 0, 0.9), deep: material('#0b161c', 0, 0.9),
    town: material('#e8a94f', 0, 0.8, 0.8), route: material('#8a6326', 0, 0.6, 0.12),
  },
}
export type LandLook = (typeof LAND_LOOKS)['light']

const CITY_SPOTS = ALL_CITIES.map(cityPlace)
const STEP = 9
const BOTTOM = -34

const blend = (a: Material, b: Material, t: number): Material => ({
  ...a,
  rough: a.rough + (b.rough - a.rough) * t,
  glow: a.glow + (b.glow - a.glow) * t,
  rgb: a.rgb.map((value, i) => value + (b.rgb[i] - value) * t) as Vec3,
})
const pass = (value: number, low: number, high: number) => Math.min(1, Math.max(0, (value - low) / (high - low)))

/** Both themes use the same land, so its heights are worked out only once. */
let heights: Float32Array | null = null
const columns = Math.round((2 * MAP.halfX) / STEP) + 1
const rows = Math.round((2 * MAP.halfZ) / STEP) + 1
const stepX = (2 * MAP.halfX) / (columns - 1)
const stepZ = (2 * MAP.halfZ) / (rows - 1)
function heightsOfLand() {
  if (heights) return heights
  heights = new Float32Array(columns * rows)
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      heights[row * columns + column] = heightAt(column * stepX - MAP.halfX, row * stepZ - MAP.halfZ)
    }
  }
  return heights
}

/** The height of the drawn land at a point. This is much faster than working it out again. */
export function groundUnder(x: number, z: number) {
  const all = heightsOfLand()
  const across = Math.min(columns - 1.001, Math.max(0, (x + MAP.halfX) / stepX))
  const down = Math.min(rows - 1.001, Math.max(0, (z + MAP.halfZ) / stepZ))
  const [column, row] = [Math.floor(across), Math.floor(down)]
  const [s, t, i] = [across - column, down - row, row * columns + column]
  return (all[i] * (1 - s) + all[i + 1] * s) * (1 - t) + (all[i + columns] * (1 - s) + all[i + columns + 1] * s) * t
}

export function land(g: Geometry, look: LandLook) {
  const all = heightsOfLand()
  const height = (column: number, row: number) => all[Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))]
  g.part('', () =>
    g.sheet(columns, rows, (column, row) => {
      const y = height(column, row)
      if (y < -8.5) return null
      const [x, z] = [column * stepX - MAP.halfX, row * stepZ - MAP.halfZ]
      const [dx, dz] = [height(column + 1, row) - height(column - 1, row), height(column, row + 1) - height(column, row - 1)]
      // Slopes look a little steeper than they are, so low hills still catch the light.
      const normal = normalize([-dx * 1.5, 2 * STEP, -dz * 1.5])
      return { point: [x, y, z], normal, material: groundAt(look, x, z, y, Math.hypot(dx, dz)) }
    }),
  )
  g.part('', () => {
    const { halfX, halfZ } = MAP
    flat(g, -halfX, halfX, -halfZ, halfZ, 0, look.sea)
    for (const face of [-1, 1]) {
      wallX(g, face * halfX, face, -halfZ, halfZ, -14, 0, look.deep)
      wallZ(g, face * halfZ, face, -halfX, halfX, -14, 0, look.deep)
      wallX(g, face * halfX, face, -halfZ, halfZ, BOTTOM, -14, look.edge)
      wallZ(g, face * halfZ, face, -halfX, halfX, BOTTOM, -14, look.edge)
    }
  })
}

/** Dry land in the west, green land in the east, rock and snow in the mountains. */
function groundAt(look: LandLook, x: number, z: number, y: number, slope: number) {
  const patch = noise(x / 88 + 20, z / 88) * 0.65 + noise(x / 27, z / 27 + 11) * 0.35
  const dryness = pass(-x + 260 * (patch - 0.5), -60, 420) * (1 - 0.7 * pass(-x, 700, 900))
  let ground = blend(look.low, look.dry, dryness)
  ground = blend(ground, look.forest, pass(patch, 0.5, 0.72) * (1 - 0.75 * dryness))
  ground = blend(ground, look.rock, pass(y + 0.5 * slope, 17, 32) * pass(mountainAt(x, z), 0.05, 0.22))
  ground = blend(ground, look.snow, pass(y + 10 * patch, 46, 58))
  ground = blend(ground, look.beach, 1 - pass(y, 0.4, 2.2))
  // The streets of a city. At night they glow.
  let streets = 0
  for (const { x: cx, z: cz, size } of CITY_SPOTS) streets = Math.max(streets, Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / (36 * size) ** 2)))
  return blend(ground, look.town, 0.42 * streets * (0.55 + 0.45 * noise(x / 13, z / 13)))
}

/** Small towns. At night they are the lights that a satellite sees. */
export function towns(g: Geometry, look: LandLook) {
  g.part('', () => {
    const random = seededRandom(77)
    const put = (x: number, z: number, size: number) => {
      const y = groundUnder(x, z)
      if (y > 1.1) flat(g, x - size, x + size, z - size, z + size, y + 0.75, look.town)
    }
    for (let i = 0; i < 4200; i += 1) {
      const [x, z] = [(random() * 2 - 1) * MAP.halfX, (random() * 2 - 1) * MAP.halfZ]
      // More people live near the coasts and in the east.
      const crowd = 0.16 + 0.5 * pass(x, -200, 800) + 0.35 * pass(-x, 700, 950)
      const isWild = mountainAt(x, z) > 0.2 || noise(x / 88 + 20, z / 88) > 0.72
      if (!isWild && random() < crowd) put(x, z, 0.5 + random() * random() * 1.2)
    }
    for (const n of ALL_CITIES) {
      const { x, z, size } = cityPlace(n)
      for (let i = 0; i < 1300 * size; i += 1) {
        const [angle, away] = [random() * 6.283, (0.15 * random() + random() * random()) * 74 * size]
        put(x + Math.cos(angle) * away * 1.15, z + Math.sin(angle) * away, 0.3 + random() * 0.4)
      }
    }
  })
}
