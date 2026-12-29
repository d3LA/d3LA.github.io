// The power yard north of the building and the cooling plants with their dry coolers.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import {
  COOLERS,
  GENERATORS,
  PLANT,
  SUBSTATION,
  SWITCHGEAR,
  WING,
  YARD,
  generatorPlace,
  switchgearX,
  transformerX,
} from '../layout'
import { GEAR, type LookSet, type Shade } from './materials'
import { flat, house, pieces, roofOver } from './tools'

export const TRANSFORMER_Z = -262
export const BUS = { z: -292, y: 11 }
/** The power lines arrive over the north fence. */
export const LINES_X = [-39, 39]
export const PYLON_Z = [-388, -340]

export function substation(g: Geometry, art: Art, look: LookSet) {
  g.part('', () => {
    flat(g, -SUBSTATION.halfX, SUBSTATION.halfX, SUBSTATION.north, SUBSTATION.south, 0.16, look.joint)
  })
  g.part('Power lines', () => {
    for (const x of LINES_X) {
      for (const z of PYLON_Z) pylon(g, x, z)
      for (const shift of [-7, 0, 7]) {
        const [a, b] = PYLON_Z
        const wire = (from: Vec3, to: Vec3, sag: number) => {
          const points: Vec3[] = Array.from({ length: 9 }, (_, i) => {
            const t = i / 8
            return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t]
          })
          g.tube(points, 0.09, GEAR.steel, 0.1, 4, undefined, 1)
        }
        wire([x + shift, 27, a], [x + shift, 27, b], 2.5)
        wire([x + shift, 27, b], [x + shift * 0.6, BUS.y + 1.5, BUS.z - 10], 1.5)
      }
    }
  })
  g.part('High voltage bus', () => {
    for (const dz of [-3.5, 0, 3.5]) g.tube([[-104, BUS.y, BUS.z + dz], [104, BUS.y, BUS.z + dz]], 0.14, GEAR.steel, 0.1, 6, undefined, 1)
    for (let x = -104; x <= 104; x += 26) {
      both((s) => g.box(x - 0.25, x + 0.25, 0.1, BUS.y + 2, BUS.z + s * 6 - 0.25, BUS.z + s * 6 + 0.25, GEAR.steel, 0.03))
      g.box(x - 0.25, x + 0.25, BUS.y + 1.6, BUS.y + 2.1, BUS.z - 6.2, BUS.z + 6.2, GEAR.steel, 0.03)
      for (const dz of [-3.5, 0, 3.5]) g.cylinder([x, BUS.y + 0.1, BUS.z + dz], 0.16, 1.5, 1, GEAR.porcelain, 7)
    }
    // Breakers under the bus.
    for (let i = 0; i < 12; i += 1) {
      const x = -91 + i * 16.5
      for (const dz of [-3.5, 0, 3.5]) {
        g.box(x - 0.5, x + 0.5, 0.1, 2, BUS.z + 11 + dz - 0.5, BUS.z + 11 + dz + 0.5, GEAR.gray, 0.05)
        g.cylinder([x, 2, BUS.z + 11 + dz], 0.24, 3.2, 1, GEAR.porcelain, 8)
      }
    }
  })
  for (let n = 1; n <= 4; n += 1) {
    g.part(`Grid transformer ${n}`, () => gridTransformer(g, art, transformerX(n), TRANSFORMER_Z))
  }
}

function pylon(g: Geometry, x: number, z: number) {
  const legs = [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4]]
  const at = (i: number, y: number): Vec3 => {
    const narrow = 1 - Math.min(1, y / 34) * 0.86
    return [x + legs[i % 4][0] * narrow, y, z + legs[i % 4][1] * narrow]
  }
  for (let i = 0; i < 4; i += 1) {
    g.tube([at(i, 0), at(i, 34)], 0.17, GEAR.steel, 0.1, 4, undefined, 1)
    for (let y = 0; y < 32; y += 6) g.tube([at(i, y), at(i + 1, y + 6)], 0.09, GEAR.steel, 0.1, 4, undefined, 1)
  }
  for (const [y, half] of [[27.8, 8], [32, 5]]) {
    g.box(x - half, x + half, y, y + 0.4, z - 0.3, z + 0.3, GEAR.steel, 0)
  }
  for (const shift of [-7, 0, 7]) g.cylinder([x + shift, 26.9, z], 0.16, 1, 1, GEAR.porcelain, 6)
}

