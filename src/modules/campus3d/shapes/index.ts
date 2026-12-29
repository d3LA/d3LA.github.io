import { Geometry } from '../../rack3d/geometry'
import type { Art } from '../../rack3d/parts/helpers'
import { both } from '../../rack3d/parts/helpers'
import { seededRandom } from '../../rack3d/drawings'
import type { Vec3 } from '../../rack3d/vector'
import { HALLS, WALL_HEIGHT } from '../../center3d/layout'
import { SPINE_BOX, hallBox, offices, roof, shell } from '../../center3d/shapes/building'
import { land, plant as tree, slab } from '../../center3d/shapes/ground'
import { GEAR, LOOKS, type LookSet, type Shade } from '../../center3d/shapes/materials'
import { flat, pieces } from '../../center3d/shapes/tools'
import * as yard from '../../center3d/shapes/yard'
import { COLUMN, CORRIDOR, GAS, HUB, SITES, SOLAR, SUBSTATION, CAMPUS, hubZ, sitePlace } from '../layout'
import { gasPlant, gridLines, hub, siteLine, solarField, substation } from './power'

const nearFloor = (height: number) => ([, y]: Vec3) => 0.6 + 0.4 * Math.min(1, Math.max(0, y / height))
const build = (draw: (g: Geometry) => void, shade?: (point: Vec3) => number) => {
  const g = new Geometry(shade)
  draw(g)
  return g
}

/** Everything that looks the same in both themes. */
export const buildMachines = (art: Art) => ({
  batteries: build((g) => yard.batteries(g, art), nearFloor(1.6)),
  generators: build((g) => yard.generators(g, art), nearFloor(1.6)),
  coolers: build((g) => yard.coolers(g, art), nearFloor(2)),
  bridges: build(yard.bridges),
  gridLines: build(gridLines),
  line1: build((g) => siteLine(g, 1)),
  line2: build((g) => siteLine(g, 2)),
  line3: build((g) => siteLine(g, 3)),
  line4: build((g) => siteLine(g, 4)),
  cranes: build(cranes),
})

/** Everything that has a light and a dark version. */
export function buildSurroundings(art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const wall = shade === 'dark' ? 'ribsNight' : 'ribsDay'
  return {
    ground: build((g) => ground(g, look)),
    land: build((g) => land(g, look)),
    building: build((g) => {
      shell(g, art, look, shade)
      offices(g, look)
      for (let i = 1; i <= HALLS; i += 1) roof(g, hallBox(i), WALL_HEIGHT, look)
      roof(g, SPINE_BOX, WALL_HEIGHT + 1.5, look)
    }, nearFloor(3)),
    yard: build((g) => {
      yard.substation(g, art, look)
      yard.switchgear(g, art, look, shade)
      yard.switchgearRoof(g, look)
    }, nearFloor(3)),
    plant: build((g) => {
      yard.plant(g, art, look, shade)
      yard.plantRoof(g, look)
    }, nearFloor(3)),
    pad: build((g) => pad(g, look)),
    substation: build((g) => substation(g, art, look), nearFloor(3)),
    gas: build((g) => gasPlant(g, art, look), nearFloor(3)),
    solar: build((g) => solarField(g, look)),
    hub: build((g) => hub(g, art, look, wall, HUB), nearFloor(3)),
  }
}
export type MachineShape = keyof ReturnType<typeof buildMachines>
export type SurroundingShape = keyof ReturnType<typeof buildSurroundings>

const GROUND_Y = -0.7

