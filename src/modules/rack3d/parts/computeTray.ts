import type { Geometry, Material } from '../geometry'
import { GPU_X } from '../layout'
import { CPU_X, NIC_X, SIDES, STIFFENER, both, sideBox, slotPlate, type Art } from './helpers'
import { MAT, material } from './materials'

/** The metal case shared by both kinds of tray. `front` names the drawing on the front panel. */
export function trayShell(
  g: Geometry,
  art: Art,
  front: 'trayFront' | 'switchFront',
  finish: Material = MAT.gold,
  hasDeck = true,
) {
  g.part(
    'Front',
    () => g.box(-2.2, 2.2, 0.012, 0.418, -0.06, 0, finish, 0.008, { faces: '+z', area: art[front] }),
  )
  g.part('', () => {
    both((s) => {
      g.cylinder([s * 2.29, 0.012, -0.06], 0.115, 0.406, 1, finish, 24)
      g.cylinder([s * 2.29, 0.418, -0.06], 0.06, 0.006, 1, MAT.steel2, 16)
      sideBox(g, s, 2.19, 2.3, 0.012, 0.418, -0.17, -0.06, finish, 0.01)
      slotPlate(g, { x: s * 1.17, z: 0.15 }, [2.24, 0.36, 0.13], [1.42, 0.17, 0.08], 0.012, 0.05, finish)
    })
  })
  g.part('Chassis', () => {
    g.box(-2.2, 2.2, 0, 0.018, -7.58, -0.06, MAT.steel2, 0.004)
    both((s) => {
      sideBox(g, s, 2.17, 2.2, 0.018, 0.418, -7.58, -0.06, MAT.steel, 0.006)
      sideBox(g, s, 2.205, 2.25, 0.1, 0.34, -7.5, -0.4, MAT.steel2, 0.012)
    })
    if (hasDeck) deck(g)
  })
  g.part(
    'Rear',
    () => g.box(-2.2, 2.2, 0.018, 0.418, -7.62, -7.56, MAT.steel, 0.006, { faces: '-z', area: art.trayRear }),
  )
  g.part('Power connector', () => {
    g.box(-0.17, 0.17, 0.07, 0.35, -7.86, -7.62, MAT.plug, 0.02)
    both((s) => sideBox(g, s, 0.035, 0.075, 0.1, 0.32, -7.98, -7.86, MAT.copper, 0.008))
  })
  const water = (s: number, ring: Material) => {
    g.cylinder([s * 1.96, 0.21, -7.66], 0.1, 0.05, 2, MAT.steel2, 20)
    g.cylinder([s * 1.96, 0.21, -7.8], 0.062, 0.16, 2, MAT.steel, 18)
    g.cylinder([s * 1.96, 0.21, -7.72], 0.073, 0.035, 2, ring, 18)
    g.cylinder([s * 1.96, 0.21, -7.92], 0.048, 0.12, 2, MAT.steel, 18)
  }
  g.part('Cold water inlet', () => water(-1, MAT.blue))
  g.part('Hot water outlet', () => water(1, MAT.red))
}

/** The strip of the cover above the front, which stays on in an NVL72. */
export function deck(g: Geometry) {
  g.box(-2.2, 2.2, 0.4, 0.42, -1.05, -0.05, MAT.steel, 0.006)
  for (let i = 0; i < 9; i += 1) {
    for (const z of [-0.32, -0.62, -0.92]) {
      g.cylinder([-2 + i * 0.5 + (z === -0.62 ? 0.12 : 0), 0.419, z], 0.022, 0.006, 1, MAT.steel2, 10)
    }
  }
}

/** The top cover. */
export function lid(g: Geometry) {
  g.part('Lid', () => {
    g.box(-2.2, 2.2, 0.4, 0.42, -7.56, -1.06, MAT.steel, 0.006)
    both((s) => {
      g.box(
        s * 0.9 - 0.2,
        s * 0.9 + 0.2,
        0.419,
        0.426,
        s > 0 ? -3.2 : -5.4,
        s > 0 ? -3.08 : -5.28,
        MAT.dark,
        0.004,
      )
      g.cylinder([s * 0.9, 0.42, s > 0 ? -3.14 : -5.34], 0.05, 0.01, 1, MAT.steel, 16)
    })
  })
}

