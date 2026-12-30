// Where everything stands. 1 unit is 10 centimeters: x runs along a row, y points up and z crosses the rows.
// The servers, their places in the racks and the number of racks are NVIDIA’s. The floor plan is our own.
// The building around the first block is in `site/layout`, and the way to it in `outside/layout`.
import type { Vec3 } from '../rack3d/vector'
import { HOME } from './outside/layout'
import { onSite } from './site/layout'

export const numbersTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1)

export const GPUS = 8
export const SERVERS_PER_RACK = 2
export const RACKS = 16
export const RACKS_PER_ROW = 8
export const SERVERS = RACKS * SERVERS_PER_RACK
export const ALL_SERVERS = numbersTo(SERVERS)
export const ALL_RACKS = numbersTo(RACKS)

// ---- The racks ----

/** One rack unit, 44.45 mm. */
const UNIT = 0.4445
/** The bottom of a unit. Units count from 1 at the bottom. */
export const unitY = (unit: number) => 1.2 + (unit - 1) * UNIT
export const RACK_UNITS = 48
export const RACK = { width: 6, height: unitY(RACK_UNITS + 1) + 0.6, depth: 12 }
/** The switch racks in NVIDIA’s picture have fewer units. */
export const NETWORK_UNITS = 42
export const NETWORK_HEIGHT = unitY(NETWORK_UNITS + 1) + 0.6
export const NETWORK_RACKS = 5
/** The first unit of the lower and of the upper server, and of the three power strips. */
export const SERVER_UNITS = [3, 15]
export const STRIP_UNITS = [27, 30, 33]

/** A DGX H200 without the ears that hold it in the rack. */
export const SERVER = { width: 4.48, ears: 4.82, height: 3.56, depth: 8.97 }
export const SERVER_Y = SERVER_UNITS.map((unit) => unitY(unit) + SERVER.height / 2)
/** The front of every device, seen from the middle of its rack. The back of a rack points to +z. */
export const FRONT = -5.1
export const SERVER_Z = FRONT + SERVER.depth / 2
export const SERVER_BACK = SERVER_Z + SERVER.depth / 2

// ---- The first block in the hall ----

/** Both rows turn their fronts to the aisle between them, so fresh air and warm air stay apart. */
const AISLE = 14
export const ROW_Z = (AISLE + RACK.depth) / 2
/** The racks with the switches stand in front, with their ports to the viewer. */
export const NETWORK = { x: -9, z: 47 }
export const networkX = (rack: number) => NETWORK.x + (rack - (NETWORK_RACKS + 1) / 2) * RACK.width
/** The table with the phone stands on a roof in the city, close to the edge. */
const [homeX, homeY, homeZ] = onSite([HOME.x, HOME.height, HOME.z - HOME.half])
export const TERRACE = homeY + 0.5
export const ROOF_EDGE = homeZ
export const TABLE: Vec3 = [homeX, TERRACE + 7.4, homeZ + 23]
export const PHONE: Vec3 = [TABLE[0], TABLE[1] + 0.95, TABLE[2]]

/** The back row holds racks 1 to 8 and points its backs away from the viewer. */
export const isTurned = (rack: number) => rack <= RACKS_PER_ROW
export const rackPlace = (rack: number) => ({
  x: (((rack - 1) % RACKS_PER_ROW) - (RACKS_PER_ROW - 1) / 2) * RACK.width,
  z: isTurned(rack) ? -ROW_Z : ROW_Z,
})
/** Turns a place in a rack into a place in the hall. */
export function inRoom(rack: number, [x, y, z]: Vec3): Vec3 {
  const place = rackPlace(rack)
  const side = isTurned(rack) ? -1 : 1
  return [place.x + side * x, y, place.z + side * z]
}
/** Servers count row by row, as they stand: the upper ones of the back row first. The map uses the same order. */
export const rackOf = (server: number) => ((server - 1) % RACKS_PER_ROW) + 1 + (server > RACKS ? RACKS_PER_ROW : 0)
/** The lower server of a rack is 0 and the upper one is 1. */
export const levelOf = (server: number) => ((server - 1) % RACKS < RACKS_PER_ROW ? 1 : 0)
/** The upper server of a rack. The lower one comes eight numbers later. */
export const upperIn = (rack: number) => (isTurned(rack) ? rack : rack + RACKS_PER_ROW)
/** Turns a place in a server into a place in the hall. `out` is how far it has slid out. */
export const inServer = (server: number, [x, y, z]: Vec3, out = 0) =>
  inRoom(rackOf(server), [x, SERVER_Y[levelOf(server)] + y, SERVER_Z + z + out])
