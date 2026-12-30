// NVIDIA’s DGX H200 after the pictures in its user guide: a GPU tray, a motherboard tray and six power supplies
// that come out at the back, and fans and drives at the front. Lengths are measured in those pictures. Covers
// and air guides are left out, so the parts can be seen. Every shape has the middle of the server at zero.
import type { Geometry } from '../rack3d/geometry'
import { both, sideBox, type Art } from '../rack3d/parts/helpers'
import { MAT, material } from '../rack3d/parts/materials'
import { CHIP, CONNECTOR, FIN, KIND, cooler, gpuModule } from '../train3d/hgx'
import { CHIP_Y, FLOOR, GPUS, SERVER, TILE_HEIGHT, deep, gpuAt, numbersTo, nvSwitchAt } from './layout'

const CASE = material('#c3c7ca', 0.7, 0.42)
const DARK_CASE = material('#4a4d51', 0.4, 0.5)
const GOLD = material('#b3a583', 0.8, 0.42)
const TOUCH = material('#b9d34a', 0, 0.45)
const MEMORY = material('#1f3a24', 0.05, 0.5)
/** The flat cables from the network chips to the ports. */
const TEAL = material('#4f97a8', 0, 0.45)
const TILE = material('#d9a13f', 0, 0.5)

const [HALF_W, HALF_H, HALF_D] = [SERVER.width / 2, SERVER.height / 2, SERVER.depth / 2]
const TRAY_W = HALF_W - 0.05
/** Where the trays end, and the board behind them that joins everything. */
const TRAY_END = 722
const MIDPLANE = 742

/** The back of a tray, cut from the drawing of the whole back. `low` and `high` count from the middle. */
function face(g: Geometry, art: Art, low: number, high: number) {
  const [left, top, right, bottom] = art.back
  const at = (y: number) => bottom - ((y + HALF_H) / SERVER.height) * (bottom - top)
  g.box(-HALF_W, HALF_W, low, high, HALF_D - 0.07, HALF_D, CASE, 0, { faces: '+z', area: [left, at(high), right, at(low)] })
}

/** The metal sheet of a tray with its sides. */
function sheet(g: Geometry, floor: number, high: number) {
  g.box(-TRAY_W, TRAY_W, floor + 0.01, floor + 0.04, deep(TRAY_END), HALF_D - 0.07, CASE, 0)
  both((s) => sideBox(g, s, TRAY_W - 0.04, TRAY_W, floor + 0.04, high, deep(TRAY_END), HALF_D - 0.07, CASE, 0))
}

/** The plugs at the inner end of a tray. */
function plugs(g: Geometry, floor: number, places: number[]) {
  g.part('Plugs to the midplane', () => {
    for (const x of places) g.box(x - 0.17, x + 0.17, floor + 0.12, floor + 0.62, deep(TRAY_END + 12), deep(TRAY_END - 45), CHIP, 0.02)
  })
}

/** The upper tray: eight GPUs and the four NVLink switches that join them. */
export function gpuTray(g: Geometry, art: Art) {
  const floor = FLOOR.gpus
  const board = floor + 0.16
  g.part('GPU tray', () => {
    sheet(g, floor, floor + 1.25)
    face(g, art, floor + 0.02, HALF_H)
    g.box(-1.9, 1.9, board - 0.04, board, deep(700), deep(148), MAT.pcb, 0)
    // The light sheet between the back and the switches.
    g.box(-TRAY_W + 0.05, TRAY_W - 0.05, floor + 0.3, floor + 0.33, deep(140), deep(16), CASE, 0)
    both((s) => sideBox(g, s, 1.82, TRAY_W - 0.05, floor + 0.7, floor + 0.74, deep(655), deep(165), CASE, 0))
    g.box(-TRAY_W, TRAY_W, floor + 0.62, floor + 0.7, deep(706), deep(672), CASE, 0.01)
  })
  for (const gpu of numbersTo(GPUS)) {
    const [x, , z] = gpuAt(gpu)
    g.part(`GPU ${gpu}`, () => gpuModule(g, [x, CHIP_Y, z], board))
  }
  for (const n of numbersTo(4)) {
    const at = nvSwitchAt(n)
    g.part(`NVLink switch ${n}`, () => cooler(g, at, [0.82, at[1] - board, 0.98], KIND.nvlink, 14))
  }
  plugs(g, floor, [-1.9, -1.5, -0.9, 0.9, 1.5, 1.9])
}