/** One large oil transformer with its radiators, its tank on top and fire walls beside it. */
function gridTransformer(g: Geometry, art: Art, x: number, z: number) {
  g.box(x - 9, x + 9, 0.1, 0.5, z - 6, z + 6, GEAR.gray, 0.05)
  g.box(x - 4.6, x + 4.6, 0.8, 5, z - 2.2, z + 2.2, GEAR.tank, 0.15)
  both((s) => {
    for (let i = 0; i < 4; i += 1) {
      const at = x - 3.6 + i * 2.4
      const [a, b] = [z + s * 2.4, z + s * 4].sort((p, q) => p - q)
      g.box(at - 0.9, at + 0.9, 1.1, 4.7, a, b, GEAR.tank, 0.05, { faces: '+x-x+z-z', area: art.fins })
    }
    g.box(x + s * 10.6 - 0.25, x + s * 10.6 + 0.25, 0.1, 7, z - 7, z + 7, GEAR.gray, 0.05)
  })
  g.cylinder([x - 3.4, 6.5, z + 1], 0.75, 6, 0, GEAR.tank, 14)
  for (const dx of [-2.6, 0, 2.6]) {
    g.cylinder([x + dx, 5, z - 1], 0.26, 2.6, 1, GEAR.porcelain, 9)
    g.tube([[x + dx, 7.6, z - 1], [x + dx, BUS.y, z - 9], [x + dx, BUS.y, BUS.z + 3.5]], 0.08, GEAR.steel, 1, 4, undefined, 3)
  }
}

/** The main switchgear building without its roof, and the four switchgears in it. */
export function switchgear(g: Geometry, art: Art, look: LookSet, shade: Shade) {
  const { halfX, north, south, height } = SWITCHGEAR
  g.part('Main switchgear building', () => {
    const outside = { material: look.parapet, area: art[shade === 'dark' ? 'ribsNight' : 'ribsDay'] }
    house(g, [-halfX, halfX, north, south], height, outside, look.inside, look.cap)
    flat(g, -halfX, halfX, north, south, 0.2, look.floor)
  })
  for (let n = 1; n <= 4; n += 1) {
    g.part(`Main switchgear ${n}`, () => {
      const x = switchgearX(n)
      const middle = (north + south) / 2
      both((s) => {
        g.box(x + s * 1.8 - 1, x + s * 1.8 + 1, 0.3, 3, middle - 15, middle + 15, GEAR.gray, 0.05)
        const face = s
        pieces(middle - 15, middle + 15, 4.3, (a, b) => {
          g.box(x + s * 2.8 - 0.03, x + s * 2.8 + 0.03, 0.35, 2.9, a + 0.05, b - 0.05, GEAR.gray, 0, { faces: face > 0 ? '+x' : '-x', area: art.switchgear })
        })
      })
      g.box(x - 0.5, x + 0.5, 3.4, 3.9, middle - 16, middle + 16, GEAR.copper, 0.04)
    })
  }
}

export function switchgearRoof(g: Geometry, look: LookSet) {
  const { halfX, north, south, height } = SWITCHGEAR
  g.part('Roof', () => roofOver(g, [-halfX, halfX, north, south], height, look))
}