/** The server that the journeys follow. Nothing stands in front of it. */
export const HERO = 23

// ---- Inside the server ----

/** A place this many millimeters in front of the back of the server. Trays come out at the back. */
export const deep = (mm: number) => SERVER.depth / 2 - mm / 100
/** Where each layer starts, seen from the middle of the server. Measured in NVIDIA’s picture of the back. */
export const FLOOR = { power: -1.78, board: -1.32, gpus: -0.4 }
/** The top middle of one GPU with its cooler: two rows of four in front of the switches. */
export const gpuAt = (gpu: number): Vec3 => [(((gpu - 1) % 4) - 1.5) * 0.862, 1.32, deep(gpu <= 4 ? 345 : 512)]
/** The top middle of one NVLink switch. They stand closest to the back. */
export const nvSwitchAt = (n: number): Vec3 => [(n - 2.5) * 0.862, 1.32, deep(213)]
/** The top of a GPU without its cooler. */
export const CHIP_Y = 0.32
/** The way of a question: the network port, the processor behind it and the plugs to the GPUs. */
export const PORT: Vec3 = [-1.61, -0.77, deep(6)]
export const PROCESSOR: Vec3 = [-1.08, -0.62, deep(300)]
export const PLUGS: Vec3 = [-0.9, -0.7, deep(722)]

/** What of a server can come out on its own. */
export const PIECES = ['gpus', 'board', 'power', 'front'] as const
export type Piece = (typeof PIECES)[number]
/** Everything at the back, one piece, or the GPU tray without its coolers. */
export type Opening = Piece | 'all' | 'chips'
/** How far a tray comes out when it opens alone. */
export const OUT = 7.6
/** How far each piece moves. The trays come out like steps, so none of them covers the next one. */
export const travelOf = (piece: Piece, opening?: Opening) => {
  if (opening === 'all') return { gpus: OUT, board: OUT + 7, power: OUT + 10.4, front: 0 }[piece]
  if (opening === 'chips') return piece === 'gpus' ? OUT : 0
  return opening === piece ? { gpus: OUT, board: OUT, power: 3.4, front: -2.6 }[piece] : 0
}

// ---- The memory columns ----

/** One tile of a column stands for this many gigabytes on one GPU. */
export const TILE_GB = 4.7
export const TILES = 30
export const TILE_HEIGHT = 0.1

// ---- Names ----

/** The places on the way from the person to the data center. */
export type Stop = 'trip' | 'phone' | 'tower' | 'carrier' | 'exchange' | 'edge' | 'fiber' | 'center'
export const STOPS: Stop[] = ['trip', 'phone', 'tower', 'carrier', 'exchange', 'edge', 'fiber', 'center']
/** The places in the building of the data center. */
export type Area = 'building' | 'gate' | 'hall' | 'air' | 'power' | 'yard' | 'dock' | 'people'
export const AREAS: Area[] = ['building', 'gate', 'hall', 'air', 'power', 'yard', 'dock', 'people']
export type ThingKind = Stop | Area | 'block' | 'network' | 'rack' | 'server' | 'tray' | 'gpu'
export const isStop = (kind: ThingKind): kind is Stop => STOPS.some((stop) => stop === kind)
export const isArea = (kind: ThingKind): kind is Area => AREAS.some((area) => area === kind)
/** Something a visitor can look at. `n` counts from 1 for each kind. For a tray it is the place in PIECES. */
export type Thing = { kind: ThingKind; n: number }
export const keyOf = ({ kind, n }: Thing) => `${kind} ${n}`
