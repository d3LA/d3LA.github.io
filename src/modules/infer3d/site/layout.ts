// The data center at its true size: 1 unit is 10 centimeters, as in the racks. The top of the raised floor is
// at zero. Four halls stand side by side, power rooms lie behind them and the rooms for people in front.
// What a hall needs comes from NVIDIA’s and Vertiv’s designs. The floor plan is our own.
import type { Vec3 } from '../../rack3d/vector'

/** One meter outside is ten units. */
export const METER = 10
/** The ground outside and the bottom of the space under the raised floor. */
export const GROUND = -8
/** Turns a place on the land, given in meters, into a place in the drawing. */
export const onSite = ([x, y, z]: Vec3): Vec3 => [x * METER, y * METER + GROUND, z * METER]

// ---- The halls ----

export const HALLS = 4
export const HALL_STEP = 130
/** The inside of the first hall. */
export const HALL = { x: [-62, 62], z: [-200, 78] } as const
export const hallX = (hall: number) => (hall - 1) * HALL_STEP
/** Each hall holds four blocks with 32 places for servers. The first one holds our servers. */
export const BLOCKS = 4
export const BLOCK_STEP = 54
export const blockZ = (block: number) => (1 - block) * BLOCK_STEP

/** Air units along both side walls. The first six stand in the west. */
export const AIR_UNITS = 12
export const AIR_UNIT = { x: 55, half: [6, 18.3], height: 28 } as const
export const airUnitAt = (n: number): Vec3 => [n <= 6 ? -AIR_UNIT.x : AIR_UNIT.x, 0, 53 - ((n - 1) % 6) * 46]

// ---- Power ----

export const LINES = ['A', 'B', 'C'] as const
/** The three power rooms behind each hall. */
export const POWER = { z: [-334, -204], step: 41.4, half: 19.2 } as const
export const powerX = (line: number) => (line - 1) * POWER.step
/** The battery backup of one block in the room of one line. */
export const upsAt = (line: number, block: number): Vec3 => [powerX(line) + 13.5, 0, -305 + (block - 1) * 28]
export const switchgearAt = (line: number): Vec3 => [powerX(line) - 13.5, 0, -272]
export const TRANSFORMER_Z = -372
export const GENERATOR_Z = -455
/** Where the cable of the power company arrives. */
export const GRID = { x: 505, z: -420 } as const

// ---- The rooms for people and for the fibers ----

export const CORRIDOR = [82, 106] as const
export const FRONT = [110, 200] as const
export const FRONT_ROOMS = [
  { name: 'Fiber room west', x: [-62, 6] },
  { name: 'Staging room', x: [10, 140] },
  { name: 'Receiving', x: [144, 236] },
  { name: 'Entrance', x: [240, 306] },
  { name: 'Operations', x: [310, 392] },
  { name: 'Fiber room east', x: [396, 452] },
] as const
export const frontRoom = (name: (typeof FRONT_ROOMS)[number]['name']) => {
  const { x } = FRONT_ROOMS.find((room) => room.name === name) ?? FRONT_ROOMS[0]
  return { x, middle: (x[0] + x[1]) / 2 }
}

// ---- The building and its ground ----

/** The outer walls: west, east, north and south. */
export const BUILDING = { x: [-66, 456], z: [-338, 204], roof: 52 } as const
export const PLOT = { x: [-150, 560], z: [-560, 330] } as const
/** Walls inside are cut at this height, so the camera can look in. */
export const CUT = 30
/** Condensers on the roof: two for every air unit. */
export const CONDENSERS = 2 * AIR_UNITS
export const condenserAt = (hall: number, n: number): Vec3 => [hallX(hall) + (n <= AIR_UNITS ? -30 : 30), BUILDING.roof + 5, -188 + ((n - 1) % AIR_UNITS) * 22.5]

/** The racks behind the wall where the fiber comes in. */
export const GATE = { x: -28, z: 158, racks: 3 }
/** The size of the building in meters. */
export const SIZE = { long: (BUILDING.x[1] - BUILDING.x[0]) / METER, deep: (BUILDING.z[1] - BUILDING.z[0]) / METER }
