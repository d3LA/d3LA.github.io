// A Grand Teton server after the pictures in Meta’s public specifications: three trays from the front and
// fans at the back. Lengths are measured in those pictures. The covers and air guides are left out, so the
// parts can be seen. Every shape has the middle of the server at zero.
import type { Geometry, Material } from '../rack3d/geometry'
import { both, sideBox, type Art } from '../rack3d/parts/helpers'
import { MAT, material } from '../rack3d/parts/materials'
import type { Vec3 } from '../rack3d/vector'
import { CHIP_Y, SERVER, TEAM, behind, gpuAt, numbersTo, nvSwitchAt } from './layout'

const CASE = material('#a3a9ae', 0.6, 0.42)
const FIN = material('#c3c8cc', 1, 0.36)
const COVER = material('#8d9399', 0.8, 0.4)
const CONNECTOR = material('#7b838a', 0.3, 0.5)
const TOUCH = material('#57c84d', 0, 0.45)
const LAMP = material('#7fd08c', 0, 0.4, 0.9)
const MEMORY = material('#26313c', 0.1, 0.5)
const CHIP = material('#17191b', 0.1, 0.4)
/** The kinds of chips have the same colors as on the rack page. */
const KIND = { gpu: material('#8fae5f', 0.2, 0.42), nvlink: material('#4fa79a', 0.2, 0.42), cpu: material('#5f86b8', 0.2, 0.42), pcie: material('#c08a4a', 0.2, 0.42) }

const [HALF_W, HALF_H, HALF_D] = [SERVER.width / 2, SERVER.height / 2, SERVER.depth / 2]
/** The bottom of each tray, from the top tray down. */
const FLOOR = { processors: 0.96, switches: 0, gpus: -HALF_H }
const TRAY_W = 2.51
/** The plugs at the back of the trays have eight places. */
export const plugX = (place: number) => (place - 4.5) * 0.58

/** The front of a tray, cut from the drawing of the whole front. `low` and `high` count from the bottom. */
function face(g: Geometry, art: Art, low: number, high: number) {
  const [left, top, right, bottom] = art.server
  const at = (y: number) => bottom - ((y + HALF_H) / SERVER.height) * (bottom - top)
  g.box(-HALF_W, HALF_W, low, high, HALF_D - 0.07, HALF_D, CASE, 0, { faces: '+z', area: [left, at(high), right, at(low)] })
}

/** The metal sheet of a tray and its circuit board. */
function sheet(g: Geometry, floor: number, high: number, board: { half: number; from: number; to: number }) {
  const back = behind(560)
  g.box(-TRAY_W, TRAY_W, floor + 0.01, floor + 0.04, back, HALF_D - 0.07, CASE, 0)
  both((s) => sideBox(g, s, TRAY_W - 0.04, TRAY_W, floor + 0.04, high, back, HALF_D - 0.07, CASE, 0))
  g.box(-board.half, board.half, floor + 0.09, floor + 0.13, behind(board.to), behind(board.from), MAT.pcb, 0)
}

/** Upright fins with a colored plate on top. The air runs through them from the front to the back. */
function cooler(g: Geometry, [x, top, z]: Vec3, [width, height, depth]: Vec3, color: Material, fins: number) {
  const [w, d] = [width / 2, depth / 2]
  g.box(x - w, x + w, top - height, top - height + 0.1, z - d, z + d, FIN, 0)
  const pitch = (width - 0.03) / (fins - 1)
  for (let i = 0; i < fins; i += 1) g.box(x - w + i * pitch, x - w + i * pitch + 0.03, top - height + 0.1, top - 0.04, z - d, z + d, FIN, 0)
  g.box(x - w, x + w, top - 0.04, top, z - d, z + d, COVER, 0)
  // A sloped edge in front leads the air in, and four screws hold the cooler.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cylinder([x + sx * (w - 0.07), top, z + sz * (d - 0.07)], 0.028, 0.02, 1, MAT.steel2, 8)
  g.box(x - w * 0.5, x + w * 0.5, top, top + 0.012, z - d * 0.5, z + d * 0.5, color, 0)
}

