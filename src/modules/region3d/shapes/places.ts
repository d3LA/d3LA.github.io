// What stands on the land: the campuses, the cities with their entry points and the huts with the
// amplifiers. The campuses and the huts are built in meters and made larger for the map.
import { seededRandom } from '../../rack3d/drawings'
import { Geometry } from '../../rack3d/geometry'
import type { Art } from '../../rack3d/parts/helpers'
import { both } from '../../rack3d/parts/helpers'
import { material } from '../../rack3d/parts/materials'
import { HALLS, WALL_HEIGHT } from '../../center3d/layout'
import { SPINE_BOX, hallBox, roof, shell } from '../../center3d/shapes/building'
import { GEAR, type LookSet, type Shade } from '../../center3d/shapes/materials'
import { flat, house, roofOver } from '../../center3d/shapes/tools'
import { ALL_SITES, CAMPUS, GAS, HUB, SOLAR, SUBSTATION, TURBINES, hubZ, sitePlace, turbinePlace } from '../../campus3d/layout'
import { hub } from '../../campus3d/shapes/power'
import { CAMPUS_SCALE, HUT_SCALE, cityPlace } from '../layout'
import { onLand } from '../land'
import { hutsOn, stretchPath } from '../routes'
import { groundUnder, type LandLook } from './land'

/** The campus from the campus page. From this far away only its large shapes count. */
export function campus(g: Geometry, art: Art, look: LookSet, shade: Shade) {
  const full = new Geometry()
  // The four data centers are the same, so one shape is enough.
  const site = new Geometry()
  const middle = new Geometry()
  const { halfX, north, south } = CAMPUS
  full.box(-halfX, halfX, -30, 0, north, south, look.lawn, 14)
  both((s) => flat(full, s * 72 - 9, s * 72 + 9, -900, south - 30, 1, look.road))
  flat(full, -halfX, halfX, -46, -28, 1, look.road)
  flat(site, -390, 390, -385, 385, 1.4, look.yard)
  shell(site, art, look, shade)
  for (let i = 1; i <= HALLS; i += 1) roof(site, hallBox(i), WALL_HEIGHT, look)
  roof(site, SPINE_BOX, WALL_HEIGHT + 1.5, look)
  both((s) => {
    site.box(s * 263 - 34, s * 263 + 34, 0, 13, -98, 98, look.roof, 1)
    for (let i = -3; i <= 3; i += 1) site.box(s * 335 - 30, s * 335 + 30, 0, 9, i * 28 - 10, i * 28 + 10, GEAR.gray, 1)
  })
  for (let i = 0; i < 16; i += 1) site.box(-150 + i * 20, -140 + i * 20, 0, 4, -205, -185, GEAR.white, 0)
  for (let i = 0; i < 4; i += 1) site.box(-52 + i * 28, -36 + i * 28, 0, 9, -272, -252, GEAR.tank, 1)
  hub(middle, art, look, shade === 'dark' ? 'ribsNight' : 'ribsDay', HUB)
  flat(full, -SUBSTATION.halfX, SUBSTATION.halfX, SUBSTATION.north, SUBSTATION.south, 1.4, look.yard)
  for (let i = 0; i < 4; i += 1) full.box((i - 1.5) * 84 - 13, (i - 1.5) * 84 + 13, 0, 14, -1106, -1084, GEAR.tank, 1)
  flat(full, GAS.x - GAS.halfX, GAS.x + GAS.halfX, GAS.z - GAS.halfZ, GAS.z + GAS.halfZ, 1.4, look.yard)
  for (let n = 1; n <= TURBINES; n += 1) {
    const { x, z } = turbinePlace(n)
    full.box(x - 11, x + 11, 0, 12, z - 24, z + 22, GEAR.white, 1)
    full.cylinder([x, 0, z - 32], 5, 26, 1, GEAR.steel, 10)
  }
  for (let i = 0; i < 13; i += 1) {
    const z = SOLAR.z - SOLAR.halfZ + 10 + i * 20
    full.box(SOLAR.x - SOLAR.halfX, SOLAR.x + SOLAR.halfX, 2, 4, z - 6, z + 6, SOLAR_PANEL, 0)
  }
  g.part('Campus', () => {
    const put = (shape: Geometry, x: number, z: number, size = 1) =>
      g.copy(shape, [x * CAMPUS_SCALE, 0, z * CAMPUS_SCALE], size * CAMPUS_SCALE)
    put(full, 0, 0)
    for (const { x, z } of ALL_SITES.map(sitePlace)) put(site, x, z)
    for (const n of [1, 2]) put(middle, 0, hubZ(n), 1.4)
  })
}
const SOLAR_PANEL = material('#22324a', 0.2, 0.25)

/** Houses and towers. At night some of them have light in their windows. */
export function city(g: Geometry, n: number, shade: Shade) {
  const { x, z, size } = cityPlace(n)
  const random = seededRandom(100 + n)
  const isDark = shade === 'dark'
  const walls = (isDark ? ['#3a372f', '#46423a', '#322f29'] : ['#d8d9d6', '#c3c9cc', '#e4e1d8', '#b7bec3']).map((hex) => material(hex, 0, 0.7))
  const lit = ['#f0c27a', '#e0a95c', '#f6dba8'].map((hex) => material(hex, 0, 0.7, 0.55))
  g.part('City', () => {
    for (let i = 0; i < 420 * size; i += 1) {
      const [angle, away] = [random() * 6.283, random() * random() * 50 * size + random() * 9]
      const [px, pz] = [x + Math.cos(angle) * away * 1.15, z + Math.sin(angle) * away]
      const tall = Math.max(0, 1 - away / (24 * size))
      const height = 1.6 + random() * 3 + tall * tall * (5 + random() * random() * 36)
      const half = 0.7 + random() * 1.1 + tall * 0.7
      const y = groundUnder(px, pz)
      if (y < 1.5) continue
      const wall = walls[Math.floor(random() * walls.length)]
      g.box(px - half, px + half, y - 2, y + height, pz - half, pz + half, wall, tall > 0.4 ? 0.15 : 0)
      if (!isDark) continue
      // Rows of windows in two directions.
      for (let floor = 1.4; floor < height - 0.8; floor += 1.9) {
        const light = lit[Math.floor(random() * lit.length)]
        if (random() < 0.55) g.box(px - half * 0.8, px + half * 0.8, y + floor, y + floor + 0.6, pz + half, pz + half + 0.08, light, 0)
        if (random() < 0.45) g.box(px + half, px + half + 0.08, y + floor, y + floor + 0.6, pz - half * 0.8, pz + half * 0.8, light, 0)
      }
    }
  })
}