export function batteries(g: Geometry, art: Art) {
  g.part('Battery containers', () => {
    both((s) => {
      for (let column = 0; column < 5; column += 1) {
        const x = s * (74 + column * 11)
        for (let i = 0; i < 9; i += 1) {
          const z = YARD.north + 3 + i * 6.5
          g.box(x - 3.05, x + 3.05, 0.3, 3.2, z - 1.25, z + 1.25, GEAR.white, 0.04, { faces: '+z-z', area: art.battery })
        }
        // One converter for each half of the column.
        for (const z of [YARD.north - 2.6, YARD.south + 2.6]) g.box(x - 1.6, x + 1.6, 0.2, 2.7, z - 1.2, z + 1.2, GEAR.tank, 0.05)
      }
    })
  })
}

export function generators(g: Geometry, art: Art) {
  for (let n = 1; n <= GENERATORS; n += 1) {
    const { x, z } = generatorPlace(n)
    g.part(`Generator ${n}`, () => {
      g.box(x - 1.7, x + 1.7, 0.4, 4.2, z - 7.5, z + 7.5, GEAR.white, 0.06, { faces: '+x-x', area: art.generator })
      g.box(x - 1.2, x + 1.2, 4.2, 5.1, z - 6.8, z - 3, GEAR.gray, 0.05, { faces: '+y', area: art.coolerFans })
      g.cylinder([x, 4.2, z + 4], 0.4, 2.6, 1, GEAR.steel, 12)
    })
  }
}

// ---- Cooling ----

const { x: PLANT_X, halfX, halfZ, height } = PLANT
export const CHILLER_Z = [-40, -28, -16, -4, 8]
export const PUMP_ROW = 30

/** One cooling plant with its middle at zero. The building stands to the west of the plant's outer wall. */
export function plant(g: Geometry, art: Art, look: LookSet, shade: Shade) {
  g.part('Cooling plant building', () => {
    const outside = { material: look.parapet, area: art[shade === 'dark' ? 'ribsNight' : 'ribsDay'] }
    house(g, [-halfX, halfX, -halfZ, halfZ], height, outside, look.inside, look.cap)
    flat(g, -halfX, halfX, -halfZ, halfZ, 0.2, look.floor)
  })
  g.part('Chillers', () => {
    for (const z of CHILLER_Z) both((s) => {
      const x = s * 14
      g.box(x - 6, x + 6, 0.4, 5, z - 2, z + 2, GEAR.supply, 0.1, { faces: '+z-z', area: art.chiller })
      both((r) => g.cylinder([x - 5.6, 5, z + r * 0.9], 0.5, 9, 0, GEAR.gray, 12))
    })
  })
  g.part('Pumps', () => {
    for (let i = 0; i < 8; i += 1) {
      const x = -24.5 + i * 7
      g.box(x - 1.4, x + 1.4, 0.2, 0.7, PUMP_ROW - 3, PUMP_ROW + 3, GEAR.gray, 0.04)
      g.cylinder([x, 1.7, PUMP_ROW - 2.4], 0.9, 2.8, 2, GEAR.supply, 14)
      g.cylinder([x, 1.7, PUMP_ROW + 0.6], 1.1, 1.2, 2, GEAR.dark, 14)
    }
  })
  g.part('Plant pipes', () => {
    for (const [x, y, paint] of [[-3.4, 7.2, GEAR.supply], [3.4, 8.6, GEAR.back]] as const) {
      g.tube([[x, y, -halfZ], [x, y, halfZ - 14]], 0.8, paint, 0.1, 14, undefined, 1)
      for (const z of CHILLER_Z) both((s) => g.tube([[x, y, z], [s * 14, y, z], [s * 14, 4.8, z]], 0.4, paint, 1, 8, undefined, 3))
      for (let i = 0; i < 8; i += 1) {
        const at = -24.5 + i * 7
        if (paint === GEAR.supply) g.tube([[x, y, PUMP_ROW], [at, y, PUMP_ROW], [at, 2.4, PUMP_ROW]], 0.36, paint, 1, 8, undefined, 3)
      }
    }
  })
}

