// The grid connection, the gas power plant and the solar field.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { GEAR, type LookSet } from '../../center3d/shapes/materials'
import { flat, house, roofOver } from '../../center3d/shapes/tools'
import { material } from '../../rack3d/parts/materials'
import {
  CAMPUS,
  GAS,
  LINE_BUS_Z,
  SITE_BUS_Z,
  SOLAR,
  SUBSTATION,
  TRANSFORMERS,
  TRANSFORMER_Z,
  TURBINES,
  gridLineX,
  transformerX,
  turbinePlace,
} from '../layout'
import { SITE_LINES, WIRE_Y } from '../lines'

const PANEL = material('#1c2a44', 0.3, 0.18)
const FRAME = material('#8f979d', 0.6, 0.45)
const STACK = material('#b9bec2', 0.5, 0.4)
const HOUSE = material('#d9dcdb', 0.05, 0.5)

/** A steel tower that carries three wires at `half` meters from its middle. */
function tower(g: Geometry, [x, , z]: Vec3, height: number, half: number, alongX: boolean) {
  const foot = height * 0.11
  const at = (i: number, y: number): Vec3 => {
    const narrow = 1 - Math.min(1, y / height) * 0.84
    const [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]
    return [x + a * foot * narrow, y, z + b * foot * narrow]
  }
  for (let i = 0; i < 4; i += 1) {
    g.tube([at(i, 0), at(i, height)], 0.42, GEAR.steel, 0.1, 4, undefined, 1)
    for (let k = 0; k < 4; k += 1) {
      g.tube([at(i, (k * height) / 4), at(i + 1, ((k + 1) * height) / 4)], 0.22, GEAR.steel, 0.1, 3, undefined, 1)
    }
  }
  const arm = (y: number, reach: number) =>
    alongX
      ? g.box(x - 0.5, x + 0.5, y, y + 1, z - reach, z + reach, GEAR.steel, 0)
      : g.box(x - reach, x + reach, y, y + 1, z - 0.5, z + 0.5, GEAR.steel, 0)
  arm(height * 0.8, half + 1)
  arm(height * 0.95, half * 0.6)
}

/** Three wires that hang between two towers. */
function wires(g: Geometry, from: Vec3, to: Vec3, half: number, sag: number) {
  const size = Math.hypot(to[0] - from[0], to[2] - from[2])
  const across = [(to[2] - from[2]) / size, -(to[0] - from[0]) / size]
  for (const shift of [-half, 0, half]) {
    const points: Vec3[] = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7
      return [
        from[0] + (to[0] - from[0]) * t + across[0] * shift,
        from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
        from[2] + (to[2] - from[2]) * t + across[1] * shift,
      ]
    })
    g.tube(points, 0.2, GEAR.steel, 0.1, 3, undefined, 1)
  }
}

/** The lines that arrive from the grid over the north fence. */
export function gridLines(g: Geometry) {
  for (const n of [1, 2]) {
    g.part(`Grid line ${n}`, () => {
      const x = gridLineX(n)
      const stops: Vec3[] = [[x, 46, CAMPUS.north + 6], [x, 46, SUBSTATION.north - 8]]
      for (const [, , z] of stops) tower(g, [x, 0, z], 56, 13, false)
      wires(g, stops[0], stops[1], 13, 2)
      wires(g, stops[1], [x, 24, LINE_BUS_Z], 13, 1.5)
    })
  }
}

/** The 230 kV line from the campus substation to one data center. */
export function siteLine(g: Geometry, n: number) {
  const path = SITE_LINES[n - 1]
  g.part(`Line to data center ${n}`, () => {
    path.forEach((point, i) => {
      if (!i) return
      const from = path[i - 1]
      const alongX = Math.abs(point[0] - from[0]) > Math.abs(point[2] - from[2])
      if (i < path.length - 1) tower(g, point, WIRE_Y * 1.25, 7, alongX)
      wires(g, from, point, 7, 3)
    })
  })
}

