// The trays of a Catalina rack. Positions are read from the drawings in Meta's tray specification.
import type { Geometry } from '../../geometry'
import { GPU_X, cageX } from '../../layout'
import {
  chips,
  fans,
  gpuPlates,
  linkConnectors,
  superchipBoards,
  trayChips as chipBlocks,
} from '../../parts/computeTray'
import { CHIP_X, CPU_X, NIC_X, sideBox, type Art } from '../../parts/helpers'
import { MAT } from '../../parts/materials'
import { switchInside as commonInside } from '../../parts/switchTray'
import { CATALINA } from '../layout'
import { CAT } from './materials'

const GPUS = CATALINA.columns.map((column) => GPU_X[column])
const EMPTY = GPU_X.filter((x) => !GPUS.includes(x))
/** The four ports for the cluster network. */
export const PORT_X = [-0.71, -0.23, 0.25, 0.73]
/** The network port of each front-end card. */
export const FRONT_END_X = [-1.38, 0.22]

/** Everything inside a compute tray except the cold plates. */
export function trayInside(g: Geometry, art: Art) {
  chips(g, art, GPUS)
  superchipBoards(g, art)
  EMPTY.forEach((x, i) =>
    g.part(`Empty GPU position ${i}`, () => {
      g.box(x - 0.4, x + 0.4, 0.07, 0.11, -7.18, -6.38, MAT.steel2, 0.012)
      for (const [a, b] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) {
        g.cylinder([x + a, 0.11, -6.78 + b], 0.035, 0.02, 1, MAT.steel, 12)
      }
      g.tube(
        [[x - 0.2, 0.1, -6.78], [x - 0.2, 0.24, -6.78], [x + 0.2, 0.24, -6.78], [x + 0.2, 0.1, -6.78]],
        0.025,
        CAT.touch,
        0.08,
        8,
      )
    }),
  )
  linkConnectors(g, GPUS)
  NIC_X.forEach((x, i) =>
    g.part(`ConnectX-7, card ${i}`, () => {
      g.box(x - 0.36, x + 0.36, 0.1, 0.115, -4.98, -4.42, MAT.pcb, 0.003, { faces: '+y', area: art.board })
      g.box(x - 0.15, x + 0.15, 0.115, 0.15, -4.86, -4.56, MAT.black, 0.006)
      g.box(x - 0.3, x + 0.3, 0.115, 0.2, -4.52, -4.43, MAT.plug, 0.008)
    }),
  )
  fans(g, art)
  g.part('Power distribution board', () => {
    g.box(-2.1, 2.05, 0.05, 0.07, -3.2, -1.75, MAT.pcb, 0.004, { faces: '+y', area: art.board })
    for (let k = 0; k < 14; k += 1) {
      g.box(-0.92 + k * 0.106, -0.88 + k * 0.106, 0.07, 0.3, -2.85, -2.05, MAT.steel, 0.003)
    }
    g.box(-0.94, 0.56, 0.07, 0.1, -2.87, -2.03, MAT.copper, 0.006)
    for (const x of [-1.2, 0.76]) g.box(x - 0.1, x + 0.1, 0.07, 0.24, -3.15, -1.8, MAT.steel2, 0.015)
    for (let k = 0; k < 5; k += 1) {
      g.box(
        -1.98 + (k % 3) * 0.24,
        -1.8 + (k % 3) * 0.24,
        0.07,
        0.14,
        -2.2 - (k % 2) * 0.4,
        -2.12 - (k % 2) * 0.4,
        MAT.black,
        0.01,
      )
    }
    g.box(1.3, 1.62, 0.07, 0.25, -2.35, -2.12, MAT.cap, 0.01)
  })
  g.part('Management module', () => {
    g.box(-2.07, -1.1, 0.215, 0.39, -1.5, -0.08, MAT.steel, 0.012)
    g.box(-1.95, -1.22, 0.39, 0.396, -1.38, -0.4, MAT.steel2, 0.006)
    g.box(-1.9, -1.25, 0.23, 0.37, -1.62, -1.5, MAT.plug, 0.01)
  })
  FRONT_END_X.forEach((x, i) =>
    g.part(`Front-end network card ${i}`, () => {
      const left = x - 0.55
      g.box(left, left + 0.77, 0.03, 0.045, -1.3, -0.08, MAT.pcb, 0.003, { faces: '+y', area: art.board })
      for (let k = 0; k < 7; k += 1) {
        g.box(left + 0.08 + k * 0.05, left + 0.1 + k * 0.05, 0.045, 0.17, -1.1, -0.5, MAT.steel, 0.002)
      }
    }),
  )
  g.part('OSFP carrier board', () => {
    g.box(-1.03, 0.98, 0.2, 0.215, -1.5, -0.1, MAT.pcb, 0.003, { faces: '+y', area: art.board })
    for (const x of PORT_X) {
      g.box(x - 0.13, x + 0.13, 0.215, 0.3, -1.0, -0.08, MAT.steel, 0.006)
      for (let k = 0; k < 6; k += 1) {
        g.box(x - 0.115 + k * 0.042, x - 0.095 + k * 0.042, 0.3, 0.385, -0.96, -0.12, MAT.black, 0.002)
      }
      g.box(x - 0.1, x + 0.1, 0.215, 0.3, -1.12, -1.0, MAT.plug, 0.006)
    }
  })
  g.part('E1.S drives', () => {
    for (let i = 0; i < 4; i += 1) {
      const x = 1.05 + i * 0.279
      g.box(x, x + 0.25, 0.04, 0.38, -1.36, -0.1, MAT.dark, 0.012)
      for (let k = 0; k < 5; k += 1) {
        g.box(x + 0.02 + k * 0.045, x + 0.04 + k * 0.045, 0.38, 0.392, -1.28, -0.2, MAT.steel2, 0.002)
      }
    }
    g.box(1.02, 2.16, 0.04, 0.36, -1.5, -1.47, MAT.pcb, 0.003)
  })
  g.part('Power cables', () => {
    const cables = [
      [-0.16, CAT.redCable],
      [-0.06, CAT.redCable],
      [0.04, MAT.rubber],
      [0.14, MAT.rubber],
    ] as const
    for (const [x, material] of cables) {
      g.tube(
        [
          [x, 0.2, -7.4],
          [x, 0.24, -6.4],
          [x, 0.24, -4.6],
          [x, 0.36, -3.9],
          [x, 0.4, -3.4],
          [x, 0.3, -2.05],
        ],
        0.042,
        material,
        0.4,
      )
    }
    g.box(-0.24, 0.22, 0.07, 0.34, -2.05, -1.84, MAT.plug, 0.015)
  })
  g.part('Network cables', () => {
    NIC_X.forEach((x, i) => {
      const gap = x < 0 ? -0.7 : 0.7
      const lane = gap + (i % 2 ? 0.035 : -0.035)
      g.tube(
        [
          [x, 0.17, -4.45],
          [lane, 0.2, -4.1],
          [lane, 0.2, -3.2],
          [lane, 0.3, -2.9],
          [PORT_X[i], 0.3, -1.6],
          [PORT_X[i], 0.26, -1.1],
        ],
        0.03,
        MAT.rubber,
        0.3,
        6,
      )
    })
  })
  g.part('Cold water hose', () => {
    g.tube(
      [
        [-1.96, 0.21, -7.56],
        [-1.96, 0.24, -7.0],
        [-2.08, 0.27, -6.3],
        [-2.08, 0.27, -4.5],
        [-1.9, 0.25, -4.12],
        [-1.72, 0.25, -4.12],
      ],
      0.062,
      CAT.coldHose,
      0.3,
      12,
    )
  })
  g.part('Hot water hose', () => {
    g.tube(
      [
        [1.96, 0.21, -7.56],
        [1.96, 0.24, -7.0],
        [2.08, 0.27, -6.3],
        [2.08, 0.27, -4.5],
        [1.9, 0.25, -4.24],
        [1.72, 0.25, -4.24],
      ],
      0.062,
      CAT.hotHose,
      0.3,
      12,
    )
  })
  g.part('Manifold inside the tray', () => {
    g.box(-1.76, -1.5, 0.12, 0.35, -4.24, -4.0, MAT.steel, 0.02)
    g.box(1.5, 1.76, 0.12, 0.35, -4.36, -4.12, MAT.steel, 0.02)
  })
}

