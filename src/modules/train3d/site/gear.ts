// What brings power and data to the racks: boards, generators, panels, cables, trays and switches.
import type { Geometry } from '../../rack3d/geometry'
import { SIDES, both, type Art } from '../../rack3d/parts/helpers'
import { HALL as LOOK } from '../../hall3d/shapes/materials'
import { GEAR } from '../../center3d/shapes/materials'
import { flat, wallX, wallZ } from '../../center3d/shapes/tools'
import type { Vec3 } from '../../rack3d/vector'
import { BOARDS, COLUMNS, GENERATOR_Z, GROUND, HOT_AISLE, MIDDLE, PANEL_X, RACK_DEPTH, ROWS, ROWS_PER_BOARD, SMALL_BOARDS, SPINE_ROOM, TRANSFORMER_Z, boardOf, boardX, columnX, hotAisleZ, isTurned, rowZ } from './layout'

const TOP = 22.86
/** The trays over the rows, the cables of the panels and the main tray to the middle of the building. */
export const TRAY_Y = TOP + 8
export const FEED_Y = TOP + 17
export const MAIN_Y = TOP + 13
export const PANEL_TOP = 20
export const BOARD_Z = -286
export const SMALL_Z = -206
/** One of the four smaller boards behind a main board, seen from the middle of the hall. */
export const smallX = (board: number, n: number) => boardX(board) + (n - (SMALL_BOARDS + 1) / 2) * 26

const ALL_ROWS = Array.from({ length: ROWS }, (_, row) => row)
const ALL_COLUMNS = Array.from({ length: COLUMNS }, (_, column) => column)
/** The place of a row among the rows of its main board, from 0. */
const orderOf = (row: number, column: number) => (column * ROWS + row) % ROWS_PER_BOARD
/** Which smaller board feeds a row. Each one takes three rows. */
const smallOf = (row: number, column: number) => Math.floor(orderOf(row, column) / (ROWS_PER_BOARD / SMALL_BOARDS)) + 1
/** The cable from a smaller board to the panel of a row, seen from the middle of the hall. */
export function feedOf(row: number, column: number): Vec3[] {
  const board = boardOf(row, column)
  const x = smallX(board, smallOf(row, column)) + ((orderOf(row, column) % 3) - 1) * 4
  const lane = columnX(column) + PANEL_X + (row - ROWS / 2 + 0.5) * 0.9
  const cross = -192 + (column * ROWS + row) * 0.32
  return [[x, 22, SMALL_Z], [x, FEED_Y, SMALL_Z], [x, FEED_Y, cross], [lane, FEED_Y, cross], [lane, FEED_Y, rowZ(row)], [lane, PANEL_TOP, rowZ(row)]]
}

/** The panels at the end of the rows with their cables. */
export function panels(g: Geometry, art: Art) {
  g.part('Power panels', () => {
    for (const column of ALL_COLUMNS) for (const row of ALL_ROWS) {
      const [x, z, s] = [columnX(column) + PANEL_X, rowZ(row), isTurned(row) ? -1 : 1]
      g.box(x - 4, x + 4, 0.3, PANEL_TOP, z - 4, z + 4, GEAR.gray, 0.1)
      wallZ(g, z + s * 4.03, s, x - 3.8, x + 3.8, 0.6, PANEL_TOP - 0.4, GEAR.gray, art.panel)
      // From the panel over the eight racks of its row.
      g.box(x - 56.5, x, TOP + 3, TOP + 4, z - 0.5, z + 0.5, LOOK.busway, 0)
      g.box(x - 0.6, x + 0.6, PANEL_TOP, TOP + 4, z - 0.5, z + 0.5, LOOK.busway, 0)
      for (let rack = 0; rack < 8; rack += 1) g.box(x - 53.6 + rack * 6, x - 52.4 + rack * 6, TOP, TOP + 3, z - 0.6, z + 0.6, LOOK.tapOff, 0)
    }
  })
  g.part('Power cables', () => {
    for (const column of ALL_COLUMNS) for (const row of ALL_ROWS) g.tube(feedOf(row, column), 0.36, GEAR.dark, 1, 5, undefined, 2)
  })
}