export function substation(g: Geometry, art: Art, look: LookSet) {
  const { halfX, north, south } = SUBSTATION
  g.part('', () => {
    flat(g, -halfX, halfX, north, south, 0.12, look.joint)
    both((s) => g.box(s * halfX - 0.3, s * halfX + 0.3, 0, 3, north, south, GEAR.gray, 0))
    for (const z of [north, south]) g.box(-halfX, halfX, 0, 3, z - 0.3, z + 0.3, GEAR.gray, 0)
  })
  const bus = (z: number, y: number, reach: number, gap: number) => {
    for (const dz of [-gap, 0, gap]) g.tube([[-reach, y, z + dz], [reach, y, z + dz]], 0.35, GEAR.steel, 0.1, 5, undefined, 1)
    for (let x = -reach; x <= reach; x += (2 * reach) / 8) {
      both((s) => g.box(x - 0.6, x + 0.6, 0.1, y + 3.4, z + s * (gap + 3.6) - 0.6, z + s * (gap + 3.6) + 0.6, GEAR.steel, 0))
      g.box(x - 0.6, x + 0.6, y + 2.6, y + 3.6, z - gap - 4, z + gap + 4, GEAR.steel, 0)
      for (const dz of [-gap, 0, gap]) g.cylinder([x, y + 0.3, z + dz], 0.4, 2.4, 1, GEAR.porcelain, 6)
    }
  }
  g.part('500 kV bus', () => {
    bus(LINE_BUS_Z, 24, 166, 9)
    for (let i = 0; i < 8; i += 1) {
      for (const dz of [-7, 0, 7]) {
        const x = -150 + i * 43
        g.box(x - 1, x + 1, 0.1, 4, LINE_BUS_Z + 34 + dz - 1, LINE_BUS_Z + 34 + dz + 1, GEAR.gray, 0)
        g.cylinder([x, 4, LINE_BUS_Z + 34 + dz], 0.5, 7, 1, GEAR.porcelain, 7)
      }
    }
  })
  for (let n = 1; n <= TRANSFORMERS; n += 1) {
    g.part(`Campus transformer ${n}`, () => transformer(g, art, transformerX(n), TRANSFORMER_Z))
  }
  g.part('230 kV bus', () => {
    bus(SITE_BUS_Z, 15, 170, 5)
    for (let i = 0; i < 10; i += 1) {
      for (const dz of [-4.5, 0, 4.5]) {
        const x = -153 + i * 34
        g.box(x - 0.8, x + 0.8, 0.1, 3, SITE_BUS_Z + 26 + dz - 0.8, SITE_BUS_Z + 26 + dz + 0.8, GEAR.gray, 0)
        g.cylinder([x, 3, SITE_BUS_Z + 26 + dz], 0.4, 4.5, 1, GEAR.porcelain, 7)
      }
    }
  })
  g.part('Control house', () => g.box(-160, -120, 0.1, 6, -964, -948, HOUSE, 0.2))
}

/** One set of three transformers with fire walls between them. */
function transformer(g: Geometry, art: Art, x: number, z: number) {
  for (const dx of [-22, 0, 22]) {
    const at = x + dx
    g.box(at - 9, at + 9, 0.1, 0.8, z - 11, z + 11, GEAR.gray, 0)
    g.box(at - 5, at + 5, 1, 8, z - 4, z + 4, GEAR.tank, 0.2)
    both((s) => {
      const [a, b] = [at + s * 5.3, at + s * 7.6].sort((p, q) => p - q)
      for (const dz of [-2.4, 2.4]) g.box(a, b, 1.6, 7.4, z + dz - 1.8, z + dz + 1.8, GEAR.tank, 0, { faces: '+x-x+z-z', area: art.fins })
      g.box(at + s * 11 - 0.4, at + s * 11 + 0.4, 0.1, 11, z - 12, z + 12, GEAR.gray, 0)
    })
    g.cylinder([at - 4, 10.2, z + 1.5], 1.1, 8, 0, GEAR.tank, 12)
    g.cylinder([at, 8, z - 2], 0.55, 6, 1, GEAR.porcelain, 8)
    g.cylinder([at, 8, z + 3], 0.4, 4, 1, GEAR.porcelain, 8)
    g.tube([[at, 14, z - 2], [at, 24, z - 40], [at, 24, LINE_BUS_Z + 9]], 0.2, GEAR.steel, 2, 3, undefined, 2)
    g.tube([[at, 12, z + 3], [at, 15, z + 40], [at, 15, SITE_BUS_Z - 5]], 0.2, GEAR.steel, 2, 3, undefined, 2)
  }
}