/** The package under one GPU, with its metal frame and rows of small capacitors. */
function gpuPackage(g: Geometry, cx: number, cz: number) {
  // two dies stacked front to back, eight HBM stacks down the sides
  g.box(cx - 0.4, cx + 0.4, 0.07, 0.092, cz - 0.4, cz + 0.4, MAT.pkg, 0.008)
  for (const [a, b, c, d] of STIFFENER) {
    g.box(cx + a, cx + b, 0.092, 0.104, cz + c, cz + d, MAT.stiff, 0.004)
  }
  g.box(cx - 0.3, cx + 0.3, 0.092, 0.098, cz - 0.31, cz + 0.31, material('#46525c', 0.8, 0.3), 0.002)
  for (let i = 0; i < 26; i += 1) {
    both((s) => {
      g.box(
        cx + s * 0.328 - 0.006,
        cx + s * 0.328 + 0.006,
        0.092,
        0.1,
        cz - 0.325 + i * 0.026 - 0.005,
        cz - 0.325 + i * 0.026 + 0.005,
        MAT.cap,
        0.001,
      )
    })
  }
}

/** One of the two dies of a GPU: `s` is -1 for the back one and 1 for the front one. */
function computeDie(g: Geometry, art: Art, cx: number, cz: number, s: number) {
  g.box(
    cx - 0.155,
    cx + 0.155,
    0.098,
    0.112,
    cz + (s < 0 ? -0.264 : 0.003),
    cz + (s < 0 ? -0.003 : 0.264),
    MAT.die,
    0.002,
    { faces: '+y', area: art.computeDie },
  )
}

/** Eight stacks of memory, four on each side of the dies. */
function memoryStacks(g: Geometry, art: Art, cx: number, cz: number) {
  both((s) => {
    for (let i = 0; i < 4; i += 1) {
      const z = cz - 0.264 + i * 0.1353
      for (let l = 0; l < 4; l += 1) {
        g.box(
          cx + s * 0.223 - 0.056,
          cx + s * 0.223 + 0.056,
          0.098 + l * 0.0034,
          0.098 + l * 0.0034 + 0.0029,
          z,
          z + 0.122,
          l === 3 ? material('#2a2d34', 0.4, 0.25) : material('#4b4f58', 0.5, 0.35),
          0.0006,
          l === 3 ? { faces: '+y', area: art.memory } : undefined,
        )
      }
    }
  })
}

/** The bare chips: GPUs with their memory, then the CPUs with theirs. */
export function chips(g: Geometry, art: Art, gpus: number[]) {
  gpus.forEach((x, i) => {
    g.part('GPU ' + i, () => {
      gpuPackage(g, x, -6.78)
    })
  })
  gpus.forEach((x, i) => {
    g.part('Compute dies, GPU ' + i, () => {
      computeDie(g, art, x, -6.78, -1)
      computeDie(g, art, x, -6.78, 1)
    })
  })
  gpus.forEach((x, i) => {
    g.part('HBM3E, GPU ' + i, () => memoryStacks(g, art, x, -6.78))
  })
  CPU_X.forEach((x, i) => {
    g.part('Grace CPU ' + i, () => {
      g.box(x - 0.3, x + 0.3, 0.07, 0.092, -5.98, -5.34, MAT.pkg, 0.008)
      for (const [a, b, c, d] of [[-0.3, 0.3, -0.32, -0.285], [-0.3, 0.3, 0.285, 0.32], [-0.3, -0.265, -0.285, 0.285], [0.265, 0.3, -0.285, 0.285]]) {
        g.box(x + a, x + b, 0.092, 0.1, -5.66 + c, -5.66 + d, MAT.stiff, 0.003)
      }
      g.box(x - 0.165, x + 0.165, 0.092, 0.106, -5.83, -5.49, MAT.die, 0.002, {
        faces: '+y',
        area: art.grace,
      })
    })
  })
  CPU_X.forEach((x, i) => {
    g.part(
      'LPDDR5X, CPU ' + i,
      () => both((s) => {
        for (let k = 0; k < 4; k += 1) {
          g.box(
            x + s * 0.46 - 0.1,
            x + s * 0.46 + 0.1,
            0.07,
            0.088,
            -5.98 + k * 0.165,
            -5.98 + k * 0.165 + 0.14,
            MAT.black,
            0.004,
          )
        }
      }),
    )
  })
}

