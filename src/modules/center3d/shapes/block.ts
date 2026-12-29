// The two galleries behind a block of four units: electrical along the outer wall, mechanical beside the
// racks. The machine counts are this model's own. North is where the outer wall stands.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import { STRIPS, UNIT_PITCH } from '../layout'
import { GEAR } from './materials'
import { flat } from './tools'

/** From the middle of a block, along the building. */
export const TRANSFORMER_X = [-9, -1, 7, 15]
export const PUMP_X = [-16, -10, -4, 2, 8, 14]
export const SWITCHBOARD = { x: -17, z: -42.4 }
export const TRANSFORMER_Z = -42.6
export const BOARD_Z = -36
export const PUMP_Z = -26.6
export const MAIN = { z: -29.6, supply: 4.4, back: 5.2 }
const AIR_Z = -20.4

export function gallery(g: Geometry, art: Art) {
  g.part('Medium voltage switchboard', () => {
    const { x, z } = SWITCHBOARD
    g.box(x - 2.4, x + 2.4, 0.1, 2.7, z - 1, z + 1, GEAR.gray, 0.05, { faces: '+z-z', area: art.switchgear })
    g.box(x - 2.4, x + 2.4, 2.7, 3.1, z - 0.6, z + 0.6, GEAR.dark, 0.04)
  })
  g.part('Transformers', () => {
    for (const x of TRANSFORMER_X) transformer(g, art, x, TRANSFORMER_Z)
  })
  g.part('Low voltage switchboards', () => {
    for (const x of TRANSFORMER_X) {
      g.box(x - 3, x + 3, 0.1, 2.4, BOARD_Z - 0.7, BOARD_Z + 0.7, GEAR.gray, 0.05, { faces: '+z', area: art.switchgear })
      g.box(x - 0.35, x + 0.35, 2.4, 2.9, TRANSFORMER_Z + 1.3, BOARD_Z, GEAR.white, 0.04)
    }
    // Busways to the racks.
    for (const x of TRANSFORMER_X) g.box(x - 0.2, x + 0.2, 3.7, 3.95, BOARD_Z, -STRIPS.racks + 0.4, GEAR.white, 0.02)
  })
  PUMP_X.forEach((x, i) => {
    g.part(`Coolant unit ${i + 1}`, () => {
      g.box(x - 1.6, x + 1.6, 0.1, 2.5, PUMP_Z - 0.8, PUMP_Z + 0.8, GEAR.white, 0.05, { faces: '+z', area: art.coolantUnit })
      for (const [shift, y, paint] of [[-0.7, MAIN.supply, GEAR.supply], [0.7, MAIN.back, GEAR.back]] as const) {
        g.tube([[x + shift, 2.4, PUMP_Z], [x + shift, y, PUMP_Z], [x + shift, y, MAIN.z]], 0.16, paint, 0.4, 8, undefined, 3)
      }
    })
  })
  g.part('Air handlers', () => {
    for (let k = 0; k < 8; k += 1) {
      const x = -17.5 + k * 5
      g.box(x - 2.2, x + 2.2, 0, 3.4, AIR_Z - 1.1, AIR_Z + 1.1, GEAR.white, 0.06)
      for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          const [left, low] = [x - 2 + i * 1.35, 0.3 + j * 1.45]
          g.box(left, left + 1.28, low, low + 1.38, AIR_Z + 1.1, AIR_Z + 1.16, GEAR.dark, 0, { faces: '+z', area: art.wallFan })
        }
      }
    }
  })
  g.part('Coolant pipes', () => {
    // From the coolant units over the wall to the four units.
    both((s) => {
      const paint = s < 0 ? GEAR.supply : GEAR.back
      const z = -23.6 - s * 0.35
      g.tube([[-19, 4.1, z], [19, 4.1, z]], 0.2, paint, 0.1, 8, undefined, 1)
      for (let k = 0; k < 4; k += 1) {
        const x = (k - 1.5) * UNIT_PITCH + s * 0.45
        g.tube([[x, 4.1, z], [x, 4.1, -19.4], [x, 3.35, -18.6]], 0.15, paint, 0.4, 8, undefined, 3)
      }
    })
  })
}

/** A dry transformer in its case, with cooling fins on both ends. */
function transformer(g: Geometry, art: Art, x: number, z: number) {
  g.box(x - 1.7, x + 1.7, 0.15, 2.7, z - 1.3, z + 1.3, GEAR.tank, 0.06, { faces: '+z-z', area: art.fins })
  g.box(x - 1.5, x + 1.5, 2.7, 2.9, z - 1.1, z + 1.1, GEAR.dark, 0.05)
  both((s) => g.cylinder([x + s * 0.8, 2.9, z - 0.6], 0.09, 0.5, 1, GEAR.porcelain, 8))
}

/** The floor of a hall with its inner walls and the cable route down the middle. */
export function hallInside(g: Geometry, look: { floor: typeof GEAR.white; partition: typeof GEAR.white }) {
  g.part('', () => flat(g, -77.5, 77.5, -STRIPS.electrical + 0.5, STRIPS.electrical - 0.5, 0.22, look.floor))
  g.part('', () => {
    both((s) => {
      for (const z of [STRIPS.mechanical, STRIPS.racks]) g.box(-68, 62, 0.2, 3.6, s * z - 0.1, s * z + 0.1, look.partition, 0)
      for (const x of [-68, 62]) {
        const [a, b] = [s * STRIPS.corridor, s * STRIPS.electrical].sort((p, q) => p - q)
        g.box(x - 0.1, x + 0.1, 0.2, 3.6, a, b, look.partition, 0)
      }
      g.box(61.9, 77.6, 0.2, 3.6, s * 16 - 0.1, s * 16 + 0.1, look.partition, 0)
    })
  })
  g.part('Fiber route to the center', () => {
    for (const z of [-0.7, 0.7]) {
      flat(g, -78, 58, z - 0.45, z + 0.45, 4.3, GEAR.fiber)
      both((s) => g.box(-78, 58, 4.2, 4.45, z + s * 0.5 - 0.03, z + s * 0.5 + 0.03, GEAR.tray, 0))
    }
    for (let x = -76; x < 58; x += 6) g.box(x - 0.05, x + 0.05, 4.1, 4.2, -1.3, 1.3, GEAR.tray, 0)
  })
  g.part('Facility water', () => {
    both((s) => {
      for (const [y, paint] of [[MAIN.supply, GEAR.supply], [MAIN.back, GEAR.back]] as const) {
        g.tube([[-66, y, s * -MAIN.z], [78, y, s * -MAIN.z]], 0.42, paint, 0.1, 10, undefined, 1)
      }
    })
  })
}