/** The plugs that meet the cables at the back when the tray slides in. */
function plugs(g: Geometry, floor: number, places: number[], from: number) {
  g.part('Plugs to the other trays', () => {
    for (const place of places) g.box(plugX(place) - 0.2, plugX(place) + 0.2, floor + 0.13, floor + 0.5, behind(from + 60), behind(from), CONNECTOR, 0.02)
  })
}

/** The top tray: two processors with their memory. */
export function processorTray(g: Geometry, art: Art) {
  const floor = FLOOR.processors
  const board = floor + 0.13
  g.part('Server', () => {
    sheet(g, floor, floor + 0.6, { half: 2.36, from: 125, to: 567 })
    face(g, art, floor, HALF_H)
  })
  g.part('Status light', () => g.box(-0.42, -0.36, floor + 0.11, floor + 0.17, HALF_D, HALF_D + 0.015, LAMP, 0))
  for (const [n, x] of [[1, -1.26], [2, 1.26]]) {
    g.part(`Processor ${n}`, () => {
      g.box(x - 0.42, x + 0.42, board, board + 0.08, behind(436), behind(312), MAT.stiff, 0.01)
      cooler(g, [x, board + 0.5, behind(374)], [0.8, 0.42, 1.1], KIND.cpu, 14)
      // Heat pipes lead to a second cooler, which gets fresh air first.
      for (let pipe = 0; pipe < 5; pipe += 1) {
        const px = x + (pipe - 2) * 0.09
        g.tube([[px, board + 0.14, behind(330)], [px, board + 0.16, behind(290)], [px, board + 0.3, behind(258)], [px, board + 0.3, behind(240)]], 0.032, MAT.copper, 0.1, 6, undefined, 3)
      }
      cooler(g, [x, board + 0.72, behind(230)], [2.2, 0.72, 0.6], KIND.cpu, 34)
    })
  }
  g.part('Memory', () => {
    for (const bank of [-2.03, -0.5, 0.5, 2.03]) {
      for (let i = 0; i < 8; i += 1) {
        const x = bank + (i - 3.5) * 0.08
        g.box(x - 0.028, x + 0.028, board, board + 0.05, behind(472), behind(292), CHIP, 0)
        g.box(x - 0.014, x + 0.014, board + 0.05, board + 0.36, behind(450), behind(314), MEMORY, 0)
      }
    }
  })
  g.part('Network cards for storage', () => both((s) => networkCard(g, s * 1.87, floor + 0.12)))
  g.part('Management card', () => {
    g.box(-1.2, -0.12, floor + 0.16, floor + 0.19, behind(145), behind(8), MAT.pcb, 0)
    g.box(-0.95, -0.7, floor + 0.19, floor + 0.23, behind(85), behind(55), CHIP, 0)
    g.box(-0.55, -0.35, floor + 0.19, floor + 0.23, behind(80), behind(60), CHIP, 0)
  })
  g.part('Boot drive', () => g.box(-0.06, 0.2, floor + 0.08, floor + 0.44, behind(120), behind(8), COVER, 0.01))
  plugs(g, floor, [2, 3, 6, 7], 520)
}

/** A network card: the cage for the cable, the chip under its cooler and the board. */
function networkCard(g: Geometry, x: number, y: number) {
  g.box(x - 0.38, x + 0.38, y, y + 0.025, behind(118), behind(8), MAT.pcb, 0)
  g.box(x + 0.02, x + 0.24, y + 0.025, y + 0.14, behind(60), behind(6), MAT.steel, 0)
  for (let fin = 0; fin < 7; fin += 1) g.box(x - 0.3 + fin * 0.09, x - 0.27 + fin * 0.09, y + 0.025, y + 0.15, behind(110), behind(66), FIN, 0)
}