/** The cold plates and their hoses, which lift off together. */
export function trayPlates(g: Geometry) {
  gpuPlates(g, GPUS)
  CPU_X.forEach((_, i) =>
    g.part(`Cold plate, CPU ${i}`, () => {
      const s = i ? 1 : -1
      sideBox(g, s, 0.3, 1.72, 0.112, 0.15, -6.1, -5.1, MAT.copper, 0.008)
      sideBox(g, s, 0.32, 1.7, 0.15, 0.29, -6.08, -5.12, MAT.steel2, 0.02)
      sideBox(g, s, 0.34, 1.62, 0.15, 0.27, -5.04, -4.42, MAT.steel2, 0.012)
    }),
  )
  g.part('Coolant hoses', () => {
    const [first, second] = GPUS
    // Cool water runs from the left to both GPUs, and warm water collects on the right.
    g.tube(
      [
        [-1.5, 0.28, -4.06],
        [-1.25, 0.34, -4.1],
        [-1.22, 0.36, -5.0],
        [first + 0.12, 0.36, -6.0],
        [first + 0.12, 0.32, -6.7],
      ],
      0.055,
      CAT.coldHose,
      0.3,
      12,
    )
    g.tube(
      [
        [-1.5, 0.22, -4.12],
        [0.2, 0.3, -4.08],
        [0.72, 0.36, -4.5],
        [0.72, 0.36, -5.6],
        [second + 0.12, 0.33, -6.7],
      ],
      0.055,
      CAT.coldHose,
      0.35,
      12,
    )
    g.tube(
      [
        [1.5, 0.28, -4.3],
        [1.05, 0.34, -4.34],
        [1.0, 0.37, -5.0],
        [second + 0.25, 0.37, -6.0],
        [second - 0.12, 0.32, -6.7],
      ],
      0.055,
      CAT.hotHose,
      0.3,
      12,
    )
    g.tube(
      [
        [1.5, 0.22, -4.2],
        [-0.4, 0.38, -4.3],
        [-0.92, 0.4, -4.7],
        [-0.95, 0.38, -5.8],
        [first - 0.12, 0.33, -6.7],
      ],
      0.055,
      CAT.hotHose,
      0.35,
      12,
    )
  })
}

export const trayChips = (g: Geometry) => chipBlocks(g, GPUS)

/** The inside of an NVL72 switch tray with cages at the front for the cables to the other rack. */
export function switchInside(g: Geometry, art: Art) {
  commonInside(g, art)
  g.part('Front cages and their cables', () => {
    for (let i = 0; i < 18; i += 1) {
      const x = cageX(i)
      const chip = CHIP_X[i < 9 ? 0 : 1]
      g.box(x - 0.095, x + 0.095, 0.235, 0.37, -0.8, -0.07, MAT.steel, 0.005)
      g.box(x - 0.07, x + 0.07, 0.25, 0.35, -0.9, -0.8, MAT.plug, 0.006)
      const lane = x * 0.94
      const end = chip + ((i % 9) - 4) * 0.085
      g.tube(
        [[x, 0.3, -0.9], [lane, 0.33, -1.4], [lane, 0.35, -4.9], [end, 0.35, -5.7], [end, 0.13, -5.98]],
        0.024,
        i % 2 ? MAT.hose : MAT.steel2,
        0.3,
        6,
      )
    }
  })
}
