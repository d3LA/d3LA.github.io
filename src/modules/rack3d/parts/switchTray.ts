import type { Geometry } from '../geometry'
import { GPU_X } from '../layout'
import { CHIP_X, STIFFENER, both, ribbon, type Art } from './helpers'
import { MAT } from './materials'

/** Everything inside a switch tray except the cold plates. */
export function switchInside(g: Geometry, art: Art) {
  g.part(
    'Switch board',
    () => g.box(-1.55, 1.85, 0.05, 0.07, -7.14, -5.55, MAT.pcb, 0.004, { faces: '+y', area: art.board }),
  )
  CHIP_X.forEach((x, i) => g.part('NVLink switch chip ' + (i + 1), () => {
      g.box(x - 0.4, x + 0.4, 0.07, 0.095, -6.86, -6.06, MAT.pkg, 0.008)
      for (const [a, b, c, d] of STIFFENER) {
        g.box(x + a, x + b, 0.095, 0.107, -6.46 + c, -6.46 + d, MAT.stiff, 0.004)
      }
      g.box(x - 0.17, x + 0.17, 0.095, 0.112, -6.63, -6.29, MAT.die, 0.002, { faces: '+y', area: art.switchDie })
    }),
  )
  GPU_X.forEach((x, i) => g.part('NVLink connector ' + i, () => {
      g.box(x - 0.34, x + 0.34, 0.05, 0.36, -7.55, -7.2, MAT.plug, 0.015)
      for (let k = 0; k < 9; k += 1) {
        g.tube(
          [
            [x - 0.28 + k * 0.07, 0.22, -7.2],
            [x - 0.28 + k * 0.07, 0.2, -7.05],
            [(x > 0 ? 0.5 : -0.5) - 0.3 + k * 0.075, 0.13, -6.92],
          ],
          0.016,
          MAT.steel2,
          0.1,
          5,
        )
      }
    }),
  )
  g.part('Power distribution board', () => {
    g.box(-1.6, 1.65, 0.05, 0.07, -4.8, -3.72, MAT.pcb, 0.004, { faces: '+y', area: art.board })
    for (let r = 0; r < 3; r += 1) {
      for (let k = 0; k < 4; k += 1) {
        both(
          (s) => g.box(
            s * 1.15 - 0.22 + k * 0.12,
            s * 1.15 - 0.13 + k * 0.12,
            0.07,
            0.14,
            -4.06 + r * 0.12,
            -3.97 + r * 0.12,
            MAT.black,
            0.012,
          ),
        )
      }
    }
    g.box(-0.18, 0.18, 0.07, 0.2, -4.02, -3.78, MAT.black, 0.03)
  })
  g.part('Management board', () => {
    g.box(-2.14, 2.14, 0.05, 0.07, -2.27, -1.28, MAT.pcb, 0.004, { faces: '+y', area: art.board })
    g.box(-0.2, 1.05, 0.16, 0.175, -2.4, -1.32, MAT.steel, 0.003)
  })
  g.part('SSD', () => {
    g.box(-1.55, -1.38, 0.07, 0.085, -1.86, -1.5, MAT.pcb, 0.003, { faces: '+y', area: art.board })
    g.box(-1.53, -1.4, 0.085, 0.1, -1.8, -1.6, MAT.black, 0.003)
  })
  g.part('Battery', () => g.cylinder([-1.55, 0.07, -2.1], 0.09, 0.05, 1, MAT.nick, 24))
  g.part('Ribbon cables', () => {
    ribbon(g, [1.4, 0.2, -5.6], [1.62, 0.2, -2.1], 0.16, 0.02, MAT.steel2)
    ribbon(g, [-1.5, 0.2, -5.6], [-1.2, 0.2, -2.1], 0.16, 0.02, MAT.steel2)
    ribbon(g, [-1.25, 0.27, -5.6], [-0.35, 0.27, -2.1], 0.2, 0.02, MAT.black)
    for (const x of [0.2, -0.25]) {
      g.box(x - 0.1, x + 0.1, 0.1, 0.12, -5.65, -4.7, MAT.steel2, 0.004)
    }
  })
  g.part('Power cables', () => {
    for (const x of [1.05, 0.72, -0.72, -1.02]) {
      const color = x === 0.72 || x === -1.02 ? MAT.orange : MAT.rubber
      g.tube([[x, 0.13, -5.6], [x - 0.03, 0.16, -5.2], [x - 0.1, 0.13, -4.72]], 0.045, color, 0.2)
    }
    g.tube(
      [
        [0, 0.2, -7.4], [0, 0.16, -7.2], [-1.2, 0.16, -7.15], [-1.95, 0.16, -6.9], [-1.98, 0.16, -4.2],
        [-1.7, 0.16, -3.4], [-0.2, 0.16, -3.45], [-0.05, 0.16, -3.7],
      ],
      0.05,
      MAT.rubber,
      0.3,
    )
  })
  g.part('Cold water hose', () => {
    g.tube(
      [[-1.96, 0.21, -7.56], [-1.8, 0.22, -7.2], [-1.35, 0.3, -7.0], [-1.35, 0.3, -6.9]],
      0.055,
      MAT.hose,
      0.15,
      10,
    )
    g.tube(
      [
        [-1.96, 0.21, -7.3], [-2.0, 0.24, -6.4], [-2.02, 0.24, -3.2], [-1.75, 0.24, -2.75],
        [-1.2, 0.24, -2.8],
      ],
      0.05,
      MAT.rubber,
      0.3,
      10,
    )
  })
  g.part('Hot water hose', () => {
    g.tube(
      [[1.96, 0.21, -7.56], [1.9, 0.24, -6.6], [1.9, 0.24, -4.6], [1.9, 0.24, -3.1], [1.5, 0.24, -2.75]],
      0.05,
      MAT.rubber,
      0.3,
      10,
    )
  })
}