/** The middle tray: four PCIe switches connect the processors, the GPUs, the network cards and the drives. */
export function switchTray(g: Geometry, art: Art) {
  const floor = FLOOR.switches
  const board = floor + 0.13
  const groups = [-1.8, -0.6, 0.6, 1.8]
  g.part('Server', () => {
    sheet(g, floor, floor + 0.6, { half: 2.4, from: 130, to: 555 })
    face(g, art, floor, FLOOR.processors)
  })
  g.part('Flash drives', () => {
    for (const group of [0, 1, 2, 3]) {
      for (let i = 0; i < 4; i += 1) {
        const x = -2.16 + group * 1.18 + i * 0.27
        g.box(x - 0.11, x + 0.11, floor + 0.06, floor + 0.38, behind(120), behind(8), COVER, 0.01)
      }
    }
  })
  const cards = [-1.66, -0.65, 0.67, 1.66]
  g.part('Network cards', () => {
    for (const x of cards) for (const y of [0.42, 0.64]) networkCard(g, x, floor + y)
  })
  g.part('Cables to the network cards', () => {
    cards.forEach((x, i) => {
      for (const [level, y] of [0.46, 0.68].entries()) {
        for (let strand = 0; strand < 3; strand += 1) {
          const [from, to] = [x - 0.2 + strand * 0.2, groups[i] - 0.24 + strand * 0.24]
          const z = behind(250 + level * 32)
          g.tube([[from, floor + y, behind(116)], [from, floor + 0.62 + level * 0.12, behind(150)], [to, floor + 0.62 + level * 0.12, z], [to, board + 0.1, z]], 0.06, MAT.rubber, 0.24, 6, undefined, 4)
        }
        g.box(groups[i] - 0.36, groups[i] + 0.36, board, board + 0.14, behind(268 + level * 32), behind(240 + level * 32), CONNECTOR, 0)
      }
    })
  })
  groups.forEach((x, i) => {
    g.part(`PCIe switch ${i + 1}`, () => {
      g.box(x - 0.36, x + 0.36, board, board + 0.05, behind(464), behind(392), MAT.stiff, 0)
      cooler(g, [x, board + 0.63, behind(428)], [0.6, 0.6, 0.58], KIND.pcie, 13)
    })
  })
  plugs(g, floor, [1, 2, 3, 4, 5, 6, 7, 8], 495)
}

/** The bottom tray: NVIDIA’s HGX board with eight GPUs and the four NVLink switches in front of them. */
export function gpuTray(g: Geometry, art: Art) {
  const floor = FLOOR.gpus
  const board = floor + 0.13
  g.part('Server', () => {
    sheet(g, floor, floor + 0.95, { half: 2.08, from: 25, to: 578 })
    face(g, art, floor, FLOOR.switches)
    both((s) => sideBox(g, s, 1.76, 1.98, board, board + 0.4, behind(455), behind(135), CONNECTOR, 0.02))
  })
  for (const gpu of numbersTo(TEAM)) {
    const [x, , z] = gpuAt(gpu)
    g.part(`GPU ${gpu}`, () => gpuModule(g, x, z))
  }
  for (const n of numbersTo(4)) {
    const at = nvSwitchAt(n)
    g.part(`NVLink switch ${n}`, () => cooler(g, at, [0.8, at[1] - board, 0.95], KIND.nvlink, 14))
  }
  g.part('Signal boosters', () => {
    for (let i = 0; i < 8; i += 1) {
      const x = (i - 3.5) * 0.42
      g.box(x - 0.13, x + 0.13, board, board + 0.06, behind(515), behind(485), CHIP, 0)
      for (let fin = 0; fin < 4; fin += 1) g.box(x - 0.12 + fin * 0.075, x - 0.1 + fin * 0.075, board + 0.06, board + 0.2, behind(515), behind(485), FIN, 0)
    }
  })
  plugs(g, floor, [1, 4, 5, 8], 530)
}

