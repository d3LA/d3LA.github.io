// Where everything stands. 1 unit is 10 centimeters: x runs along a row, y points up and z crosses the rows.
// The size of every group is Meta’s. The server and the rack have the sizes from Meta’s public specifications.
// The building around them is in `site/layout`.
import type { Vec3 } from '../rack3d/vector'
import { HALLS, ROWS_PER_HALL, COLUMNS, columnX, hallAt, inNorth, isNorth, isTurned, rowZ, twinOf } from './site/layout'

// ---- How the model is split ----

/** GPUs that share the work of every layer. They sit in one server. */
export const TEAM = 8
/** Servers in a line. Each one holds a part of the layers. */
export const STAGES = 16
/** Copies of the model. Each one reads different text. */
export const COPIES = 128
export const LAYERS = 126
export const GPUS_PER_COPY = TEAM * STAGES
export const ALL_GPUS = GPUS_PER_COPY * COPIES
export const SERVERS_PER_RACK = 2
export const RACKS_PER_COPY = STAGES / SERVERS_PER_RACK
export const ALL_SERVERS = STAGES * COPIES
export const ALL_RACKS = RACKS_PER_COPY * COPIES
/** The first and the last server hold one layer less, because they have other work to do. */
export const layersIn = (stage: number) => (LAYERS + 2) / STAGES - (stage === 1 || stage === STAGES ? 1 : 0)

export const numbersTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1)
export const ALL_COPIES = numbersTo(COPIES)
export const ALL_STAGES = numbersTo(STAGES)

// ---- The room ----

/** Meta’s Open Rack V3: 600 mm wide, 2286 mm high and 1068 mm deep. */
export const RACK = { width: 6, height: 22.86, depth: 10.68 }
/** One OpenU, the height that everything in this rack is counted in. The rack has 44 of them. */
const OPEN_UNIT = 0.48
export const unitY = (units: number) => 0.9 + units * OPEN_UNIT
/** How wide the devices are. */
export const BAY = 5.37
/** What stands in the rack, counted from the bottom. Only the switch at the top has a published place. */
export const SHELVES = { lower: 4, battery: [12, 16], power: [14, 15], upper: 18, switch: 39 }
/** Units without a device, which panels close. */
export const EMPTY = [[0, 4], [26, 30], [30, 34], [34, 39], [43, 44]]
export const SWITCH_Y = unitY(SHELVES.switch)
export const SWITCH_HEIGHT = 1.78

/** A Grand Teton server is 8 OpenU high. The depth is measured in Meta’s side view. */
export const SERVER = { width: BAY, height: 8 * OPEN_UNIT, depth: 8.5 }
/** The middle of the lower and of the upper server in a rack. */
export const SERVER_Y = [SHELVES.lower, SHELVES.upper].map((units) => unitY(units + 4))
/** The front of every device in the rack. */
export const FRONT = 4.9
export const SERVER_Z = FRONT - SERVER.depth / 2
/** One row for every copy, and the rows in the building that do other work. */
export const ALL_ROWS = HALLS * ROWS_PER_HALL
export const SPARE_ROWS = numbersTo(ALL_ROWS).slice(COPIES)
export const RACKS_IN_BUILDING = ALL_ROWS * RACKS_PER_COPY

/** The hall, the row and the column of a row of racks. Rows count from the back left of hall 1, hall after hall. */
export function seatOf(n: number) {
  const place = n - 1
  const inHall = place % ROWS_PER_HALL
  return { hall: Math.floor(place / ROWS_PER_HALL) + 1, row: Math.floor(inHall / COLUMNS), column: inHall % COLUMNS }
}
/** The middle of the row of racks that holds one copy. `turned` means that its front looks to the north. */
export function copyPlace(n: number): { x: number; z: number; turned: boolean } {
  const { hall, row, column } = seatOf(n)
  const { x } = hallAt(twinOf(hall))
  const at: Vec3 = [x + columnX(column), 0, rowZ(row)]
  const [px, , pz] = isNorth(hall) ? inNorth(at) : at
  return { x: px, z: pz, turned: isNorth(hall) !== isTurned(row) }
}
/** The copy that the journeys follow. It stands in the front row, so nothing hides it. */
export const HERO = ROWS_PER_HALL - COLUMNS / 2

export const rackX = (rack: number) => (rack - (RACKS_PER_COPY + 1) / 2) * RACK.width
/** Two stages that follow each other share a rack. */
export const rackOf = (stage: number) => Math.ceil(stage / SERVERS_PER_RACK)
/** The middle of the server, seen from the middle of its copy. */
export const serverAt = (stage: number): Vec3 => [rackX(rackOf(stage)), SERVER_Y[(stage - 1) % SERVERS_PER_RACK], SERVER_Z]
export function serverPlace(copy: number, stage: number): Vec3 {
  const { x, z } = copyPlace(copy)
  const [sx, sy, sz] = serverAt(stage)
  return [x + sx, sy, z + sz]
}
/** A place this far behind the front of a server, in millimeters. */
export const behind = (mm: number) => SERVER.depth / 2 - mm / 100
/** The top middle of one GPU, seen from the middle of its server: two rows of four behind the switches. */
export const gpuAt = (gpu: number): Vec3 => [(((gpu - 1) % 4) - 1.5) * 0.84, -0.4, behind(gpu <= 4 ? 372 : 215)]
/** The top middle of one NVLink switch. All four stand at the front. */
export const nvSwitchAt = (n: number): Vec3 => [(n - 2.5) * 0.86, -0.42, behind(89)]
/** The top of a GPU without its cooler. */
export const CHIP_Y = -1.5

/** The server that opens in the journeys. It stands in the middle, in an upper place. */
export const OPEN_STAGE = 8
/** What of a server can come out on its own. */
export const PIECES = ['processors', 'switches', 'gpus', 'fans'] as const
export type Piece = (typeof PIECES)[number]
/** Everything at once, one piece, or the GPU tray without its coolers. */
export type Opening = Piece | 'all' | 'chips'
/** How far a tray comes out when it opens alone. */
export const OUT = 6
/** How far each piece moves. The trays come out like steps, so none of them covers the next one. */
export const travelOf = (piece: Piece, opening?: Opening) => {
  if (opening === 'all') return { processors: OUT, switches: OUT + 4.4, gpus: OUT + 8.8, fans: 0 }[piece]
  if (opening === 'chips') return piece === 'gpus' ? OUT : 0
  return opening === piece ? (piece === 'fans' ? -2.4 : OUT) : 0
}

// ---- Names ----

/** The places around the racks. */
export type Area = 'campus' | 'building' | 'hall' | 'storage' | 'network' | 'power' | 'air' | 'people'
export const AREAS: Area[] = ['campus', 'building', 'hall', 'storage', 'network', 'power', 'air', 'people']
export const isArea = (kind: ThingKind): kind is Area => AREAS.some((area) => area === kind)
export type ThingKind = Area | 'job' | 'copy' | 'rack' | 'server' | 'tray' | 'gpu'
/** Something a visitor can look at. `n` counts from 1 for each kind. For a tray it is the place in PIECES. */
export type Thing = { kind: ThingKind; n: number }
export const keyOf = ({ kind, n }: Thing) => `${kind} ${n}`