/** The two cold plates and the coolant loop. */
export function switchPlates(g: Geometry) {
  CHIP_X.forEach((x, i) => g.part('Cold plate, switch chip ' + (i + 1), () => {
      g.box(x - 0.44, x + 0.44, 0.114, 0.15, -6.92, -6.0, MAT.copper, 0.008)
      g.box(x - 0.43, x + 0.43, 0.15, 0.24, -6.91, -6.01, MAT.steel2, 0.02)
      g.box(x - 0.24, x + 0.24, 0.24, 0.31, -6.72, -6.2, MAT.steel, 0.02)
      for (const z of [-6.8, -6.12]) {
        for (let k = 0; k < 4; k += 1) {
          g.cylinder([x - 0.3 + k * 0.2, 0.24, z], 0.03, 0.05, 1, MAT.steel, 12)
        }
      }
    }),
  )
  g.part('Coolant loop', () => {
    g.tube(
      [
        [-1.35, 0.3, -7.0], [-1.35, 0.33, -5.86], [-0.3, 0.33, -5.86], [-0.3, 0.33, -5.62],
        [0.75, 0.33, -5.62], [0.9, 0.33, -5.9], [0.95, 0.33, -6.95], [1.6, 0.33, -6.95], [1.6, 0.33, -5.9],
        [1.85, 0.33, -5.5], [1.85, 0.28, -4.4], [0.2, 0.3, -4.4], [-1.55, 0.28, -4.4],
      ],
      0.055,
      MAT.hose,
      0.22,
      12,
    )
    g.box(-1.5, 1.5, 0.07, 0.2, -4.5, -4.24, MAT.white, 0.02)
    g.tube(
      [[1.85, 0.28, -4.4], [1.5, 0.28, -3.6], [0.75, 0.28, -3.5], [0.75, 0.28, -2.75], [1.35, 0.26, -2.75]],
      0.05,
      MAT.hose,
      0.25,
      12,
    )
    g.tube(
      [[-1.55, 0.28, -4.4], [-1.7, 0.28, -3.6], [-1.0, 0.28, -3.5], [-1.0, 0.26, -2.8]],
      0.05,
      MAT.hose,
      0.25,
      12,
    )
  })
}

/** Plain blocks for the chips, used in the see-through views. */
export function switchChips(g: Geometry) {
  CHIP_X.forEach((x, i) => g.part(
      'NVLink switch chip ' + (i + 1),
      () => g.box(x - 0.36, x + 0.36, 0.08, 0.34, -6.82, -6.1, MAT.sw, 0.03),
    ),
  )
}
