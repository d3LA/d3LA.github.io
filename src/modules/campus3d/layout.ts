// Where everything stands on the campus. 1 unit is 1 meter: x runs east, y points up and z runs south.
// The campus is our own arrangement: four of the data centers from the data center page around a
// corridor for the network, with the grid connection in the north.
import type { Vec3 } from '../rack3d/vector'
import { GPUS, SITE, UNITS, RACKS_PER_UNIT } from '../center3d/layout'

export const SITES = 4
export const GPUS_PER_SITE = GPUS
export const RACKS_PER_SITE = UNITS * RACKS_PER_UNIT
export const CAMPUS_GPUS = SITES * GPUS_PER_SITE
export const CAMPUS_RACKS = SITES * RACKS_PER_SITE

/** From the middle of the campus to the middle of a data center. */
export const COLUMN = 500
export const ROW = 455
/** Data centers 1 and 2 stand in the north, 3 and 4 in the south. Even numbers are in the east. */
export const sitePlace = (n: number) => ({
  x: n % 2 ? -COLUMN : COLUMN,
  z: n <= 2 ? -ROW : ROW,
  /** The side of the corridor: east is 1 and west is -1. */
  side: n % 2 ? -1 : 1,
})
/** The data center that the journeys start from. */
export const HERO = 4
export const ALL_SITES = Array.from({ length: SITES }, (_, i) => i + 1)
/** A point given from the middle of a data center, moved to where it stands. */
export const inSite = (n: number, [x, y, z]: Vec3): Vec3 => {
  const place = sitePlace(n)
  return [place.x + x, y, place.z + z]
}

export const CAMPUS = { halfX: 990, north: -1290, south: 925 }
/** The land between the data centers in the west and in the east. */
export const CORRIDOR = COLUMN - SITE.halfX
/** One acre is 4,047 square meters. */
export const ACRES = Math.round((2 * CAMPUS.halfX * (CAMPUS.south - CAMPUS.north)) / 4047)

/** The two network hubs stand far apart, so one event cannot take both. */
export const HUB = { halfX: 27, halfZ: 44, height: 11 }
export const hubZ = (n: number) => (n === 1 ? -420 : 420)

export const SUBSTATION = { halfX: 190, north: -1235, south: -935 }
export const LINE_BUS_Z = -1175
export const TRANSFORMERS = 4
export const transformerX = (n: number) => (n - 2.5) * 84
export const TRANSFORMER_Z = -1095
export const SITE_BUS_Z = -1010
/** The two lines from the grid. */
export const gridLineX = (n: number) => (n === 1 ? -95 : 95)

export const GAS = { x: 610, z: -1085, halfX: 180, halfZ: 105 }
export const TURBINES = 10
export const turbinePlace = (n: number) => ({
  x: GAS.x + (((n - 1) % 5) - 2) * 52,
  z: GAS.z + (n <= 5 ? -46 : 40),
})

export const SOLAR = { x: -600, z: -1085, halfX: 260, halfZ: 130 }
export const ACRES_OF_SOLAR = Math.round((4 * SOLAR.halfX * SOLAR.halfZ) / 4047)

// ---- Names ----

export type ThingKind = 'campus' | 'site' | 'hub' | 'duct' | 'substation' | 'gas' | 'solar' | 'gate'
/** Something a visitor can look at. `n` counts from 1 for each kind. */
export type Thing = { kind: ThingKind; n: number }
export const keyOf = ({ kind, n }: Thing) => `${kind} ${n}`

const SINGLE: Partial<Record<ThingKind, string>> = {
  campus: 'The campus',
  duct: 'Fiber corridor',
  substation: 'Campus substation',
  gas: 'Gas power plant',
  solar: 'Solar field',
  gate: 'Main gate',
}
export function thingName({ kind, n }: Thing) {
  if (kind === 'site') return `Data center ${n}`
  if (kind === 'hub') return `Network hub ${n === 1 ? 'north' : 'south'}`
  return SINGLE[kind] ?? kind
}