/** The building where the network of the campuses starts in a city. */
export function entryPoint(g: Geometry, art: Art, look: LookSet, shade: Shade) {
  const full = new Geometry()
  hub(full, art, look, shade === 'dark' ? 'ribsNight' : 'ribsDay', HUB)
  g.part('Entry point', () => g.copy(full, [0, 0, 0], 0.27))
}

/** One hut in meters: the building for the amplifiers, a generator, a cooler and a fence. */
export function hut(g: Geometry, look: LookSet, shade: Shade) {
  const wall = material(shade === 'dark' ? '#5d584c' : '#e2ded2', 0, 0.75)
  flat(g, -10, 10, -7, 7, 0.1, look.yard)
  house(g, [-6, 3, -2, 2], 3.2, { material: wall, area: [0, 0, 0, 0] }, look.inside, look.cap)
  roofOver(g, [-6.3, 3.3, -2.3, 2.3], 3.2, look)
  // A door and three coolers on both long sides.
  both((s) => {
    g.box(1, 2.2, 0.1, 2.3, Math.min(s * 2, s * 2.12), Math.max(s * 2, s * 2.12), GEAR.steel, 0.02)
    for (const x of [-5, -3.4, -1.8]) g.box(x, x + 1.1, 0.5, 2.1, Math.min(s * 2, s * 2.6), Math.max(s * 2, s * 2.6), GEAR.gray, 0.05)
  })
  // The generators stand beside the way of the fiber.
  both((s) => {
    g.box(3.6, 7.4, 0.2, 2.1, s * 5 - 0.9, s * 5 + 0.9, GEAR.tank, 0.1)
    g.cylinder([7, 2.1, s * 5], 0.14, 1.1, 1, GEAR.dark, 8)
  })
  g.box(-5.4, -2.6, 3.9, 5, -1, 0.8, GEAR.white, 0.08)
  // The covers over the fiber on both sides.
  both((s) => g.box(s * 8.4 - 0.9, s * 8.4 + 0.9, 0.1, 0.5, -0.9, 0.9, GEAR.gray, 0.06))
  const post = GEAR.steel
  for (let x = -10; x <= 10; x += 2.5) both((s) => g.box(x - 0.05, x + 0.05, 0, 2, s * 7 - 0.05, s * 7 + 0.05, post, 0))
  for (let z = -7; z <= 7; z += 2.33) both((s) => g.box(s * 10 - 0.05, s * 10 + 0.05, 0, 2, z - 0.05, z + 0.05, post, 0))
  for (const y of [0.7, 1.9]) {
    both((s) => g.box(-10, 10, y, y + 0.06, s * 7 - 0.03, s * 7 + 0.03, post, 0))
    both((s) => g.box(s * 10 - 0.03, s * 10 + 0.03, y, y + 0.06, -7, 7, post, 0))
  }
  g.box(-0.2, 0.2, 2.5, 2.8, 2, 2.3, shade === 'dark' ? GEAR.lamp : GEAR.white, 0)
}

/** The route on the ground with its huts. */
export function route(g: Geometry, n: number, land: LandLook, hutShape: Geometry) {
  const path = stretchPath(n, 0.9)
  g.part('Fiber route', () => {
    /** The two sides of the ribbon at a point, square to the way ahead. */
    const sides = path.map(([x, , z], i) => {
      const [[ax, , az], [bx, , bz]] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]
      const long = Math.hypot(bx - ax, bz - az) || 1
      const [sx, sz] = [((bz - az) / long) * HALF, (-(bx - ax) / long) * HALF]
      return [[x - sx, z - sz], [x + sx, z + sz]]
    })
    for (let i = 1; i < path.length; i += 1) {
      // Short pieces follow the hills.
      const count = 4
      const at = (t: number) => [0, 1].map((s) => [0, 1].map((k) => sides[i - 1][s][k] + (sides[i][s][k] - sides[i - 1][s][k]) * t))
      for (let k = 0; k < count; k += 1) {
        const [[a, b], [d, c]] = [at(k / count), at((k + 1) / count)]
        const [near, far] = [[a, b], [d, c]].map((pair) => Math.max(...pair.map(([x, z]) => onLand(x, z, 0.7)[1])))
        g.quad([[a[0], near, a[1]], [d[0], far, d[1]], [c[0], far, c[1]], [b[0], near, b[1]]], [0, 1, 0], land.route)
      }
    }
  })
  g.part('Amplifier hut', () => {
    for (const { x, z, angle } of hutsOn(n)) {
      // A hut stands with its long side along the fiber.
      const quarters = Math.round((angle + Math.PI / 2) / (Math.PI / 2))
      g.copy(hutShape, onLand(x, z, 0.8), HUT_SCALE, quarters)
    }
  })
}
const HALF = 1.4
