// The rack around the trays, read from the front and rear photos in Meta's slides. The rack is
// Open Rack v3, 600 mm wide. Every shape is centered on its own rack.
import type { Geometry } from '../../geometry'
import { GPU_X, UNIT } from '../../layout'
import { both, sideBox, type Art } from '../../parts/helpers'
import { MAT } from '../../parts/materials'
import type { Vec3 } from '../../vector'
import { PANELS, heightOf } from '../layout'
import { CAT } from './materials'

const TOP = 22.85
const FRONT = 4.2
const LOW = heightOf('compute', 1)
const HIGH = heightOf('compute', 18) + UNIT

/** A machine 5.24 wide with a drawing on its front. */
function machine(g: Geometry, height: number, front: Art[string], depth: number) {
  g.box(-2.62, 2.62, 0.01, height - 0.02, -0.06, 0, MAT.dark, 0.006, { faces: '+z', area: front })
  g.box(-2.5, 2.5, 0.015, height - 0.025, -depth, -0.06, MAT.steel2, 0.01)
}

export function powerShelf(g: Geometry, art: Art) {
  g.part('Power shelf', () => {
    machine(g, 0.48, art.shelfFront, 7)
    g.box(-0.2, 0.2, 0.1, 0.38, -7.4, -7, MAT.copper, 0.01)
  })
}

export function batteryShelf(g: Geometry, art: Art) {
  g.part('Battery shelf', () => {
    machine(g, 0.96, art.batteryFront, 7)
    // Each module has a green handle.
    for (let i = 0; i < 6; i += 1) {
      const x = -2.62 + (42 + i * 80 + 66) / 100
      g.tube([[x, 0.12, 0], [x, 0.12, 0.16], [x, 0.76, 0.16], [x, 0.8, 0.02]], 0.032, CAT.touch, 0.08, 8)
      g.box(x - 0.12, x + 0.03, 0.8, 0.88, 0, 0.1, CAT.touch, 0.02)
    }
  })
}

/** A machine 4.6 wide with silver ears on both sides. */
function network(g: Geometry, height: number, front: Art[string], depth: number) {
  g.box(-2.3, 2.3, 0.012, height - 0.02, -0.06, 0, MAT.dark, 0.006, { faces: '+z', area: front })
  g.box(-2.26, 2.26, 0.015, height - 0.025, -depth, -0.06, MAT.steel2, 0.008)
  both((s) => sideBox(g, s, 2.31, 2.6, 0.03, height - 0.03, -0.12, -0.05, CAT.silver, 0.01))
}

export const frontEndSwitch = (g: Geometry, art: Art) =>
  g.part('Front-end switch', () => network(g, 0.96, art.frontendFront, 5.6))
export const controller = (g: Geometry, art: Art) =>
  g.part('Rack management controller', () => network(g, 0.48, art.controllerFront, 4.4))
export const patchPanel = (g: Geometry, art: Art) =>
  g.part('Fiber patch panel', () => network(g, 0.48, art.patchFront, 2))
export const managementSwitch = (g: Geometry, art: Art) =>
  g.part('Management switch', () => network(g, 0.48, art.managementFront, 4.4))

/** The black frame with its panels, and the silver case that holds the trays. */
export function frame(g: Geometry) {
  g.part('', () => {
    both((s) => {
      for (const [z0, z1] of [[4.34, 4.6], [-5.1, -4.8]]) {
        sideBox(g, s, 2.68, 3, 0.3, TOP, z0, z1, CAT.post, 0.02)
      }
      // Mounting holes in the front and rear posts.
      for (let y = 1.6; y < TOP; y += 1.75) {
        g.cylinder([s * 2.86, y, 4.6], 0.045, 0.012, 2, MAT.steel, 10)
        g.cylinder([s * 2.86, y, -5.112], 0.045, 0.012, 2, MAT.steel, 10)
      }
      // The case adapts trays of 19 inch racks to the wider Open Rack.
      sideBox(g, s, 2.34, 2.6, LOW - 0.1, HIGH + 0.1, 4.0, 4.16, CAT.silver, 0.01)
      sideBox(g, s, 2.34, 2.38, LOW - 0.1, HIGH + 0.1, -3.4, 4.0, MAT.steel2, 0.01)
      for (const y of [LOW + 0.5, LOW + 3, HIGH - 3.2, HIGH - 0.7]) {
        sideBox(g, s, 2.44, 2.56, y, y + 0.5, 4.16, 4.2, CAT.touch, 0.02)
      }
      for (const z of [3.5, -3.6]) g.cylinder([s * 2.4 - 0.07, 0.22, z], 0.22, 0.14, 0, MAT.rubber, 24)
    })
    for (const [z0, z1] of [[4.34, 4.6], [-5.1, -4.8]]) {
      g.box(-3, 3, TOP - 0.42, TOP, z0, z1, CAT.post, 0.02)
      g.box(-3, 3, 0.3, 0.62, z0, z1, CAT.post, 0.02)
    }
    g.box(-2.98, 2.98, TOP - 0.1, TOP - 0.02, -4.8, 4.34, CAT.post, 0.01)
    g.box(-2.98, 2.98, 0.4, 0.5, -4.8, 4.34, CAT.post, 0.01)
    // The dark space above the top battery shelf.
    g.box(-2.66, 2.66, heightOf('battery', 3) + 0.96, TOP - 0.42, 3.6, 3.66, MAT.black, 0.004)
  })
  for (const { kind, y } of PANELS) {
    g.part('', () => {
      if (kind === 'cover') {
        g.box(-2.3, 2.3, y + 0.02, y + 0.34, FRONT - 0.1, FRONT + 0.02, CAT.sleeve, 0.02)
      } else {
        g.box(-2.6, 2.6, y + 0.01, y + 0.35, FRONT - 0.1, FRONT, MAT.dark, 0.01)
      }
    })
  }
}

