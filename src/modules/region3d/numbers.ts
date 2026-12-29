// The regions in numbers, worked out from the sourced ones.
import { NS_PER_METER, tenth, whole } from '../center3d/numbers'
import { BETWEEN_GBPS, INSIDE_GBPS } from '../campus3d/numbers'
import { CAMPUS_GPUS } from '../campus3d/layout'

export { tenth, whole } from '../center3d/numbers'
export { BETWEEN_GBPS, INSIDE_GBPS }

/** Milliseconds that light in glass needs for one way. */
export const msFor = (km: number) => (km * NS_PER_METER) / 1000
export const ms = (value: number) => (value < 0.1 ? 'under 0.1 ms' : `${value < 10 ? tenth(value) : whole(value)} ms`)
export const oneWay = (km: number) => ms(msFor(km))
export const roundTrip = (km: number) => ms(2 * msFor(km))
/** Lengths come from a drawing, so the last digit would say too much. */
export const roundKm = (km: number) => 10 * Math.round(km / 10)
export const kilometers = (km: number) => `${whole(roundKm(km))} km`

// ---- Fiber, with Nokia’s numbers ----

/** The most that one fiber carries on 32 colors of light, in terabits per second. */
export const FIBER_TBPS = 38.4
/** Fiber pairs that one rack of amplifiers serves. */
export const PAIRS_PER_RACK = 160
/** One such rack in every hut: what a route carries in one direction, in petabits per second. */
export const ROUTE_PBPS = (FIBER_TBPS * PAIRS_PER_RACK) / 1000
/** The share of one GPU when a whole campus uses the route at once, in gigabits per second. */
export const FAR_GBPS = (ROUTE_PBPS * 1e6) / CAMPUS_GPUS
/** The part of the light that is left after this many kilometers of glass, at 0.2 decibels for each. */
export const lightLeft = (km: number) => 10 ** ((-0.2 * km) / 10)

/** What is on its way on one link of 800 gigabits before a warning from the far end comes back, in megabytes. */
export const megabytesOnTheWay = (km: number) => (800e9 / 8 / 1e6) * ((2 * msFor(km)) / 1000)

// ---- Training across sites, with Google’s numbers ----

/** Steps that a group of chips makes before the others hear from it. */
export const STEPS_ALONE = 65
/** What crosses the link between two sites in 65 steps, in gigabytes. */
export const SENT_EVERY_STEP = 4258.8
export const SENT_RARELY = 67
export type Method = 'every' | 'rare' | 'stream'
export type LinkSpeed = 'open' | '30' | '10'
/** Seconds for one step, measured with a model of 32 billion parameters on two groups of TPUs. */
export const STEP_SECONDS: Record<LinkSpeed, Record<Method, number>> = {
  open: { every: 5.58, rare: 5.7, stream: 5.76 },
  30: { every: 19.41, rare: 6.39, stream: 5.76 },
  10: { every: 55.11, rare: 7.55, stream: 5.76 },
}

// ---- A finished model ----

/** An open model with one trillion parameters in a format with about one byte for each. */
export const MODEL_GB = 1000
export const COPY_GBPS = 400
export const COPY_SECONDS = (MODEL_GB * 8) / COPY_GBPS


// ---- A busy evening. These are our example numbers ----

/** How busy the other campuses are with their own questions, and where they stop taking more, in percent. */
export const OWN_LOAD = { South: 55, North: 45, West: 35 }
export const FULL = 90
export function share(crowd: number) {
  let rest = Math.max(0, crowd - 100)
  const moved = Object.fromEntries(
    Object.entries(OWN_LOAD).map(([name, own]) => {
      const part = Math.min(rest, FULL - own)
      rest -= part
      return [name, part]
    }),
  ) as Record<keyof typeof OWN_LOAD, number>
  return { east: Math.min(100, crowd), moved }
}
