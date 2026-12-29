// The training run in numbers, worked out from the ones that Meta published.
import { tenth, whole } from '../center3d/numbers'
import { ALL_GPUS, COPIES, GPUS_PER_COPY, STAGES } from './layout'

export { tenth, whole }

/** The numbers in the model, in billions. */
export const PARAMETERS = 405
/** The numbers that describe one token on its way through the model. */
export const WIDTH = 16384
/** Tokens in one piece of text. */
export const TEXT_TOKENS = 8192
/** Pieces of text that one copy reads in one step. */
export const TEXTS = 16
export const STEP_TOKENS = COPIES * TEXTS * TEXT_TOKENS
/** What one GPU really computed, in trillions of operations per second, and its share of the limit in percent. */
export const GPU_TFLOPS = 400
export const USED = 41

/** Bytes for one number in the format that Meta used. */
const BYTES = 2
/** What every GPU holds of the model, in gigabytes. */
export const PART_GB = (PARAMETERS * BYTES) / GPUS_PER_COPY
/** What one server hands to the next for one piece of text, in megabytes. */
export const HANDOVER_MB = (TEXT_TOKENS * WIDTH * BYTES) / 1e6

/** The usual rule: 6 operations for every parameter and token, forward and backward together. */
const OPERATIONS = 6
export const STEP_SECONDS =
  (OPERATIONS * PARAMETERS * 1e9 * STEP_TOKENS) / (ALL_GPUS * GPU_TFLOPS * 1e12)

// ---- The line of servers ----

/** How often a text runs through the line in one direction, because every server holds separate layers. */
export const ROUNDS = 8
/** The time that servers wait at the start and at the end of a step, compared with the time they work. */
export const waiting = (texts: number, rounds: number) => (STAGES - 1) / (texts * rounds)

/** The part of a step in which a server stands still, in percent. */
export const idleShare = (texts: number, rounds: number) => (100 * waiting(texts, rounds)) / (1 + waiting(texts, rounds))

// ---- What stopped the run ----

export const DAYS = 54
export const PLANNED_STOPS = 47
/** The unexpected stops by cause. Meta’s table prints 30.1 percent for the first one, but 148 of 419 are 35.3. */
export const STOPS: { cause: string; count: number; isHardware: boolean }[] = [
  { cause: 'Faulty GPU', count: 148, isHardware: true },
  { cause: 'GPU memory (HBM3)', count: 72, isHardware: true },
  { cause: 'Software', count: 54, isHardware: false },
  { cause: 'Network switch or cable', count: 35, isHardware: true },
  { cause: 'Unplanned maintenance', count: 32, isHardware: true },
  { cause: 'Other parts of the GPU', count: 48, isHardware: true },
  { cause: 'Other parts of the server', count: 21, isHardware: true },
  { cause: 'Unknown or outside', count: 9, isHardware: false },
]
export const ALL_STOPS = STOPS.reduce((sum, { count }) => sum + count, 0)
export const HOURS_BETWEEN = (DAYS * 24) / ALL_STOPS
export const STOPS_PER_DAY = ALL_STOPS / DAYS
/** Hours between two unexpected stops of a job with this many GPUs, if each GPU fails as often as in Meta’s run. */
export const hoursBetween = (gpus: number) => (HOURS_BETWEEN * ALL_GPUS) / gpus

/** Small numbers with one decimal place, larger ones without. */
export const count = (value: number) => (value < 10 ? tenth(value) : whole(value))

// ---- Saving ----

/** The most that a GPU saves, in gigabytes, and what the storage takes for a short time, in terabytes per second. */
export const SAVED_GB = 4
export const STORAGE_TBPS = 7
/** Everything that the job saves at once, in terabytes, and the seconds for it at that speed. */
export const SAVED_TB = (ALL_GPUS * SAVED_GB) / 1000
export const SAVE_SECONDS = SAVED_TB / STORAGE_TBPS
/** What saving costs and what a stop costs, both in percent of the time. A stop loses half the time between two saves. */
export const saveCost = (minutes: number) => ({
  saving: (100 * SAVE_SECONDS) / (minutes * 60),
  lost: (100 * (minutes / 2)) / (HOURS_BETWEEN * 60),
})
/** The time between two saves that costs least: the two costs are the same there. */
export const BEST_MINUTES = Math.sqrt((2 * SAVE_SECONDS * HOURS_BETWEEN * 60) / 60)