/** The coolers of the eight GPUs. They come off when somebody looks at a chip. */
export function gpuCoolers(g: Geometry) {
  for (const gpu of numbersTo(GPUS)) {
    const [x, top, z] = gpuAt(gpu)
    g.part(`GPU ${gpu}`, () => cooler(g, [x, top, z], [0.8, top - CHIP_Y, 1.56], KIND.gpu, 14))
  }
}

/** The middle tray: processors, memory, network and the ports. */
export function boardTray(g: Geometry, art: Art) {
  const floor = FLOOR.board
  const board = floor + 0.13
  g.part('Motherboard tray', () => {
    sheet(g, floor, floor + 0.5)
    face(g, art, floor + 0.01, FLOOR.gpus)
    g.box(-2.12, 2.12, board - 0.04, board, deep(712), deep(218), MAT.pcb, 0)
    for (const [from, to] of [[482, 534], [663, 712]]) g.box(-TRAY_W, TRAY_W, floor + 0.74, floor + 0.8, deep(to), deep(from), CASE, 0.01)
  })
  for (const [n, from, to] of [[1, -1.49, -0.68], [2, 0.62, 1.47]]) {
    g.part(`Processor ${n}`, () => cooler(g, [(from + to) / 2, board + 0.58, deep(300)], [to - from, 0.58, 1.2], KIND.cpu, 16))
  }
  g.part('Memory', () => {
    for (const [from, to, count] of [[-2.1, -1.56, 8], [-0.62, 0.56, 16], [1.53, 2.1, 8]]) {
      for (let i = 0; i < count; i += 1) {
        const x = from + ((i + 0.5) * (to - from)) / count
        g.box(x - 0.026, x + 0.026, board, board + 0.05, deep(382), deep(234), CHIP, 0)
        g.box(x - 0.013, x + 0.013, board + 0.05, board + 0.34, deep(374), deep(242), MEMORY, 0)
      }
    }
  })
  ;[-0.39, 0.33].forEach((x, i) => {
    g.part(`PCIe switch ${i + 1}`, () => cooler(g, [x, board + 0.5, deep(445)], [0.58, 0.5, 0.4], KIND.pcie, 12))
  })
  // Two boards with four network chips each. Every GPU has one of them.
  ;[-1.07, 1.03].forEach((x, i) => {
    g.part(`Network module ${i + 1}`, () => {
      g.box(x - 0.86, x + 0.86, board, board + 0.05, deep(655), deep(545), MAT.pcb, 0)
      for (let chip = 0; chip < 4; chip += 1) cooler(g, [x + (chip - 1.5) * 0.41, board + 0.42, deep(600)], [0.38, 0.37, 0.92], CONNECTOR, 8)
    })
  })
  g.part('Cables to the ports', () => {
    for (const [i, x] of [-1.4, -0.72, 0.68, 1.38].entries()) {
      const side = i < 2 ? -1 : 1
      const lane = i % 3 ? 0.62 : 0.68
      const port = (i - 1.5) * 0.25
      for (const strand of [-0.05, 0.05]) {
        g.tube([[x + strand, board + 0.3, deep(552)], [x + strand, board + 0.3, deep(500)], [side * (2.14 - (i % 3 ? 0.12 : 0)), board + lane, deep(420)], [side * (2.14 - (i % 3 ? 0.12 : 0)), board + lane, deep(225)], [port + strand, board + 0.42, deep(205)], [port + strand, board + 0.42, deep(120)]], 0.045, TEAL, 0.3, 6, undefined, 4)
      }
    }
  })
  g.part('Ports to the other servers', () => {
    for (let i = 0; i < 4; i += 1) {
      const x = [-0.38, -0.14, 0.14, 0.38][i]
      g.box(x - 0.11, x + 0.11, board + 0.36, board + 0.5, deep(122), deep(8), MAT.steel, 0.01)
      for (let fin = 0; fin < 5; fin += 1) g.box(x - 0.09 + fin * 0.04, x - 0.075 + fin * 0.04, board + 0.5, board + 0.6, deep(112), deep(30), FIN, 0)
    }
  })
  const card = (x: number, name: string) =>
    g.part(name, () => {
      g.box(x - 0.42, x + 0.42, board + 0.3, board + 0.33, deep(192), deep(20), MAT.pcb, 0)
      for (const port of [-0.23, 0]) g.box(x + port - 0.1, x + port + 0.1, board + 0.33, board + 0.45, deep(80), deep(8), MAT.steel, 0)
      cooler(g, [x + 0.05, board + 0.5, deep(135)], [0.5, 0.17, 0.6], CONNECTOR, 10)
      g.box(x + 0.44, x + 0.47, board, board + 0.62, deep(200), deep(20), MAT.pcb, 0)
    })
  card(-1.49, 'Network card 1')
  card(1.26, 'Network card 2')
  g.part('Boot drives', () => {
    g.box(0.84, 1.7, board + 0.56, board + 0.59, deep(174), deep(20), MAT.pcb, 0)
    for (const x of [1.02, 1.36]) g.box(x, x + 0.22, board + 0.59, board + 0.61, deep(120), deep(40), CHIP, 0)
  })
  g.part('Management board', () => {
    g.box(-0.58, 0.55, board + 0.04, board + 0.07, deep(200), deep(10), MAT.pcb, 0)
    g.box(-0.2, 0.05, board + 0.07, board + 0.11, deep(165), deep(140), CHIP, 0)
    g.box(-0.55, -0.38, board + 0.07, board + 0.22, deep(24), deep(8), MAT.steel, 0)
  })
  plugs(g, floor, [-1.7, -1.3, -0.5, 0.5, 1.3, 1.7])
}