/** The land between the data centers, with the roads and the trees along the corridor. */
function ground(g: Geometry, look: LookSet) {
  const { halfX, north, south } = CAMPUS
  g.part('', () => slab(g, [-halfX, halfX, north, south], 60, GROUND_Y, 14, look.lawn, look.edge))
  g.part('', () => {
    const y = 0.02
    const road = (x0: number, x1: number, z0: number, z1: number) => flat(g, x0, x1, z0, z1, y, look.road)
    const lift = (x0: number, x1: number, z0: number, z1: number) => g.box(x0, x1, GROUND_Y, 0, z0, z1, look.road, 0)
    const way = (x0: number, x1: number, z0: number, z1: number) => (lift(x0, x1, z0, z1), road(x0, x1, z0, z1))
    // Two roads along the corridor, one across the middle and one along the south.
    both((s) => way(s * 72 - 7, s * 72 + 7, -915, south - 30))
    way(-halfX, halfX, -44, -30)
    way(-COLUMN - 8, COLUMN + 8, 872, 886)
    way(-8, 8, 886, south)
    // The road along the power yard, with a way in to the solar field and to the gas plant.
    way(SOLAR.x - 6, GAS.x + 6, -915, -903)
    way(SOLAR.x - 6, SOLAR.x + 6, SOLAR.z + SOLAR.halfZ, -915)
    way(GAS.x - 6, GAS.x + 6, GAS.z + GAS.halfZ, -915)
    for (let n = 1; n <= SITES; n += 1) {
      const { side, z } = sitePlace(n)
      const [a, b] = [side * 72, side * (CORRIDOR + 2)].sort((p, q) => p - q)
      way(a, b, z + 232, z + 246)
    }
    both((s) => {
      way(s * COLUMN - 8, s * COLUMN + 8, -62, -30)
      way(s * COLUMN - 8, s * COLUMN + 8, 847, 886)
    })
    const dashes = (x0: number, x1: number, z0: number, z1: number, alongX: boolean) =>
      pieces(alongX ? x0 : z0, alongX ? x1 : z1, 14, (a, b) => {
        const end = a + (b - a) * 0.5
        if (alongX) flat(g, a, end, z0, z1, y + 0.06, look.line)
        else flat(g, x0, x1, a, end, y + 0.06, look.line)
      })
    both((s) => dashes(s * 72 - 0.3, s * 72 + 0.3, -900, south - 40, false))
    dashes(-halfX + 10, halfX - 10, -37.3, -36.7, true)
  })
  g.part('Fiber corridor', () => {
    // The covers over the ducts, and a small chamber every hundred meters.
    both((s) => {
      flat(g, s * 34 - 3, s * 34 + 3, -640, 720, GROUND_Y + 0.12, look.path)
      for (let z = -620; z <= 700; z += 110) if (Math.abs(z + 37) > 14) g.box(s * 34 - 2.4, s * 34 + 2.4, GROUND_Y, 0.4, z - 2.4, z + 2.4, GEAR.gray, 0.1)
    })
  })
  g.part('Main gate', () => {
    both((s) => g.box(s * 16 - 4, s * 16 + 4, 0, 4.5, south - 34, south - 24, look.roof, 0.2))
    g.box(-20, 20, 5.4, 6.2, south - 35, south - 23, look.parapet, 0.1)
  })
  g.part('', () => {
    const random = seededRandom(31)
    const clear = (x: number, z: number) =>
      [1, 2].every((n) => Math.abs(x) > HUB.halfX + 24 || Math.abs(z - hubZ(n)) > HUB.halfZ + 24) && Math.abs(z + 37) > 16
    for (let z = -860; z < 850; z += 21) {
      for (const x of [-88, -52, 52, 88]) if (clear(x, z) && random() > 0.18) tree(g, look, random, x, z, 1.1 + random() * 0.6)
    }
    for (let i = 0; i < 260; i += 1) {
      const isSide = i % 2 === 0
      const s = i % 4 < 2 ? -1 : 1
      const x = isSide ? s * (halfX - 14 - random() * 16) : -halfX + 40 + random() * (2 * halfX - 80)
      const z = isSide ? north + 60 + random() * (south - north - 120) : south - 8 - random() * 26
      const isOpen = Math.abs(x) > 40 || z < south - 60
      if (isOpen && Math.abs(z + 37) > 16) tree(g, look, random, x, z, 1.2 + random() * 0.7)
    }
    // A loose belt behind the power yard.
    for (let i = 0; i < 120; i += 1) {
      const x = -halfX + 50 + random() * (2 * halfX - 100)
      const z = north + 14 + random() * 22
      const isFree = Math.abs(x) > 130 && Math.abs(x - GAS.x) > 0 && Math.abs(x - SOLAR.x) > 0 && z < SUBSTATION.north - 12
      if (isFree) tree(g, look, random, x, z, 1.1 + random() * 0.7)
    }
  })
}

/** Land that is ready for the next data center, with the first foundations. */
function pad(g: Geometry, look: LookSet) {
  g.part('Building site', () => {
    slab(g, [-400, 400, -400, 394], 26, 0, 6, look.bank, look.edge)
    flat(g, -300, 300, -340, 130, 0.1, look.joint)
    for (const [x0, x1, z0, z1] of [[-194, -38, -101, -9], [38, 194, -101, -9], [-194, -38, 9, 101], [38, 194, 9, 101], [-38, 38, -112, 120]]) {
      g.box(x0, x1, 0, 0.7, z0, z1, look.roof, 0.1)
    }
    flat(g, -8, 8, 246, 394, 0.12, look.road)
    flat(g, -400, 400, 232, 246, 0.12, look.road)
  })
}

/** Cranes and the first columns on a building site. */
function cranes(g: Geometry) {
  g.part('Building site', () => {
    for (const [x, z, turn] of [[-116, -55, 0.5], [120, -48, 2.4], [-112, 60, 5.2], [118, 58, 3.7]]) {
      const [height, reach] = [62, 70]
      for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) g.box(x + a - 0.35, x + a + 0.35, 0, height, z + b - 0.35, z + b + 0.35, GEAR.yellow, 0)
      for (let y = 4; y < height; y += 7) g.box(x - 1.8, x + 1.8, y, y + 0.5, z - 1.8, z + 1.8, GEAR.yellow, 0)
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
      const at = (d: number, y: number): Vec3 => [x + cos * d, y, z - sin * d]
      g.tube([at(-20, height), at(reach, height)], 0.9, GEAR.yellow, 0.1, 4, undefined, 1)
      g.tube([at(0, height + 9), at(reach * 0.8, height + 0.8)], 0.25, GEAR.steel, 0.1, 3, undefined, 1)
      g.tube([at(0, height + 9), at(-18, height + 0.8)], 0.25, GEAR.steel, 0.1, 3, undefined, 1)
      g.tube([at(0, height), at(0, height + 9)], 0.6, GEAR.yellow, 0.1, 4, undefined, 1)
      g.tube([at(reach * 0.62, height), at(reach * 0.62, 16)], 0.18, GEAR.steel, 0.1, 3, undefined, 1)
      const [bx, , bz] = at(-17, 0)
      g.box(bx - 2.4, bx + 2.4, height - 4, height - 0.5, bz - 2.4, bz + 2.4, GEAR.gray, 0.1)
    }
    for (const s of [-1, 1]) for (const r of [-1, 1]) for (let i = 0; i <= 10; i += 1) for (let k = 0; k <= 4; k += 1) {
      const [x, z] = [s * (44 + i * 14.6), r * (13 + k * 21)]
      if (i + k < 9) g.box(x - 0.5, x + 0.5, 0.6, 8, z - 0.5, z + 0.5, GEAR.steel, 0)
    }
    for (let i = 0; i < 14; i += 1) g.box(-280 + (i % 7) * 15, -268 + (i % 7) * 15, 0.1, 3, 150 + Math.floor(i / 7) * 14, 156 + Math.floor(i / 7) * 14, i % 3 ? GEAR.white : GEAR.tank, 0.1)
  })
}