/** The closed side of a pair of racks. */
export const side = (g: Geometry, s: number) =>
  g.part('', () => sideBox(g, s, 2.97, 3.02, 0.6, TOP - 0.04, -4.8, 4.34, CAT.post, 0.01))

export function rear(g: Geometry) {
  GPU_X.forEach((x, i) =>
    g.part(`NVLink cable cartridge ${i + 1}`, () => {
      g.box(x - 0.42, x + 0.42, LOW - 0.05, HIGH + 0.05, -4.3, -3.5, CAT.silver, 0.02)
      for (const y of [LOW + 2.4, HIGH - 3.6]) {
        g.tube([[x, y, -4.3], [x, y, -4.46], [x, y + 1.1, -4.46], [x, y + 1.1, -4.3]], 0.05, CAT.touch, 0.08, 8)
      }
      for (let k = 0; k < 6; k += 1) {
        g.cylinder([x - 0.32, LOW + 0.6 + k * 2.2, -4.32], 0.035, 0.03, 2, MAT.steel2, 10)
      }
    }),
  )
  const top = heightOf('battery', 3) + 0.9
  g.part('Power bus bar', () => {
    g.box(-0.28, 0.28, 0.9, top, -4.62, -4.34, MAT.dark, 0.03)
    for (let y = 1.2; y < top - 0.4; y += 0.24) g.box(-0.1, 0.1, y, y + 0.12, -4.64, -4.6, MAT.copper, 0.004)
  })
  g.part('Rear braces', () => {
    for (const y of [LOW + 0.3, LOW + 1.5, LOW + 3, LOW + 5.3, LOW + 6.2, LOW + 8.6, LOW + 10.1, HIGH - 0.4]) {
      g.box(-0.42, 0.42, y - 0.22, y + 0.22, -4.72, -4.36, MAT.black, 0.03)
      both((s) => {
        g.loft(
          [
            [
              [s * 0.4, y - 0.16, -4.36],
              [s * 0.4, y + 0.16, -4.36],
              [s * 0.4, y + 0.16, -4.62],
              [s * 0.4, y - 0.16, -4.62],
            ],
            [
              [s * 2.12, y - 0.1, -4.36],
              [s * 2.12, y + 0.1, -4.36],
              [s * 2.12, y + 0.1, -4.46],
              [s * 2.12, y - 0.1, -4.46],
            ],
          ].map((outline) => (s > 0 ? outline.reverse() : outline)) as Vec3[][],
          MAT.black,
          false,
        )
        g.cylinder([s * 1.98, y, -4.5], 0.05, 0.05, 2, MAT.steel, 10)
      })
    }
  })
  const manifold = (s: number, ring: typeof MAT.blue, hose: typeof MAT.rubber) => {
    sideBox(g, s, 2.08, 2.34, LOW - 0.2, HIGH + 0.3, -4.36, -4.0, MAT.steel2, 0.03)
    for (let i = 0; i < 27; i += 1) {
      const y = LOW + i * UNIT + 0.21
      g.cylinder([s * 2.05, y, -4.0], 0.08, 0.34, 2, MAT.rubber, 12)
      g.cylinder([s * 2.05, y, -3.72], 0.088, 0.05, 2, ring, 12)
    }
    g.cylinder([s * 2.21, HIGH + 0.3, -4.2], 0.17, 0.2, 1, MAT.steel, 18)
    g.cylinder([s * 2.21, HIGH + 0.5, -4.2], 0.2, 0.08, 1, ring, 18)
    g.tube(
      [
        [s * 2.21, HIGH + 0.5, -4.2],
        [s * 2.42, HIGH + 1.7, -4.4],
        [s * 2.42, TOP - 1.2, -4.4],
        [s * 2.3, TOP + 0.3, -4.2],
      ],
      0.19,
      hose,
      0.9,
      16,
    )
  }
  g.part('Cold water manifold', () => manifold(-1, MAT.blue, MAT.rubber))
  g.part('Hot water manifold', () => manifold(1, MAT.red, MAT.rubber))
}