/** Six power supplies side by side below the trays. */
export function powerSupplies(g: Geometry, art: Art) {
  const [left, top, right, bottom] = art.back
  const from = bottom - ((FLOOR.board - 0.02 + HALF_H) / SERVER.height) * (bottom - top)
  for (const n of numbersTo(6)) {
    const x = -2.17 + (n - 1) * 0.732
    const at = (px: number) => left + ((px + HALF_W) / SERVER.width) * (right - left)
    g.part(`Power supply ${n}`, () => {
      g.box(x, x + 0.715, FLOOR.power + 0.02, FLOOR.board - 0.02, deep(330), HALF_D, CASE, 0, { faces: '+z', area: [at(x), from, at(x + 0.715), bottom] })
      g.box(x + 0.65, x + 0.71, -1.63, -1.47, HALF_D, HALF_D + 0.1, TOUCH, 0.01)
      g.box(x + 0.12, x + 0.6, -1.76, -1.7, HALF_D, HALF_D + 0.14, MAT.dark, 0.02)
    })
  }
}

const FAN_X = [-1.605, -0.535, 0.535, 1.605]
const FAN_Y = [1.215, 0.185, -0.83]
/** Fan modules with two fans each, and the drives and the console below them. */
export function front(g: Geometry, art: Art) {
  FAN_Y.forEach((y, row) =>
    FAN_X.forEach((x, column) =>
      // From the front, the first fan is at the left.
      g.part(`Fan module ${row * 4 + 4 - column}`, () => {
        g.box(x - 0.5, x + 0.5, y - 0.495, y + 0.495, -HALF_D + 0.1, -HALF_D + 1.15, DARK_CASE, 0.02, { faces: '-z', area: art.fan })
        g.box(x - 0.055, x + 0.055, y - 0.4, y + 0.4, -HALF_D, -HALF_D + 0.1, GOLD, 0.02)
      }),
    ),
  )
  g.part('Flash drives and console', () => g.box(-HALF_W + 0.03, HALF_W - 0.03, -HALF_H + 0.02, -1.34, -HALF_D + 0.1, -HALF_D + 1.3, DARK_CASE, 0, { faces: '-z', area: art.drives }))
}