/** A GPU without its cooler: the chip in the middle, its memory at both sides and the power parts around them. */
function gpuModule(g: Geometry, x: number, z: number) {
  const base = FLOOR.gpus + 0.17
  const top = CHIP_Y - 0.05
  g.box(x - 0.39, x + 0.39, base, top - 0.06, z - 0.73, z + 0.73, MAT.pcb, 0)
  g.box(x - 0.29, x + 0.29, top - 0.06, top - 0.02, z - 0.29, z + 0.29, MAT.pkg, 0)
  for (const s of [-1, 1]) {
    g.box(x + s * 0.275 - 0.015, x + s * 0.275 + 0.015, top - 0.02, top + 0.01, z - 0.29, z + 0.29, MAT.stiff, 0)
    g.box(x - 0.26, x + 0.26, top - 0.02, top + 0.01, z + s * 0.275 - 0.015, z + s * 0.275 + 0.015, MAT.stiff, 0)
    for (const stack of [-1, 0, 1]) g.box(x + s * 0.195 - 0.05, x + s * 0.195 + 0.05, top - 0.02, top + 0.015, z + stack * 0.115 - 0.052, z + stack * 0.115 + 0.052, CHIP, 0)
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 7; i += 1) {
        const [px, pz] = [x - 0.3 + i * 0.1, z + s * (0.38 + row * 0.12)]
        g.box(px - 0.035, px + 0.035, top - 0.06, top - 0.06 + (row === 1 ? 0.07 : 0.04), pz - 0.04, pz + 0.04, row === 1 ? MAT.cap : MAT.dark, 0)
      }
    }
  }
  g.box(x - 0.13, x + 0.13, top - 0.02, top + 0.02, z - 0.16, z + 0.16, MAT.die, 0)
}

/** The coolers of the eight GPUs. They come off when somebody looks at a chip. */
export function gpuCoolers(g: Geometry) {
  for (const gpu of numbersTo(TEAM)) {
    const [x, top, z] = gpuAt(gpu)
    g.part(`GPU ${gpu}`, () => cooler(g, [x, top, z], [0.78, top - CHIP_Y, 1.46], KIND.gpu, 14))
  }
}

const FAN_X = [-2.14, -0.95, 0.95, 2.14]
const FAN_Y = [1.43, 0.48, -0.48, -1.43]

