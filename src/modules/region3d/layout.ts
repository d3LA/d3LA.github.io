// Where everything lies on the map. 1 unit is 2 kilometers: x runs east, y points up and z runs south.
// The country is invented. Campuses, cities and huts are drawn much larger than they are.
import type { Vec3 } from '../rack3d/vector'
import { CAMPUS_GPUS } from '../campus3d/layout'

export const KM_PER_UNIT = 2
/** Half the size of the block that the map lies on. */
export const MAP = { halfX: 1120, halfZ: 690 }

export const CAMPUSES = 4
export const ALL_GPUS = CAMPUSES * CAMPUS_GPUS
export const ALL_CAMPUSES = Array.from({ length: CAMPUSES }, (_, i) => i + 1)
const CAMPUS_SPOTS = [
  { name: 'West', x: -735, z: 90 },
  { name: 'North', x: -110, z: -265 },
  { name: 'South', x: 150, z: 285 },
  { name: 'East', x: 655, z: -65 },
]
export const [WEST, NORTH, SOUTH, EAST] = ALL_CAMPUSES
export const campusPlace = (n: number) => CAMPUS_SPOTS[n - 1]
/** A campus of 2 kilometers is drawn about 150 kilometers wide. */
export const CAMPUS_SCALE = 0.075
/** The land around a campus is flat up to this far from its middle. */
export const CAMPUS_REACH = 118
/** Lengths count from the edge of the drawn campus, because the real one is only a point on this map. */
export const isOnCampus = (x: number, z: number) =>
  CAMPUS_SPOTS.some((spot) => Math.abs(x - spot.x) < 76 && z - spot.z > -98 && z - spot.z < 71)

/** The cities. Each one has an entry point to the network. */
const CITY_SPOTS = [
  { name: 'City on the east coast', x: 900, z: -175, size: 1.3 },
  { name: 'City in the southeast', x: 470, z: 250, size: 0.9 },
  { name: 'City on the south coast', x: 265, z: 478, size: 0.9 },
  { name: 'City by the lakes', x: 265, z: -262, size: 1.1 },
  { name: 'City on the plains', x: -170, z: 215, size: 0.8 },
  { name: 'City on the west coast', x: -925, z: -75, size: 1.2 },
  { name: 'City in the southwest', x: -520, z: 330, size: 0.8 },
  { name: 'City in the northeast', x: 610, z: -335, size: 0.8 },
]
export const CITIES = CITY_SPOTS.length
export const ALL_CITIES = CITY_SPOTS.map((_, i) => i + 1)
export const cityPlace = (n: number) => CITY_SPOTS[n - 1]
/** The entry point stands beside the houses. */
export const entryPlace = (n: number) => {
  const { x, z, size } = cityPlace(n)
  return { x: x + (x > 0 ? -1 : 1) * 46 * size, z: z + 20 * size }
}
/** Where the question starts. */
export const HOME_CITY = 1

/** One meter of a hut on the map. */
export const HUT_SCALE = 0.62
/** How far apart the huts with the amplifiers stand, in kilometers. */
export const HUT_KM = 80

// ---- Names ----

export type ThingKind = 'map' | 'campus' | 'route' | 'hut' | 'entry'
/** Something a visitor can look at. `n` counts from 1 for each kind. */
export type Thing = { kind: ThingKind; n: number }
export const keyOf = ({ kind, n }: Thing) => `${kind} ${n}`
export const campusName = (n: number) => `Campus ${campusPlace(n).name}`

export const above = ({ x, z }: { x: number; z: number }, y: number): Vec3 => [x, y, z]