/** The cover in front of the fans. */
export const bezel = (g: Geometry, art: Art) =>
  g.part('Front cover', () => g.box(-HALF_W, HALF_W, -HALF_H, HALF_H, -HALF_D - 0.12, -HALF_D, GOLD, 0.02, { faces: '-z', area: art.bezel }))

/** What stays in the rack: the case, the ears that hold it and the midplane. */
export function chassis(g: Geometry) {
  g.part('Server', () => {
    both((s) => sideBox(g, s, HALF_W - 0.04, HALF_W, -HALF_H, HALF_H, -HALF_D, HALF_D - 0.01, CASE, 0))
    both((s) => sideBox(g, s, HALF_W, SERVER.ears / 2, -HALF_H, HALF_H, -HALF_D - 0.02, -HALF_D + 0.06, GOLD, 0.01))
    g.box(-HALF_W, HALF_W, -HALF_H, -HALF_H + 0.015, -HALF_D, HALF_D - 0.01, CASE, 0)
    g.box(-HALF_W, HALF_W, HALF_H - 0.03, HALF_H, -HALF_D, HALF_D - 0.01, CASE, 0)
  })
  g.part('Midplane', () => {
    g.box(-HALF_W + 0.05, HALF_W - 0.05, FLOOR.board + 0.04, HALF_H - 0.1, deep(MIDPLANE + 8), deep(MIDPLANE), MAT.pcb, 0)
    for (const [y, places] of [[FLOOR.board + 0.4, [-1.7, -1.3, -0.5, 0.5, 1.3, 1.7]], [FLOOR.gpus + 0.38, [-1.9, -1.5, -0.9, 0.9, 1.5, 1.9]]] as [number, number[]][]) {
      for (const x of places) g.box(x - 0.17, x + 0.17, y - 0.24, y + 0.24, deep(MIDPLANE), deep(MIDPLANE - 8), CONNECTOR, 0)
    }
  })
}

/** A closed server from outside. */
export function closedServer(g: Geometry, art: Art) {
  g.part('Server', () => {
    g.box(-HALF_W, HALF_W, -HALF_H, HALF_H, -HALF_D + 0.02, HALF_D - 0.02, CASE, 0, { faces: '+z', area: art.back })
    g.box(-HALF_W, HALF_W, -HALF_H, HALF_H, -HALF_D - 0.12, -HALF_D + 0.02, GOLD, 0.02, { faces: '-z', area: art.bezel })
    both((s) => sideBox(g, s, HALF_W, SERVER.ears / 2, -HALF_H, HALF_H, -HALF_D - 0.02, -HALF_D + 0.06, GOLD, 0.01))
  })
}

/** One layer of the eight columns that show how full the memory is. */
export function tiles(g: Geometry, layer: number) {
  g.part('Memory', () => {
    for (const gpu of numbersTo(GPUS)) {
      const [x, top, z] = gpuAt(gpu)
      const y = top + 0.1 + (layer - 1) * TILE_HEIGHT
      g.box(x - 0.3, x + 0.3, y, y + TILE_HEIGHT * 0.86, z - 0.5, z + 0.5, TILE, 0.01)
    }
  })
}

