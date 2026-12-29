// The campus in numbers, worked out from the sourced ones.
import { SITE_MW, amps, whole } from '../center3d/numbers'
import { ACRES_OF_SOLAR, CAMPUS_RACKS, GPUS_PER_SITE, SITES } from './layout'

export { SITE_MW, amps, tenth, travelTime, whole } from '../center3d/numbers'

export const CAMPUS_MW = SITE_MW * SITES
export const GRID_KV = 500
/** Ten turbines, as large as the plant at the Stargate campus in Abilene. */
export const GAS_MW = 360
/** A national lab counted the land of solar plants: about 8 acres for each megawatt. */
export const ACRES_PER_MW = 8
export const SOLAR_MW = Math.round(ACRES_OF_SOLAR / ACRES_PER_MW)

// ---- Network ----

/** What one GPU can send inside its data center, in gigabits per second. */
export const INSIDE_GBPS = 800
/** Meta’s usual ratio between the fabric in a building and the network that joins the buildings. */
export const NARROWER = 4.5
export const BETWEEN_GBPS = Math.round(INSIDE_GBPS / NARROWER)
/** What all GPUs of one data center can send out together, in petabits per second. */
export const SITE_PBPS = (GPUS_PER_SITE * INSIDE_GBPS) / NARROWER / 1e6

// ---- Spares and faults, with the numbers that Meta gives for its own cluster ----

export const WORKING_PER_RACK = 64
export const SPARES_PER_RACK = 8
export const WORKING_GPUS = CAMPUS_RACKS * WORKING_PER_RACK
export const SPARE_GPUS = CAMPUS_RACKS * SPARES_PER_RACK
/** GPU hours between two interruptions of a job. */
export const HOURS_BETWEEN = 54_000
export const minutesBetween = (gpus: number, hours = HOURS_BETWEEN) => (hours / gpus) * 60
/** The part of the power that comes and goes when all GPUs work and wait together. */
export const SWING = [0.3, 0.4]

export const megawatts = (value: number) => `${whole(value)} MW`
export const gridAmps = (value: number) => whole(amps(value, GRID_KV))