/** The two boards under the chips, with their small parts. */
export function superchipBoards(g: Geometry, art: Art) {
  g.part(
    'Superchip board',
    () => both((s) => {
      sideBox(g, s, 0.1, 2.12, 0.05, 0.07, -7.3, -5.02, MAT.pcb, 0.004, { faces: '+y', area: art.board })
      for (let k = 0; k < 7; k += 1) {
        sideBox(g, s, 0.16 + k * 0.27, 0.33 + k * 0.27, 0.07, 0.12, -6.29, -6.19, MAT.rubber, 0.01)
      }
      for (let k = 0; k < 4; k += 1) {
        sideBox(g, s, 1.94, 2.06, 0.07, 0.13, -7.2 + k * 0.22, -7.06 + k * 0.22, MAT.rubber, 0.01)
      }
      for (let r = 0; r < 3; r += 1) {
        for (let k = 0; k < 34; k += 1) {
          if ((k * 7 + r * 5) % 9 === 0) continue
          const x = 0.14 + k * 0.0535
          sideBox(
            g,
            s,
            x,
            x + 0.024,
            0.07,
            0.079,
            -6.15 + r * 0.035,
            -6.136 + r * 0.035,
            (k + r) % 4 ? MAT.cap : MAT.black,
            0.002,
          )
        }
      }
      for (let r = 0; r < 22; r += 1) {
        for (const x of [0.33, 0.37, 1.63, 1.67]) {
          if ((r * 5 + x * 100) % 7 < 1) continue
          sideBox(g, s, x, x + 0.02, 0.07, 0.078, -5.98 + r * 0.034, -5.965 + r * 0.034, MAT.cap, 0.002)
        }
      }
      for (let k = 0; k < 9; k += 1) {
        sideBox(
          g,
          s,
          0.5 + k * 0.12,
          0.58 + k * 0.12,
          0.07,
          0.1,
          -5.27,
          -5.19,
          k % 3 ? MAT.black : MAT.rubber,
          0.006,
        )
      }
    }),
  )
}

/** Where the NVLink cables of each GPU leave the tray. */
export function linkConnectors(g: Geometry, gpus: number[]) {
  gpus.forEach((x, i) => g.part('NVLink connector ' + i, () => {
      g.box(x - 0.3, x + 0.3, 0.05, 0.36, -7.55, -7.3, MAT.plug, 0.015)
      for (let k = 0; k < 8; k += 1) {
        g.box(x - 0.27 + k * 0.07, x - 0.22 + k * 0.07, 0.1, 0.3, -7.3, -7.285, MAT.cap, 0.002)
      }
    }),
  )
}

/** The row of eight fans. */
export function fans(g: Geometry, art: Art) {
  g.part('Fan modules', () => {
    for (const [a, b] of [[-2.1, -1.68], [-1.66, -1.24], [-1.22, -0.8], [-0.6, -0.18], [0.18, 0.6], [0.8, 1.22], [1.24, 1.66], [1.68, 2.1]]) {
      g.box(a, b, 0.02, 0.37, -3.9, -3.34, MAT.black, 0.012, { faces: '+z-z', area: art.fan })
      g.box(a + 0.03, b - 0.03, 0.37, 0.378, -3.86, -3.66, MAT.dark, 0.003)
      g.box(a + 0.03, b - 0.03, 0.37, 0.378, -3.58, -3.38, MAT.dark, 0.003)
    }
  })
}

