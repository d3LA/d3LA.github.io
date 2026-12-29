import { roundedRectangle, type Geometry, type Material } from '../geometry'
import { GPU_X, RACK_TOP, TRAY_Z, UNIT, slotY } from '../layout'
import { both, sideBox, type Art } from './helpers'
import { MAT } from './materials'

const FRAME_TOP = 22.85
// The cartridges run from the lowest compute tray to the highest one.
const yLo = slotY(37)
const yHi = slotY(11) + UNIT

export function powerShelf(g: Geometry, art: Art) {
  g.part('Power shelf', () => {
    g.box(-2.62, 2.62, 0.006, 0.438, -0.06, 0, MAT.dark, 0.006, { faces: '+z', area: art.shelfFront })
    g.box(-2.3, 2.3, 0.01, 0.43, -6.4, -0.06, MAT.steel2, 0.01)
    for (let k = 0; k < 6; k += 1) {
      g.box(-1.75 + k * 0.62, -1.35 + k * 0.62, 0.1, 0.34, -6.44, -6.4, MAT.dark, 0.01)
    }
    g.box(1.95, 2.2, 0.06, 0.38, -7.4, -6.4, MAT.copper, 0.01)
  })
}

export function managementSwitch(g: Geometry, art: Art) {
  g.part('Management switch', () => {
    g.box(-2.05, 2.05, 0.012, 0.432, -0.06, 0, MAT.gold, 0.006, { faces: '+z', area: art.managementFront })
    g.box(-2.05, 2.05, 0.012, 0.432, -4.6, -0.06, MAT.steel2, 0.008)
    both((s) => sideBox(g, s, 2.06, 2.42, 0.02, 0.42, -0.1, -0.04, MAT.gold, 0.008))
  })
}

export function blankPanel(g: Geometry, art: Art) {
  g.part('', () => {
    g.box(-2.62, 2.62, 0.004, 0.44, -0.03, 0, MAT.dark, 0.004, { faces: '+z', area: art.blankFront })
  })
}

/** A rounded frame that sticks out in front of the trays. */
function bezelRing(g: Geometry, w: number, h: number, cy: number, m: Material) {
  const pr = [
    [0.02, -0.35], [0.02, 0.3], [0, 0.42], [-0.03, 0.49], [-0.07, 0.52], [-0.11, 0.5], [-0.15, 0.4],
    [-0.18, 0.22], [-0.2, 0.02], [-0.2, -0.2],
  ]
  g.loft(
    pr.map(
      ([o, z]) => roundedRectangle(w + 2 * o, h + 2 * o, 0.36 + o, 10).map((p) => [
        p[0],
        cy + p[1],
        TRAY_Z + z,
      ]),
    ),
    m,
    true,
  )
}

export function frontBezel(g: Geometry) {
  g.part('Front bezel', () => {
    bezelRing(g, 5.2, 29 * UNIT, slotY(38) + 14.5 * UNIT, MAT.gold)
    bezelRing(g, 5.2, 4 * UNIT, slotY(5) + 2 * UNIT, MAT.gold)
  })
  g.part('', () => {
    g.box(-2.62, 2.62, slotY(5), slotY(1), TRAY_Z - 0.4, TRAY_Z - 0.36, MAT.dark, 0.004)
  })
}

export function frame(g: Geometry) {
  g.part('', () => {
    both((s) => {
      sideBox(g, s, 2.66, 3.0, 1.05, FRAME_TOP, 4.5, 4.86, MAT.frame, 0.03)
      sideBox(g, s, 2.66, 3.0, 1.05, FRAME_TOP, -5.1, -4.8, MAT.frame, 0.03)
      sideBox(g, s, 2.62, 2.7, 1.1, FRAME_TOP - 0.3, 3.4, 4.5, MAT.dark, 0.01)
    })
    g.box(-3, 3, RACK_TOP + 0.06, FRAME_TOP, 4.5, 4.86, MAT.frame, 0.03)
    g.box(-3, 3, RACK_TOP + 0.06, FRAME_TOP, -5.1, -4.8, MAT.frame, 0.03)
    g.box(-2.98, 2.98, FRAME_TOP - 0.12, FRAME_TOP - 0.02, -4.8, 4.5, MAT.frame, 0.01)
    both((s) => {
      for (const z of [-3, 0, 3]) {
        g.cylinder([s * 2.3, FRAME_TOP - 0.02, z], 0.06, 0.06, 1, MAT.steel2, 14)
      }
    })
  })
  g.part('Seismic bracing', () => {
    g.box(-3, 3, 0.3, 1.1, 4.3, 4.9, MAT.frame, 0.04)
    g.box(-3, 3, 0.3, 1.1, -5.14, -4.6, MAT.frame, 0.04)
    for (const s of [1, -1]) {
      const z = s > 0 ? 4.9 : -5.14
      g.loft(
        [
          [[-3, 1.06, z], [3, 1.06, z], [3, 0.3, z], [-3, 0.3, z]],
          [
            [-3, 0.34, z + s * 0.42],
            [3, 0.34, z + s * 0.42],
            [3, 0.3, z + s * 0.42],
            [-3, 0.3, z + s * 0.42],
          ],
        ],
        MAT.frame,
        false,
      )
    }
    for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) {
      for (const z of [4.6, -4.9]) {
        g.cylinder([x, 0, z], 0.06, 0.3, 1, MAT.steel2, 12)
      }
    }
    both((s) => {
      for (const z of [3.4, -3.4]) {
        g.cylinder([s * 2.4 - 0.07, 0.22, z], 0.22, 0.14, 0, MAT.rubber, 24)
      }
      sideBox(g, s, 2.1, 2.98, 0.44, 0.7, -4.6, 4.3, MAT.frame, 0.02)
    })
  })
  g.part('Power cable entry', () => {
    g.tube(
      [[2.2, FRAME_TOP - 0.3, -4.9], [2.2, FRAME_TOP + 0.5, -4.95], [2.2, FRAME_TOP + 1.05, -5.35]],
      0.3,
      MAT.rubber,
      0.5,
      18,
    )
  })
}