export function plantRoof(g: Geometry, look: LookSet) {
  g.part('Roof', () => {
    roofOver(g, [-halfX, halfX, -halfZ, halfZ], height, look)
    for (const z of [-34, -12, 10, 32]) {
      both((s) => {
        g.box(s * 14 - 8, s * 14 + 8, height + 0.5, height + 3, z - 4, z + 4, look.parapet, 0.1)
        for (const x of [-4, 4]) g.cylinder([s * 14 + x, height + 3, z], 2.3, 0.7, 1, GEAR.dark, 16)
      })
    }
  })
}

export const COOLER_COLUMNS = [-15, -5, 5, 15]
export const COOLER_ROWS = 22
export const coolerZ = (row: number) => COOLERS.north + 4 + row * 7.9

export function coolers(g: Geometry, art: Art) {
  g.part('Dry coolers', () => {
    for (const x of COOLER_COLUMNS) {
      for (let row = 0; row < COOLER_ROWS; row += 1) {
        const z = coolerZ(row)
        g.box(x - 4.4, x + 4.4, 1.6, 4.4, z - 3, z + 3, GEAR.gray, 0, { faces: '+y', area: art.coolerFans })
        for (const f of [-1, 1]) {
          g.box(x - 4.3, x + 4.3, 1.7, 4.1, z + f * 3 - 0.03, z + f * 3 + 0.03, GEAR.dark, 0, { faces: f > 0 ? '+z' : '-z', area: art.fins })
        }
        both((s) => g.box(x + s * 4 - 0.15, x + s * 4 + 0.15, 0.1, 1.6, z - 2.8, z + 2.8, GEAR.steel, 0))
      }
    }
  })
  g.part('Pipes to the plant', () => {
    COOLER_COLUMNS.forEach((x, i) => {
      const paint = i % 2 ? GEAR.back : GEAR.supply
      g.tube([[x + (i % 2 ? -4.9 : 4.9), 1.1, COOLERS.north + 4], [x + (i % 2 ? -4.9 : 4.9), 1.1, -halfZ + 1]], 0.7, paint, 0.1, 10, undefined, 1)
      pieces(COOLERS.south + 8, -halfZ - 6, 12, (z) => g.box(x + (i % 2 ? -4.9 : 4.9) - 0.9, x + (i % 2 ? -4.9 : 4.9) + 0.9, 0.1, 0.5, z - 0.3, z + 0.3, GEAR.gray, 0))
    })
  })
}

/** The bridges that carry facility water from a plant to the two halls beside it. */
export const BRIDGE_X = 211
export function bridges(g: Geometry) {
  both((s) => {
    g.part(`Facility water ${s < 0 ? 'west' : 'east'}`, () => {
      for (const [y, shift, paint] of [[4.4, -1.1, GEAR.supply], [5.2, 1.1, GEAR.back]] as const) {
        const x = s * BRIDGE_X + shift
        g.tube([[x, y, -84.6], [x, y, 84.6]], 0.6, paint, 0.1, 12, undefined, 1)
        for (const z of [-84.6, -25.4, 25.4, 84.6]) g.tube([[x, y, z], [s * (WING.outer - 1), y, z]], 0.42, paint, 0.1, 10, undefined, 1)
        for (const z of [-25.4, 25.4]) g.tube([[x, y, z], [s * (PLANT_X - halfX + 1), y, z]], 0.6, paint, 0.1, 12, undefined, 1)
      }
      for (let z = -80; z <= 80; z += 20) {
        g.box(s * BRIDGE_X - 2, s * BRIDGE_X + 2, 3.4, 3.7, z - 0.2, z + 0.2, GEAR.steel, 0)
        both((f) => g.box(s * BRIDGE_X + f * 1.9 - 0.15, s * BRIDGE_X + f * 1.9 + 0.15, 0.1, 3.5, z - 0.15, z + 0.15, GEAR.steel, 0))
      }
    })
  })
}