/** The trays with the fibers over the rows. They lead to the network room at the east side of the hall. */
export function trays(g: Geometry) {
  g.part('Cable trays', () => {
    const [from, to] = [columnX(0) - 24, MIDDLE.x]
    for (const row of ALL_ROWS) {
      const z = rowZ(row)
      both((s) => g.box(from, to, TRAY_Y - 0.6, TRAY_Y - 0.2, z + s * 1.4 - 0.05, z + s * 1.4 + 0.05, GEAR.tray, 0))
      flat(g, from, to, z - 1.35, z + 1.35, TRAY_Y - 0.55, GEAR.tray)
      for (const [shift, look] of [[-0.6, LOOK.aqua], [0, LOOK.fiber], [0.6, LOOK.aqua]] as const) g.box(from, to, TRAY_Y - 0.5, TRAY_Y - 0.25, z + shift - 0.2, z + shift + 0.2, look, 0)
    }
  })
}
/** The main tray, from the front rows to the core in the middle of the building. */
export function mainTray(g: Geometry) {
  g.part('Main cable tray', () => {
    const [from, to, x] = [SPINE_ROOM.z[1] - 40, rowZ(ROWS - 1) + 4, MIDDLE.x]
    both((s) => g.box(x + s * 4 - 0.1, x + s * 4 + 0.1, MAIN_Y - 1, MAIN_Y - 0.2, from, to, GEAR.tray, 0))
    flat(g, x - 4, x + 4, from, to, MAIN_Y - 0.9, GEAR.tray)
    for (const [shift, look] of [[-2.4, LOOK.aqua], [-0.8, LOOK.fiber], [0.8, LOOK.aqua], [2.4, LOOK.fiber]] as const) g.box(x + shift - 0.6, x + shift + 0.6, MAIN_Y - 0.8, MAIN_Y - 0.4, from, to, look, 0)
  })
}

/** A rack that shows one picture on its front. `s` is the side it looks to. */
export function plainRack(g: Geometry, x: number, z: number, s: number, front: Art[string], high = TOP) {
  g.box(x - 2.98, x + 2.98, 0.2, high, z - RACK_DEPTH / 2, z + RACK_DEPTH / 2, LOOK.cabinet, 0)
  wallZ(g, z + s * (RACK_DEPTH / 2 + 0.04), s, x - 2.9, x + 2.9, 0.4, high - 0.2, GEAR.dark, front)
}
/** The switches that join the rows of both halls beside this room. Every pod has its own rows. */
export function networkRoom(g: Geometry, art: Art) {
  for (const s of SIDES) {
    g.part('Switches of the hall beside them', () => {
      for (const z of [-126, -90, -20, 20, 90, 126]) for (let i = 0; i < 4; i += 1) plainRack(g, MIDDLE.x + s * (14 + i * 6.4), z, 1, art.switchRack)
    })
  }
}
/** The switches in the middle of the building, which join the pods with each other and with the world outside. */
export function core(g: Geometry, art: Art) {
  g.part('Switches between the pods', () => {
    for (const z of [-570, -516, -462]) for (let i = 0; i < 12; i += 1) {
      const x = MIDDLE.x + (i - 5.5) * 6.4 + (i < 6 ? -10 : 10)
      plainRack(g, x, z, 1, art.switchRack)
    }
  })
  g.part('Switches to the outside', () => {
    for (const s of SIDES) for (const z of [-543, -489]) for (let i = 0; i < 3; i += 1) plainRack(g, MIDDLE.x + s * (92 + i * 6.4), z, 1, art.serverRack)
  })
}