/** One of Meta's cooling racks: two tall radiators above a pump unit. */
export function coolingRack(g: Geometry, art: Art) {
  g.part('', () => {
    both((s) => {
      for (const [z0, z1] of [[4.34, 4.6], [-5.1, -4.8]]) {
        sideBox(g, s, 2.72, 3, 0.3, TOP, z0, z1, CAT.post, 0.02)
      }
      sideBox(g, s, 2.95, 3, 0.6, TOP, -4.8, 4.34, CAT.post, 0.01)
      for (let y = 1.6; y < TOP; y += 1.75) g.cylinder([s * 2.86, y, 4.6], 0.045, 0.012, 2, MAT.steel, 10)
    })
    for (const [z0, z1] of [[4.34, 4.6], [-5.1, -4.8]]) {
      g.box(-3, 3, TOP - 0.42, TOP, z0, z1, CAT.post, 0.02)
      g.box(-3, 3, 0.3, 0.62, z0, z1, CAT.post, 0.02)
    }
    g.box(-2.98, 2.98, TOP - 0.1, TOP - 0.02, -4.8, 4.34, CAT.post, 0.01)
    g.box(-2.94, 2.94, 0.6, TOP - 0.4, -4.6, -4.55, MAT.black, 0.004)
    g.box(-2.72, 2.72, 10.6, 10.75, 4.2, 4.4, CAT.post, 0.02)
    g.box(-2.72, 2.72, 4.85, 5.0, 2.2, 4.34, CAT.silver, 0.02)
  })
  g.part('Power shelf', () => {
    g.box(-2.62, 2.62, 21.2, 21.66, 4.1, 4.2, MAT.dark, 0.006, { faces: '+z', area: art.shelfFront })
    g.box(-2.5, 2.5, 21.2, 21.66, -2, 4.1, MAT.steel2, 0.01)
  })
  g.part('Battery shelf', () => {
    g.box(-2.62, 2.62, 20.22, 21.18, 4.1, 4.2, MAT.dark, 0.006, { faces: '+z', area: art.batteryFront })
    g.box(-2.5, 2.5, 20.22, 21.18, -2, 4.1, MAT.steel2, 0.01)
  })
  g.part('Heat exchanger', () => {
    // Two radiators stand in the rack at an angle, so more of their surface meets the air.
    for (const [x, lean] of [[-1.72, -0.35], [0.05, 0.5]]) {
      const plate = (y0: number, y1: number) =>
        g.box(x - 0.44, x + 0.44, y0, y1, 3.7, 3.84, CAT.silver, 0.01, { faces: '+z', area: art.coil })
      plate(5.05, 9.6)
      plate(9.6, 14.15)
      plate(14.15, 18.7)
      const back = (z: number, y: number): Vec3[] => [
        [x + lean * (3.7 - z) * 0.18 - 0.42, y, z],
        [x + lean * (3.7 - z) * 0.18 + 0.42, y, z],
      ]
      const [a, b] = back(3.7, 5.05)
      const [c, d] = back(-4.2, 5.05)
      const lift = (point: Vec3): Vec3 => [point[0], 18.7, point[2]]
      g.loft([[a, b, d, c], [a, b, d, c].map(lift)], CAT.post, false)
    }
  })
  g.part('Pump unit', () => {
    g.box(-2.6, 2.6, 1.75, 3.1, 4.02, 4.12, MAT.dark, 0.02, { faces: '+z', area: art.pumpFront })
    g.box(-2.6, 2.6, 1.75, 3.1, -2.6, 4.02, MAT.dark, 0.02)
    g.tube([[-2.5, 3.9, 3.9], [1.7, 3.9, 3.9]], 0.2, MAT.steel, 0.1, 16)
    for (const x of [-1.6, -0.5, 0.7, 1.5]) g.cylinder([x - 0.1, 3.9, 3.9], 0.28, 0.2, 0, MAT.nick, 18)
    g.cylinder([-1.05, 4.1, 3.9], 0.07, 0.3, 1, MAT.steel, 12)
    g.box(-1.1, 0.1, 4.38, 4.46, 3.83, 3.97, CAT.bluePull, 0.02)
    g.cylinder([1.2, 3.55, 3.9], 0.24, 0.6, 1, MAT.nick, 18)
    g.tube(
      [[-1.5, 2.9, 4.1], [-1.4, 2.4, 4.5], [-0.8, 1.6, 4.45], [-0.4, 1.1, 4.0]],
      0.075,
      CAT.bluePull,
      0.5,
      10,
    )
    g.box(-1.5, 1.7, 0.62, 1.35, 3.2, 4.7, CAT.post, 0.03)
  })
  g.part('Fibers of the cluster network', () => {
    g.tube([[2.45, 22.6, 4.3], [2.45, 5, 4.3], [2.1, 3.4, 4.4], [0.9, 2.95, 4.35]], 0.05, CAT.fiber, 0.8, 8)
  })
}

export function floor(g: Geometry) {
  g.quad([[-60, 0, 60], [60, 0, 60], [60, 0, -60], [-60, 0, -60]], [0, 1, 0], MAT.dark)
}