/** What stays in the rack: the case with the cables and the power boards at the back. */
export function chassis(g: Geometry) {
  const inner = behind(785)
  g.part('Server', () => {
    both((s) => sideBox(g, s, HALF_W - 0.05, HALF_W, -HALF_H, HALF_H, -HALF_D, HALF_D - 0.07, CASE, 0))
    g.box(-HALF_W, HALF_W, -HALF_H, -HALF_H + 0.01, -HALF_D, HALF_D - 0.07, CASE, 0)
    // The frame that holds the plugs for the trays.
    for (const y of [-HALF_H + 0.02, -0.06, 0.9, HALF_H - 0.1]) g.box(-HALF_W + 0.05, HALF_W - 0.05, y, y + 0.08, behind(592), behind(586), COVER, 0)
  })
  g.part('Cables between the trays', () => {
    const [high, middle, low] = [FLOOR.processors + 0.34, FLOOR.switches + 0.34, FLOOR.gpus + 0.34]
    const loop = (from: [number, number], to: [number, number], reach: number, color: Material) =>
      g.tube([[plugX(from[0]), from[1], behind(590)], [plugX(from[0]), from[1], behind(reach)], [plugX(to[0]), to[1], behind(reach)], [plugX(to[0]), to[1], behind(590)]], 0.13, color, 0.42, 8, undefined, 5)
    for (const place of [2, 3, 6, 7]) loop([place, high], [place, middle + 0.12], 700, MAT.hose)
    for (const place of [1, 4, 5, 8]) loop([place, middle], [place, low], 735, MAT.rubber)
  })
  g.part('Power boards', () => {
    g.box(-HALF_W + 0.12, -HALF_W + 0.17, -HALF_H + 0.4, HALF_H - 0.12, behind(740), behind(605), MAT.pcb, 0)
    for (let i = 0; i < 4; i += 1) for (let fin = 0; fin < 5; fin += 1) g.box(-HALF_W + 0.17, -HALF_W + 0.42, -1.2 + i * 0.44 + fin * 0.07, -1.17 + i * 0.44 + fin * 0.07, behind(690), behind(620), FIN, 0)
    g.box(-HALF_W + 0.2, HALF_W - 0.2, -HALF_H + 0.12, -HALF_H + 0.16, behind(760), behind(610), MAT.pcb, 0)
    both((s) => g.tube([[s * 1.9, -HALF_H + 0.16, behind(740)], [s * 1.9, -HALF_H + 0.5, behind(740)], [s * 1.5, -HALF_H + 0.5, behind(740)], [s * 1.5, -HALF_H + 0.16, behind(740)]], 0.035, TOUCH, 0.12, 6, undefined, 3))
  })
  g.part('Power plugs', () => {
    for (const y of FAN_Y.slice(0, 3)) {
      g.box(-0.26, 0.26, y - 0.13, y + 0.13, -HALF_D + 0.1, -HALF_D + 0.3, KIND.pcie, 0.02)
      both((s) => g.box(s * 0.1 - 0.05, s * 0.1 + 0.05, y - 0.16, y + 0.16, -HALF_D - 0.05, -HALF_D + 0.5, KIND.cpu, 0.01))
    }
    // One cable feeds the upright board and two feed the flat one.
    for (const [strand, color] of [MAT.red, MAT.rubber].entries()) {
      const x = strand * 0.12 - 0.06
      g.tube([[x, FAN_Y[0], -HALF_D + 0.5], [x, FAN_Y[0], behind(690)], [-HALF_W + 0.3, FAN_Y[0] + 0.1 - strand * 0.14, behind(690)]], 0.055, color, 0.2, 6, undefined, 4)
      for (const [i, y] of FAN_Y.slice(1, 3).entries()) {
        const at = x + (i - 0.5) * 0.5
        g.tube([[x, y, -HALF_D + 0.5], [at, y, behind(715 - i * 25)], [at, -HALF_H + 0.2, behind(715 - i * 25)]], 0.055, color, 0.2, 6, undefined, 4)
      }
    }
  })
  g.part('Fan boards', () => both((s) => g.box(s * 1.545 - 0.13, s * 1.545 + 0.13, -HALF_H + 0.1, HALF_H - 0.1, inner - 0.02, inner + 0.02, MAT.pcb, 0)))
}

/** The top of the case. It is gone while the back stands open. */
export const lid = (g: Geometry) =>
  g.part('Server', () => g.box(-HALF_W, HALF_W, HALF_H - 0.03, HALF_H, -HALF_D, HALF_D - 0.07, CASE, 0))

/** Sixteen fans pull the air through all trays. */
export function fans(g: Geometry, art: Art) {
  FAN_Y.forEach((y, row) =>
    FAN_X.forEach((x, column) =>
      g.part(`Fan ${row * 4 + column + 1}`, () => {
        g.box(x - 0.44, x + 0.44, y - 0.44, y + 0.44, -HALF_D, -HALF_D + 0.62, COVER, 0.02, { faces: '-z', area: art.fan })
        const side = x + (column % 2 ? -0.5 : 0.5)
        g.box(side - 0.05, side + 0.05, y - 0.08, y + 0.08, -HALF_D - 0.08, -HALF_D + 0.1, TOUCH, 0.01)
      }),
    ),
  )
}
