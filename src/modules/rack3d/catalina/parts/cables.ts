// Everything that is plugged in at the front: the cables between the racks, the yellow fibers of
// the cluster network and the short copper cables of the front-end network.
import type { Geometry } from '../../geometry'
import { cageX } from '../../layout'
import type { Vec3 } from '../../vector'
import { HALF_GAP, heightOf } from '../layout'
import { CAT } from './materials'
import { FRONT_END_X, PORT_X } from './trays'

/** The same "random" numbers on every visit. */
function seeded(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}

/** The 18 cables that join one switch tray to the same tray in the other rack. */
export function trunkCables(g: Geometry, seed: number) {
  const random = seeded(seed * 7919 + 11)
  const jitter = (size: number) => (random() - 0.5) * size
  g.part('NVLink cables between the racks', () => {
    for (let i = 0; i < 18; i += 1) {
      const from = -HALF_GAP + cageX(i)
      const to = HALF_GAP + cageX(i)
      // Six layers deep and three high. A cable from the left leaves first, so it lies at the back.
      const layer = 0.42 + Math.floor(i / 3) * 0.1
      const row = 0.09 + (i % 3) * 0.13
      const pass = (t: number): Vec3 => [
        from + (to - from) * t,
        row + jitter(0.12),
        layer + jitter(0.09) + Math.sin(t * 3.1) * 0.1,
      ]
      g.tube(
        [
          [from, 0.29, -0.02],
          [from, 0.29, 0.34],
          pass(0.14),
          pass(0.38),
          pass(0.62),
          pass(0.86),
          [to, 0.29, 0.34],
          [to, 0.29, -0.02],
        ],
        0.05,
        CAT.cable,
        0.34,
        6,
      )
      for (const [x, pull] of [[from, CAT.bluePull], [to, CAT.orangePull]] as const) {
        g.box(x - 0.085, x + 0.085, 0.235, 0.345, 0, 0.2, CAT.silver, 0.008)
        g.box(x - 0.05, x + 0.05, 0.345, 0.362, 0.06, 0.34, pull, 0.006)
      }
    }
  })
}

/** The cables of one compute tray: four fibers to the right and two copper cables to the left. */
export function trayCables(g: Geometry, seed: number) {
  const random = seeded(seed * 104729 + 5)
  const jitter = (size: number) => (random() - 0.5) * size
  g.part('Fibers of the cluster network', () => {
    PORT_X.forEach((x, i) => {
      g.box(x - 0.09, x + 0.09, 0.27, 0.38, 0, 0.16, CAT.silver, 0.008)
      g.tube(
        [[x - 0.06, 0.36, 0.14], [x - 0.06, 0.38, 0.3], [x + 0.06, 0.38, 0.3], [x + 0.06, 0.36, 0.14]],
        0.012,
        CAT.fiber,
        0.05,
        4,
      )
      for (const side of [-0.03, 0.03]) {
        g.tube(
          [
            [x + side, 0.32, 0.14],
            [x + side + 0.1, 0.3 + jitter(0.06), 0.36 + i * 0.03],
            [1.55 + jitter(0.2), 0.16 + jitter(0.14), 0.42 + jitter(0.1)],
            [2.42 + side, 0.05 + jitter(0.3), 0.28],
          ],
          0.018,
          CAT.fiber,
          0.4,
          4,
        )
      }
    })
  })
  g.part('Copper cables of the front-end network', () => {
    FRONT_END_X.forEach((x, i) => {
      g.box(x - 0.08, x + 0.08, 0.09, 0.18, 0, 0.14, CAT.silver, 0.008)
      g.box(x - 0.04, x + 0.04, 0.18, 0.195, 0.05, 0.26, CAT.darkRed, 0.004)
      const turn: Vec3 = [x - 0.2, 0.1, 0.34 + i * 0.05]
      const far: Vec3 = [-1.95, 0.04 + jitter(0.12), 0.36 + i * 0.05]
      g.tube([[x, 0.135, 0.12], [x, 0.13, 0.26], turn], 0.036, CAT.sleeve, 0.15, 6)
      g.tube([turn, far, [-2.36, -0.1 + jitter(0.2), 0.32]], 0.032, CAT.cable, 0.3, 6)
    })
  })
}

/** The thick bundles that run up the sides of one rack, and the cables at its switches. */
export function bundles(g: Geometry) {
  const front = 4.2
  const strap = (x: number, z: number, radius: number, low: number, high: number) => {
    for (let y = low + 0.6; y < high; y += 1.35) g.cylinder([x, y, z], radius + 0.018, 0.16, 1, CAT.strap, 14)
  }
  const patch = heightOf('patch', 1) + 0.24
  g.part('Fibers of the cluster network', () => {
    // Up the right side to the patch panel, then out at the top left.
    g.tube(
      [
        [2.42, 5.2, front + 0.26],
        [2.42, patch - 0.9, front + 0.26],
        [2.2, patch - 0.1, front + 0.4],
        [1.7, patch, front + 0.4],
      ],
      0.13,
      CAT.fiber,
      0.6,
      12,
    )
    strap(2.42, front + 0.26, 0.13, 5.4, patch - 1)
    g.tube(
      [[-2.47, 1.9, front + 0.2], [-2.47, 22.4, front + 0.2], [-2.3, 23.7, front - 0.4]],
      0.17,
      CAT.fiber,
      0.8,
      14,
    )
    strap(-2.47, front + 0.2, 0.17, 2.2, 22.2)
    for (let i = 0; i < 22; i += 1) {
      const isLeft = i < 11
      const k = isLeft ? i : i - 11
      const x = isLeft ? -1.9 + k * 0.17 : 1.9 - k * 0.17
      const side = isLeft ? -1 : 1
      const y = patch + (i % 2 ? 0.09 : -0.09)
      g.tube(
        [
          [x, y, front],
          [x, y - 0.02, front + 0.22],
          [side * 1.9, y + 0.12 - k * 0.02, front + 0.42 + (k % 3) * 0.05],
          [side * 2.44, patch + (isLeft ? 0.7 : -0.7), front + 0.26],
        ],
        0.026,
        CAT.fiber,
        0.35,
        5,
      )
    }
  })
  g.part('Copper cables of the front-end network', () => {
    const [low, high] = [heightOf('frontend', 1), heightOf('frontend', 2)]
    g.tube([[-2.32, low + 0.3, front + 0.38], [-2.32, high + 0.5, front + 0.38]], 0.1, CAT.cable, 0.3, 12)
    strap(-2.32, front + 0.38, 0.1, low + 0.4, high)
    for (const y of [low, high]) {
      for (let i = 0; i < 12; i += 1) {
        const x = -0.95 + (i % 8) * 0.27
        const from: Vec3 = [x, y + 0.45, front + 0.1]
        const middle: Vec3 = [x - 0.35, y + 0.3 - (i % 3) * 0.05, front + 0.36 + (i % 4) * 0.04]
        g.tube([from, [x, y + 0.44, front + 0.28], middle], 0.036, CAT.sleeve, 0.18, 6)
        g.tube(
          [
            middle,
            [-1.9, y + 0.16 - (i % 5) * 0.05, front + 0.42 + (i % 3) * 0.04],
            [-2.32, y + (y === low ? 0.6 : -0.1), front + 0.38],
          ],
          0.032,
          CAT.cable,
          0.35,
          6,
        )
      }
    }
  })
}