export function leftSide(g: Geometry) {
  g.part('', () => {
    g.box(-3.02, -2.97, 0.72, FRAME_TOP - 0.04, -4.8, 4.5, MAT.frame, 0.01)
  })
}

export function rightSide(g: Geometry) {
  g.part('', () => {
    g.box(2.97, 3.02, 0.72, FRAME_TOP - 0.04, -4.8, 4.5, MAT.frame, 0.01)
  })
}

export function rear(g: Geometry, art: Art) {
  GPU_X.forEach((x, i) => g.part('NVLink cable cartridge ' + (i + 1), () => {
      g.box(x - 0.4, x + 0.4, yLo - 0.05, yHi + 0.05, -4.38, -3.5, MAT.steel2, 0.02, {
        faces: '-z',
        area: art.cartridge,
      })
      g.box(x - 0.42, x + 0.42, yHi + 0.05, yHi + 0.16, -4.38, -3.5, MAT.dark, 0.02)
      g.box(x - 0.42, x + 0.42, yLo - 0.16, yLo - 0.05, -4.38, -3.5, MAT.dark, 0.02)
    }),
  )
  g.part('Power bus bar', () => {
    g.box(-0.1, 0.1, 2.6, slotY(5) - 0.1, -4.02, -3.7, MAT.dark, 0.02)
    g.box(-0.05, -0.015, 2.7, slotY(5) - 0.2, -4.14, -4.0, MAT.copper, 0.006)
    g.box(0.015, 0.05, 2.7, slotY(5) - 0.2, -4.14, -4.0, MAT.copper, 0.006)
  })
  const manifold = (s: number, ringM: Material) => {
    sideBox(g, s, 1.98, 2.3, 2.1, yHi + 2.6, -4.36, -4.0, MAT.steel2, 0.03)
    for (let i = 11; i <= 37; i += 1) {
      const y = slotY(i) + 0.21
      g.cylinder([s * 1.99, y, -4.0], 0.08, 0.34, 2, MAT.rubber, 14)
      g.cylinder([s * 1.99, y, -3.72], 0.088, 0.05, 2, ringM, 14)
    }
    g.cylinder([s * 2.14, 2.6, -4.36], 0.2, 0.1, 2, MAT.steel, 22)
    g.cylinder([s * 2.14, 2.6, -5.0], 0.16, 0.55, 2, MAT.rubber, 22)
    g.cylinder([s * 2.14, 2.6, -5.25], 0.185, 0.26, 2, MAT.steel, 22)
    g.cylinder([s * 2.14, 2.6, -5.1], 0.19, 0.06, 2, ringM, 22)
  }
  g.part('Cold water manifold', () => manifold(-1, MAT.blue))
  g.part('Hot water manifold', () => manifold(1, MAT.red))
}

export function rearBezel(g: Geometry) {
  g.part('Rear bezel', () => {
    both((s) => sideBox(g, s, 2.3, 2.62, 1.2, RACK_TOP, -4.86, -4.74, MAT.frame, 0.02))
    for (let y = 3.4; y < RACK_TOP - 0.1; y += 0.4) {
      g.box(-2.6, 2.6, y, y + 0.26, -4.98, -4.86, MAT.frame, 0.03)
    }
  })
}

export function floor(g: Geometry) {
  g.quad([[-26, 0, 26], [26, 0, 26], [26, 0, -26], [-26, 0, -26]], [0, 1, 0], MAT.dark)
}