/** The boards behind one hall, from its middle. */
export function powerRoom(g: Geometry, art: Art) {
  for (let board = 1; board <= BOARDS; board += 1) {
    const x = boardX(board)
    g.part(`Main switchboard ${board}`, () => {
      g.box(x - 44, x + 44, 0, 22, BOARD_Z - 6, BOARD_Z + 6, GEAR.gray, 0.1)
      for (const s of SIDES) for (let i = 0; i < 6; i += 1) wallZ(g, BOARD_Z + s * 6.05, s, x - 43.6 + i * 14.6, x - 29.4 + i * 14.6, 0.6, 21.4, GEAR.gray, art.board)
      // The bar that brings the power to the smaller boards.
      g.box(x - 1.4, x + 1.4, 26, 28, BOARD_Z, SMALL_Z - 14, LOOK.busway, 0)
      g.box(x - 1.4, x + 1.4, 22, 26, BOARD_Z - 1.4, BOARD_Z + 1.4, LOOK.busway, 0)
      g.box(x - 40, x + 40, 26, 28, SMALL_Z - 16, SMALL_Z - 13, LOOK.busway, 0)
    })
    g.part(`Smaller boards ${board}`, () => {
      for (let n = 1; n <= SMALL_BOARDS; n += 1) {
        const at = smallX(board, n)
        g.box(at - 11, at + 11, 0, 21, SMALL_Z - 5, SMALL_Z + 5, GEAR.gray, 0.1)
        for (const s of SIDES) for (const side of SIDES) wallZ(g, SMALL_Z + s * 5.05, s, at + side * 5.4 - 5.3, at + side * 5.4 + 5.3, 0.6, 20.4, GEAR.gray, art.board)
        g.box(at - 0.8, at + 0.8, 21, 27, SMALL_Z - 15, SMALL_Z - 13.4, LOOK.busway, 0)
        g.box(at - 0.8, at + 0.8, 21, 22.6, SMALL_Z - 14, SMALL_Z, LOOK.busway, 0)
      }
    })
  }
}
/** Outside behind the hall: a transformer and a generator for each main board. */
export function powerYard(g: Geometry, art: Art) {
  for (let board = 1; board <= BOARDS; board += 1) {
    const x = boardX(board)
    g.part(`Transformer ${board}`, () => {
      const [tx, z] = [x - 26, TRANSFORMER_Z]
      g.box(tx - 14, tx + 14, GROUND, GROUND + 2, z - 13, z + 13, GEAR.gray, 0.2)
      g.box(tx - 8, tx + 8, GROUND + 2, GROUND + 24, z - 8, z + 8, GEAR.tank, 0.5)
      both((s) => g.box(Math.min(tx + s * 8, tx + s * 12), Math.max(tx + s * 8, tx + s * 12), GROUND + 4, GROUND + 21, z - 7, z + 7, GEAR.tank, 0.1, { faces: '+z-z+x-x', area: art.fins }))
      for (const s of [-1, 0, 1]) g.cylinder([tx + s * 4, GROUND + 24, z], 0.8, 4, 1, GEAR.porcelain, 9)
    })
    g.part(`Generator ${board}`, () => {
      const z = GENERATOR_Z
      g.box(x - 14, x + 14, GROUND, GROUND + 7, z - 48, z + 48, GEAR.dark, 0.3)
      g.box(x - 14, x + 14, GROUND + 7, GROUND + 38, z - 47, z + 47, GEAR.white, 0.4, { faces: '+x-x', area: art.generator })
      for (const s of SIDES) wallZ(g, z + s * 47.2, s, x - 12, x + 12, GROUND + 10, GROUND + 35, GEAR.dark, art.fins)
      g.cylinder([x, GROUND + 38, z - 22], 3.4, 14, 1, GEAR.steel, 14)
      g.box(x - 9, x + 9, GROUND + 38, GROUND + 43, z + 10, z + 40, GEAR.gray, 0.4)
    })
  }
}

/** The doors and the glass that close the hot aisles, from the racks up to the ceiling. */
const DOOR = 24.6
export function aisleFrames(g: Geometry) {
  g.part('Closed hot aisles', () => {
    for (const column of ALL_COLUMNS) for (let pair = 0; pair < ROWS / 2; pair += 1) {
      const [x, z, half] = [columnX(column), hotAisleZ(pair), HOT_AISLE / 2]
      both((s) => {
        g.box(x + s * DOOR - 0.3, x + s * DOOR + 0.3, 0, TOP, z - half, z - half + 0.8, GEAR.steel, 0)
        g.box(x + s * DOOR - 0.3, x + s * DOOR + 0.3, 0, TOP, z + half - 0.8, z + half, GEAR.steel, 0)
        g.box(x + s * DOOR - 0.3, x + s * DOOR + 0.3, TOP - 1, TOP, z - half, z + half, GEAR.steel, 0)
        g.box(x - DOOR, x + DOOR, TOP, TOP + 0.6, z + s * half - 0.3, z + s * half + 0.3, GEAR.steel, 0)
      })
    }
  })
}
export function aisleGlass(g: Geometry, ceiling: number) {
  g.part('Closed hot aisles', () => {
    for (const column of ALL_COLUMNS) for (let pair = 0; pair < ROWS / 2; pair += 1) {
      const [x, z, half] = [columnX(column), hotAisleZ(pair), HOT_AISLE / 2]
      both((s) => {
        wallZ(g, z + s * half, s, x - DOOR, x + DOOR, TOP + 0.6, ceiling, LOOK.glass)
        wallX(g, x + s * DOOR, s, z - half, z + half, 0.2, ceiling, LOOK.glass)
      })
    }
  })
}
