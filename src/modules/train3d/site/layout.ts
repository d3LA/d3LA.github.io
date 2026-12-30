// The data center of the run at its true size: 1 unit is 10 centimeters, as in the racks. The floor is at zero.
// Meta publishes the parts of such a building: four halls, the power boards, the cooling floor on top and the
// network rooms. It does not publish a floor plan, so the places and the sizes of the rooms are our own.
import type { Vec3 } from '../../rack3d/vector'

export const METER = 10
/** The ground outside lies a step below the floor. */
export const GROUND = -2

// ---- The halls ----

export const HALLS = 4
/** Half the inside of a hall. The first hall has its middle at zero. */
export const HALL = { halfX: 290, halfZ: 170 } as const
export const COLUMNS = 6
export const ROWS = 8
/** Rows of eight racks in one hall. Each row holds one copy of the model. */
export const ROWS_PER_HALL = COLUMNS * ROWS
export const COLUMN_STEP = 88
/** Two rows turn their backs to one hot aisle. This is the way from one hot aisle to the next. */
export const PAIR_STEP = 70
export const HOT_AISLE = 18
export const RACK_DEPTH = 10.68
export const columnX = (column: number) => (column - (COLUMNS - 1) / 2) * COLUMN_STEP
/** Rows count from the back. Every second one turns its front to the south, where the viewer stands. */
export const isTurned = (row: number) => row % 2 === 0
export const hotAisleZ = (pair: number) => (pair - (ROWS / 2 - 1) / 2) * PAIR_STEP
export const rowZ = (row: number) => hotAisleZ(Math.floor(row / 2)) + (isTurned(row) ? -1 : 1) * (HOT_AISLE + RACK_DEPTH) * 0.5
/** The aisles with cold air: between the pairs and along both walls. */
export const COLD_AISLES = Array.from({ length: ROWS / 2 + 1 }, (_, i) => (i - ROWS / 4) * PAIR_STEP)

// ---- The building ----

/** From the middle of a hall to the middle of the hall beside it. The network room lies between them. */
export const HALL_STEP = 690
/** The middle of the building. The north wing is the south wing, turned around this point. */
export const MIDDLE = { x: HALL_STEP / 2, z: -516 } as const
/** The south wing with its two halls and the power rooms behind them. */
export const WING = { x: [-296, 986], z: [-316, 176] } as const
export const NETWORK_ROOM = { x: [296, 394], z: [-170, 170] } as const
export const POWER_ROOMS = { z: [-310, -176] } as const
/** The middle part joins the wings and holds the spine of the network and the dock. */
export const BRIDGE = { x: [195, 495], z: [-716, -316] } as const
export const SPINE_ROOM = { z: [-600, -432] } as const
/** The rooms for people and deliveries stand in front of the network room, between two halls. */
export const OFFICES = { x: [205, 485], z: [176, 290] } as const
export const FRONT_ROOMS = {
  receiving: [205, 303],
  entrance: [303, 387],
  operations: [387, 485],
} as const
/** The ceiling of the halls, the floor of the cooling above it and the roof. */
export const CEILING = 56
export const LOFT = 60
export const ROOF = 128
export const LOW_ROOF = 60
/** Walls inside are cut at this height, so the camera can look in. */
export const CUT = 14

/** Turns a place in the south wing into the same place in the north wing. */
export const inNorth = ([x, y, z]: Vec3): Vec3 => [2 * MIDDLE.x - x, y, 2 * MIDDLE.z - z]
/** Halls 1 and 2 stand in the south wing, 3 and 4 in the north wing. */
export const isNorth = (hall: number) => hall > 2
export const hallAt = (hall: number) => ({ x: hall % 2 ? 0 : HALL_STEP, z: isNorth(hall) ? 2 * MIDDLE.z : 0 })
/** The same hall in the south wing that this one was turned from. */
export const twinOf = (hall: number) => (isNorth(hall) ? 5 - hall : hall)

// ---- Power ----

/** Main switchboards for each hall, and the smaller boards behind each of them. */
export const BOARDS = 4
export const SMALL_BOARDS = 4
export const ROWS_PER_BOARD = ROWS_PER_HALL / BOARDS
export const BOARD_STEP = 112
export const boardX = (board: number) => (board - (BOARDS + 1) / 2) * BOARD_STEP
export const TRANSFORMER_Z = -350
export const GENERATOR_Z = -430
/** The panel at the end of a row, seen from the middle of the row. */
export const PANEL_X = 32
/** The main board that feeds a row. Twelve rows are one and a half of the eight-row columns. */
export const boardOf = (row: number, column: number) => Math.floor((column * ROWS + row) / ROWS_PER_BOARD) + 1
export const PANEL_KW = 190
export const BOARD_KW = 2500
export const BUILDING_MW = 30

// ---- The cooling floor above the halls ----

/** What the air passes from north to south, above the power rooms. */
export const AIR = { slats: -316, filters: -284, mist: -262, fans: -236 } as const

// ---- The campus ----

/** Five buildings of the same kind. The first one is ours and the second one keeps the text and the saved states. */
export const BUILDINGS: { x: number; z: number }[] = [
  { x: 0, z: 0 },
  { x: 1900, z: 0 },
  { x: -1900, z: 0 },
  { x: -950, z: -2900 },
  { x: 1150, z: -2900 },
]
export const DATA_BUILDING = 2
export const SUBSTATION = { x: MIDDLE.x + 40, z: -2040 } as const
export const CAMPUS = { x: [-2500, 3200], z: [-4350, 760] } as const
/** Where the fiber from the rest of the world reaches the campus. */
export const FIBER_IN: Vec3 = [CAMPUS.x[1] + 500, GROUND + 6, 620]

/** The size of the building in meters, and its floors together in square meters. */
export const SIZE = {
  long: (WING.x[1] - WING.x[0]) / METER,
  deep: (OFFICES.z[1] - 2 * MIDDLE.z + WING.z[1]) / METER,
  area: Math.round((2 * 2 * (WING.x[1] - WING.x[0]) * (WING.z[1] - WING.z[0]) + (BRIDGE.x[1] - BRIDGE.x[0]) * (BRIDGE.z[1] - BRIDGE.z[0]) + (OFFICES.x[1] - OFFICES.x[0]) * (OFFICES.z[1] - OFFICES.z[0])) / 100),
}