/** Everything inside a compute tray except the cold plates. */
export function trayInside(g: Geometry, art: Art) {
  chips(g, art, GPU_X)
  superchipBoards(g, art)
  linkConnectors(g, GPU_X)
  NIC_X.forEach((x, i) => g.part('ConnectX-7, card ' + i, () => {
      g.box(x - 0.36, x + 0.36, 0.1, 0.115, -4.98, -4.42, MAT.pcb, 0.003, { faces: '+y', area: art.board })
      g.box(x - 0.15, x + 0.15, 0.115, 0.15, -4.86, -4.56, MAT.black, 0.006)
      g.box(x - 0.3, x + 0.3, 0.115, 0.2, -4.52, -4.43, MAT.plug, 0.008)
    }),
  )
  g.part('Manifold inside the tray', () => {
    both((s) => {
      for (const z of [-4.02, -4.24]) {
        sideBox(g, s, 1.72, 1.98, 0.1, 0.34, z - 0.09, z + 0.09, MAT.steel, 0.02)
        g.cylinder([s * 1.45, 0.22, z], 0.075, 0.27, 0, MAT.nick, 20)
        g.cylinder([s * 1.3, 0.22, z], 0.08, 0.1, 0, MAT.yellow, 20)
        if (s > 0) {
          g.cylinder([1.1, 0.22, z], 0.06, 0.2, 0, MAT.hose, 16)
        } else {
          g.cylinder([-1.3, 0.22, z], 0.06, 0.2, 0, MAT.hose, 16)
        }
      }
    })
  })
  fans(g, art)
  g.part('Power distribution board', () => {
    g.box(-0.62, 0.72, 0.05, 0.07, -2.92, -1.78, MAT.pcb, 0.004, { faces: '+y', area: art.board })
    for (const x of [0.12, -0.5]) {
      for (let k = 0; k < 12; k += 1) {
        g.box(x + k * 0.046, x + k * 0.046 + 0.02, 0.07, 0.3, -2.88, -2.25, MAT.steel, 0.002)
      }
    }
    g.box(-0.2, 0.1, 0.07, 0.33, -2.2, -1.86, MAT.black, 0.03)
  })
  g.part('BMC', () => {
    g.box(-0.88, -0.7, 0.05, 0.36, -2.8, -1.8, MAT.pcb, 0.01, { faces: '-x+x+y', area: art.board })
    g.box(-0.69, -0.66, 0.1, 0.28, -2.6, -2.35, MAT.black, 0.004)
  })
  SIDES.forEach(
    (s, i) => g.part('BlueField-3, card ' + i, () => {
      sideBox(g, s, 0.96, 2.14, 0.02, 0.05, -2.92, -1.1, MAT.steel2, 0.004)
      sideBox(g, s, 1.35, 1.98, 0.06, 0.08, -2.8, -2.3, MAT.pcb, 0.004, { faces: '+y', area: art.board })
      sideBox(g, s, 1.05, 2.05, 0.06, 0.08, -1.72, -1.12, MAT.pcb, 0.004, { faces: '+y', area: art.board })
      for (let k = 0; k < 9; k += 1) {
        sideBox(g, s, 1.2, 1.85, 0.08, 0.28, -1.66 + k * 0.055, -1.64 + k * 0.055, MAT.steel, 0.002)
      }
      sideBox(g, s, 0.96, 0.985, 0.05, 0.39, -2.92, -1.1, MAT.steel, 0.004)
    }),
  )
  g.part('E1.S NVMe drives', () => {
    for (let k = 0; k < 8; k += 1) {
      g.box(
        -0.78 + k * 0.155,
        -0.67 + k * 0.155,
        0.05,
        0.36,
        -1.6,
        -1.1,
        k % 2 ? MAT.black : MAT.steel,
        0.008,
      )
    }
  })
  g.part('M.2 boot drive', () => {
    g.box(1.72, 1.9, 0.3, 0.315, -5.9, -4.85, MAT.pcb, 0.003, { faces: '+y', area: art.board })
    g.box(1.76, 1.86, 0.315, 0.33, -5.7, -5.45, MAT.black, 0.003)
    g.box(1.76, 1.86, 0.315, 0.33, -5.3, -5.05, MAT.black, 0.003)
  })
  g.part('HMC, TPM and battery', () => {
    g.box(-2.02, -1.76, 0.3, 0.315, -5.95, -4.6, MAT.pcb, 0.003, { faces: '+y', area: art.board })
    g.box(-1.95, -1.83, 0.315, 0.335, -5.35, -5.2, MAT.black, 0.003)
    g.cylinder([-1.89, 0.315, -5.72], 0.075, 0.035, 1, MAT.nick, 20)
    g.box(-1.94, -1.84, 0.315, 0.33, -4.86, -4.76, MAT.black, 0.003)
  })
  g.part('Power cables', () => {
    g.tube(
      [[0.06, 0.2, -7.3], [0.06, 0.24, -6.2], [0.04, 0.24, -4.6], [0.12, 0.24, -3.6], [0.1, 0.24, -2.2]],
      0.045,
      MAT.orange,
      0.5,
    )
    g.tube(
      [[-0.06, 0.2, -7.3], [-0.06, 0.24, -6.2], [-0.06, 0.24, -4.6], [0, 0.24, -3.6], [-0.02, 0.24, -2.2]],
      0.045,
      MAT.orange,
      0.5,
    )
    g.tube(
      [[0.18, 0.16, -7.3], [0.17, 0.2, -5.4], [0.16, 0.2, -3.4], [0.3, 0.2, -2.5]],
      0.038,
      MAT.rubber,
      0.5,
    )
    g.tube(
      [[-0.17, 0.16, -7.3], [-0.17, 0.2, -5.4], [-0.15, 0.2, -3.4], [-0.3, 0.2, -2.5]],
      0.038,
      MAT.rubber,
      0.5,
    )
  })
  g.part(
    'Network cables',
    () => both((s) => {
      for (let k = 0; k < 4; k += 1) {
        const x = s * (0.62 + (k > 1 ? 0.88 : 0) + (k % 2) * 0.08)
        g.tube(
          [
            [x, 0.16, -4.45],
            [s * (0.72 + k * 0.03), 0.12 + k * 0.05, -4.1],
            [s * (0.68 + k * 0.025), 0.12 + k * 0.05, -3.2],
            [s * (0.9 + k * 0.02), 0.12 + k * 0.05, -2.6],
            [s * (1.0 + k * 0.24), 0.12 + k * 0.03, -1.9],
            [s * (1.1 + k * 0.24), 0.14, -1.1],
          ],
          0.026,
          MAT.rubber,
          0.3,
          6,
        )
      }
    }),
  )
  g.part('Cold water hose', () => {
    g.tube(
      [
        [-1.96, 0.21, -7.56], [-1.96, 0.24, -7.0], [-2.08, 0.27, -6.3], [-2.08, 0.27, -4.6],
        [-1.88, 0.25, -4.24],
      ],
      0.062,
      MAT.hose,
      0.3,
      12,
    )
  })
  g.part('Hot water hose', () => {
    g.tube(
      [
        [1.96, 0.21, -7.56], [1.96, 0.24, -7.0], [2.08, 0.27, -6.3], [2.08, 0.27, -4.6],
        [1.88, 0.25, -4.24],
      ],
      0.062,
      MAT.hose,
      0.3,
      12,
    )
  })
}

