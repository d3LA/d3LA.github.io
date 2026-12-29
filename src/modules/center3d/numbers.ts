// The site in numbers, worked out from the sourced ones. Heat equals power: every watt that comes in
// from the grid leaves through the dry coolers.
import { GENERATORS, GPUS, HALLS, UNITS } from './layout'

/** Megawatts for the computers with their cooling, and for the network core with its cooling. */
export const COMPUTE_MW = 240
export const CORE_MW = 22.8
export const SITE_MW = COMPUTE_MW + CORE_MW
export const HALL_MW = COMPUTE_MW / HALLS
export const UNIT_MW = COMPUTE_MW / UNITS
export const GRID_KV = 230
export const YARD_KV = 34.5
export const HALL_KV = 0.48
/** The most one main switchgear can carry. */
export const SWITCHGEAR_AMPS = 2500
/** One generator, as large as the ones in the Schneider Electric design. */
export const GENERATOR_MW = 3
export const GENERATORS_NEEDED = Math.ceil(CORE_MW / GENERATOR_MW)
export const SPARE_GENERATORS = GENERATORS - GENERATORS_NEEDED

/** The current of a three-phase line. */
export const amps = (megawatts: number, kilovolts: number) => (megawatts * 1000) / (Math.sqrt(3) * kilovolts)

/** Light in glass needs about 4.9 nanoseconds for one meter. */
export const NS_PER_METER = 4.9
export const travelTime = (meters: number) => {
  const nanoseconds = meters * NS_PER_METER
  return nanoseconds < 1000 ? `${whole(nanoseconds)} ns` : `${(nanoseconds / 1000).toFixed(1)} µs`
}

/** Our assumption: water leaves a dry cooler 8 °C warmer than the air, and a coolant unit adds 4 °C. */
const WARMER = 12
/** The warmest coolant the racks accept in this design. */
export const COOLANT_LIMIT = 45
/** What the liquid is when it leaves the racks: about 10 degrees warmer. */
export const COOLANT_OUT = COOLANT_LIMIT + 10
export const coolantAt = (outdoor: number) => outdoor + WARMER
export const needsChillers = (outdoor: number, limit = COOLANT_LIMIT) => coolantAt(outdoor) > limit
export const warmestDay = (limit: number) => limit - WARMER

/** Gallons of water a cooling tower uses for each megawatt in a year. */
const TOWER_GALLONS = 2.6e6
export const waterSaved = Math.round((TOWER_GALLONS * SITE_MW) / 1e6)

/** 1,234 and not 1234. */
export const whole = (value: number) => Math.round(value).toLocaleString('en-US')
export const tenth = (value: number) => (Math.round(value * 10) / 10).toLocaleString('en-US')
export const allGpus = whole(GPUS)