/** Ten gas turbines, each with its generator, its air intake and its stack. */
export function gasPlant(g: Geometry, art: Art, look: LookSet) {
  const { x: cx, z: cz, halfX, halfZ } = GAS
  g.part('', () => {
    flat(g, cx - halfX, cx + halfX, cz - halfZ, cz + halfZ, 0.12, look.yard)
    flat(g, cx - halfX, cx + halfX, cz - 9, cz + 5, 0.16, look.road)
  })
  for (let n = 1; n <= TURBINES; n += 1) {
    g.part(`Gas turbine ${n}`, () => {
      const { x, z } = turbinePlace(n)
      g.box(x - 4.4, x + 4.4, 0.2, 7, z - 19, z - 4, HOUSE, 0.15, { faces: '+x-x', area: art.generator })
      g.box(x - 3.4, x + 3.4, 0.2, 5.6, z - 3, z + 9, GEAR.white, 0.15)
      g.box(x - 6, x + 6, 8, 15, z - 13, z - 3, GEAR.gray, 0.1, { faces: '+z-z+x-x', area: art.fins })
      both((s) => both((r) => g.box(x + s * 5.4 - 0.3, x + s * 5.4 + 0.3, 0.1, 8, z - 8 + r * 4.4 - 0.3, z - 8 + r * 4.4 + 0.3, GEAR.steel, 0)))
      g.box(x - 3, x + 3, 0.2, 8, z + 9, z + 16, GEAR.gray, 0.1)
      g.cylinder([x, 8, z + 12.5], 2.3, 17, 1, STACK, 18)
    })
  }
  g.part('Gas supply', () => {
    for (const z of [cz - 72, cz + 72]) g.tube([[cx - halfX + 12, 1.6, z], [cx + 118, 1.6, z]], 0.6, GEAR.yellow, 0.1, 8, undefined, 1)
    g.tube([[cx - halfX + 12, 1.6, cz - 72], [cx - halfX + 12, 1.6, cz + 72]], 0.6, GEAR.yellow, 0.1, 8, undefined, 1)
    g.box(cx - halfX + 20, cx - halfX + 36, 0.1, 5, cz + 82, cz + 96, HOUSE, 0.1)
  })
  g.part('Plant switchyard', () => {
    for (const dz of [-3, 0, 3]) g.tube([[cx + 130, 10, cz - 80 + dz], [cx + 130, 10, cz + 80 + dz]], 0.3, GEAR.steel, 0.1, 4, undefined, 1)
    for (let z = cz - 80; z <= cz + 80; z += 32) both((s) => g.box(cx + 130 + s * 7 - 0.5, cx + 130 + s * 7 + 0.5, 0.1, 13, z - 0.5, z + 0.5, GEAR.steel, 0))
    for (const z of [cz - 46, cz + 46]) g.box(cx + 146, cx + 158, 0.6, 7, z - 5, z + 5, GEAR.tank, 0.2, { faces: '+x-x+z-z', area: art.fins })
  })
}

/** Rows of panels that lean toward the south. */
export function solarField(g: Geometry, look: LookSet) {
  const { x: cx, z: cz, halfX, halfZ } = SOLAR
  g.part('', () => flat(g, cx - halfX, cx + halfX, cz - halfZ, cz + halfZ, 0.1, look.lawn))
  g.part('Solar panels', () => {
    for (let z = cz - halfZ + 10; z < cz + halfZ - 6; z += 9.5) {
      for (const [a, b] of [[cx - halfX + 8, cx - 90], [cx - 82, cx + 82], [cx + 90, cx + halfX - 8]]) {
        const [low, high, near, far] = [0.9, 3.1, z + 2.2, z - 2.2]
        const lean = Math.hypot(high - low, near - far)
        g.quad([[a, low, near], [b, low, near], [b, high, far], [a, high, far]], [0, (near - far) / lean, (high - low) / lean], PANEL)
        g.quad([[b, low, near], [a, low, near], [a, high, far], [b, high, far]], [0, -(near - far) / lean, -(high - low) / lean], FRAME)
        g.box(a, b, 1.7, 1.9, z - 0.15, z + 0.15, FRAME, 0)
      }
    }
  })
}

/** One of the two buildings where the fibers of all data centers meet. */
export function hub(g: Geometry, art: Art, look: LookSet, wall: string, { halfX, halfZ, height }: { halfX: number; halfZ: number; height: number }) {
  g.part('', () => flat(g, -halfX - 14, halfX + 14, -halfZ - 14, halfZ + 14, 0.14, look.yard))
  g.part('Network hub', () => {
    house(g, [-halfX, halfX, -halfZ, halfZ], height, { material: look.parapet, area: art[wall] }, look.inside, look.cap)
    roofOver(g, [-halfX, halfX, -halfZ, halfZ], height, look)
    for (const z of [-28, -14, 0, 14, 28]) both((s) => {
      g.box(s * 12 - 5, s * 12 + 5, height + 0.5, height + 3, z - 4, z + 4, GEAR.gray, 0.1, { faces: '+y', area: art.coolerFans })
    })
    both((s) => g.box(s * (halfX + 6) - 1.7, s * (halfX + 6) + 1.7, 0.3, 4.4, -26, -11, GEAR.white, 0.1, { faces: '+x-x', area: art.generator }))
  })
}