/** The cold plates on the GPUs. */
export function gpuPlates(g: Geometry, gpus: number[]) {
  gpus.forEach((x, i) => g.part('Cold plate, GPU ' + i, () => {
      g.box(x - 0.41, x + 0.41, 0.114, 0.15, -7.2, -6.36, MAT.copper, 0.008)
      g.box(x - 0.4, x + 0.4, 0.15, 0.3, -7.19, -6.37, MAT.black, 0.03)
      g.box(x - 0.16, x + 0.16, 0.3, 0.335, -6.94, -6.62, MAT.dark, 0.03)
      g.box(x - 0.08, x + 0.3, 0.3, 0.325, -6.86, -6.7, MAT.dark, 0.02)
      for (const [a, b] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]]) {
        g.cylinder([x + a, 0.3, -6.78 + b], 0.03, 0.025, 1, MAT.steel, 12)
      }
    }),
  )
}

/** The cold plates and their hoses, which lift off together. */
export function trayPlates(g: Geometry) {
  gpuPlates(g, GPU_X)
  SIDES.forEach(
    (s, i) => g.part('Cold plate, CPU ' + i, () => {
      sideBox(g, s, 0.24, 1.72, 0.112, 0.15, -6.12, -5.08, MAT.copper, 0.008)
      sideBox(g, s, 0.22, 1.74, 0.15, 0.315, -6.14, -5.06, MAT.black, 0.02)
      sideBox(g, s, 0.34, 1.62, 0.15, 0.27, -5.04, -4.42, MAT.steel2, 0.012)
    }),
  )
  g.part(
    'Coolant hoses',
    () => both((s) => {
      g.tube(
        [
          [s * 1.12, 0.31, -6.1],
          [s * 1.12, 0.345, -5.6],
          [s * 1.0, 0.345, -4.9],
          [s * 0.74, 0.33, -4.5],
          [s * 0.78, 0.25, -4.02],
          [s * 1.25, 0.22, -4.02],
        ],
        0.055,
        MAT.hose,
        0.32,
        12,
      )
      g.tube(
        [
          [s * 1.32, 0.31, -5.4],
          [s * 1.3, 0.345, -5.1],
          [s * 1.18, 0.345, -4.7],
          [s * 0.92, 0.3, -4.24],
          [s * 1.25, 0.22, -4.24],
        ],
        0.055,
        MAT.hose,
        0.28,
        12,
      )
    }),
  )
}

/** Plain blocks for the chips, used in the see-through views. */
export function trayChips(g: Geometry, gpus: number[]) {
  gpus.forEach((x, i) => g.part('GPU ' + i, () => g.box(x - 0.39, x + 0.39, 0.07, 0.36, -7.2, -6.36, MAT.gpu, 0.03)),
  )
  CPU_X.forEach((x, i) => g.part(
      'Grace CPU ' + i,
      () => g.box(x - 0.3, x + 0.3, 0.09, 0.3, -5.95, -5.35, MAT.cpu, 0.03),
    ),
  )
}
