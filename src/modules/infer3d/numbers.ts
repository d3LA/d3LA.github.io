// Answering questions in numbers, worked out from the ones that Meta, NVIDIA and MLCommons published.
import { tenth, whole } from '../center3d/numbers'
import { GPUS, SERVERS } from './layout'
import { BLOCKS, HALLS } from './site/layout'

export { tenth, whole }

/** The numbers in the model, in billions, and its layers. */
export const PARAMETERS = 405
export const LAYERS = 126

export type Chip = 'h100' | 'h200'
export type Bits = 8 | 16
/** Memory in gigabytes and its speed in terabytes per second. */
export const CHIPS: Record<Chip, { name: string; gb: number; speed: number }> = {
  h100: { name: 'H100', gb: 80, speed: 3.35 },
  h200: { name: 'H200', gb: 141, speed: 4.8 },
}
/** What the model takes, in gigabytes. */
export const modelGb = (bits: Bits) => (PARAMETERS * bits) / 8
export const serverGb = (chip: Chip) => GPUS * CHIPS[chip].gb
/** What is left for conversations. Below zero the model does not fit. */
export const freeGb = (chip: Chip, bits: Bits) => serverGb(chip) - modelGb(bits)

/** The notes for one token: two lists in every layer, 8 heads with 128 numbers each and 2 bytes for a number. */
export const TOKEN_BYTES = 2 * LAYERS * 8 * 128 * 2
export const notesGb = (tokens: number) => (tokens * TOKEN_BYTES) / 1e9
export const conversations = (chip: Chip, bits: Bits, tokens: number) =>
  Math.max(0, Math.floor(freeGb(chip, bits) / notesGb(tokens)))

/** The middle of the chat questions that Microsoft recorded: half are shorter and half are longer. */
export const CHAT = { question: 1020, answer: 129 }
/** The average question and answer in the MLPerf test for this model, and the longest wait it allows, in seconds. */
export const MLPERF = { question: 9400, answer: 680, first: 6, next: 0.175 }

/** Trillions of 8-bit operations per second on one GPU. Both chips have the same limit. */
const TERA_OPERATIONS = 1979
/** The shortest time to read a question, in seconds: 2 operations for every parameter and token. */
export const readSeconds = (tokens: number) => (2 * PARAMETERS * 1e9 * tokens) / (GPUS * TERA_OPERATIONS * 1e12)
/** The shortest time to write one token, in seconds: the GPUs fetch the whole model and the notes from memory. */
export const writeSeconds = (chip: Chip, tokens: number) =>
  (modelGb(8) + notesGb(tokens)) / (GPUS * CHIPS[chip].speed * 1000)

/** NVIDIA’s measurement on 8 H200 with this model, in tokens per second for the whole server. */
export const TOGETHER = { one: 56, many: 506 }
/** What NVIDIA measured on a DGX H200: tokens per second for one user and for as many as possible. */
export const MEASURED = [
  { question: 2048, answer: 128, one: 37.4, many: 399.9 },
  { question: 32768, answer: 2048, one: 33.1, many: 230.8 },
  { question: 120000, answer: 2048, one: 22.8, many: 49.6 },
]

/** Questions per second that one server and the whole block can answer, for NVIDIA’s shortest test. The block is rounded, as the page shows it. */
export const SERVER_RATE = MEASURED[0].many / MEASURED[0].answer
export const BLOCK_RATE = Math.round(SERVERS * SERVER_RATE)
export const RUSH_SECONDS = 60
/** Seconds that a new question waits in line, this long after the rush began. */
export const waitAfter = (seconds: number, rate: number) => Math.max(0, ((rate - BLOCK_RATE) * seconds) / BLOCK_RATE)

// ---- The way between the person and the data center, in milliseconds ----

export type Line = '4g' | 'fiber'
/** The time to the network of the provider. On 4G it is the hop to the tower and the way to the gateway. */
export const LINES: Record<Line, { name: string; ms: number }> = {
  '4g': { name: 'Phone on 4G', ms: 5 + 45 },
  fiber: { name: 'Fiber at home', ms: 15 },
}
export const AIR_MS = 5
/** Kilometers that light covers in glass in one millisecond. */
const GLASS = 200
export const glassMs = (km: number) => km / GLASS
export const WAYS = [
  { km: 400, name: 'Next city' },
  { km: 4148, name: 'New York to San Francisco' },
  { km: 5585, name: 'New York to London' },
]
/** One round trip for TCP and one for TLS 1.3 before the question can go out. */
export const HELLOS = 2
/** What passes until the first token shows, in milliseconds. */
export function budget({ line, km, hasDoor }: { line: Line; km: number; hasDoor: boolean }) {
  const near = LINES[line].ms
  const far = glassMs(km)
  const read = readSeconds(CHAT.question) * 1000
  const hello = HELLOS * 2 * (hasDoor ? near : near + far)
  return { hello, there: near + far, read, home: near + far, first: hello + 2 * (near + far) + read }
}
/** The rest of the answer at the speed that NVIDIA measured for one user, in milliseconds. */
export const restMs = () => ((CHAT.answer - 1) / TOGETHER.one) * 1000

/** Power of one server at most, in kilowatts. */
export const SERVER_KW = 10.2
/** 127 servers with their switches, managers and an example of storage at their peak: the sum of NVIDIA’s table, in kilowatts. */
export const HALL_KW = (1295400 + 21600 + 4400 + 3000 + 82560 + 27520 + 6560 + 1080) / 1000
/** The share of one block. */
export const BLOCK_KW = HALL_KW / BLOCKS
export const BUILDING_MW = (HALLS * HALL_KW) / 1000
/** One place in the last block goes to the network manager. */
export const HALL_SERVERS = BLOCKS * SERVERS - 1
/** What one battery backup carries, in kilovolt-amperes, and one air unit takes away, in kilowatts. */
export const UPS_KVA = 240
export const UNIT_KW = 187
/** Cubic meters of air per minute that the hall has to supply for every kilowatt. */
export const AIR_PER_KW = 4.445
/** What one server moves with its fans at 80 percent: 1,105 cubic feet per minute, in cubic meters. */
export const SERVER_AIR = 1105 * 0.0283168
/** What a block needs at full power and what one air unit moves, in cubic meters per hour, with the usual and with larger fans. */
export const BLOCK_AIR = BLOCK_KW * AIR_PER_KW * 60
export const UNIT_AIR = { usual: 30582, large: 40776 }
/** Rounded to hundreds, as the page shows it. */
export const air = (value: number) => `${whole(Math.round(value / 100) * 100)} cubic meters in an hour`

/** Milliseconds with one decimal place, or whole ones. */
export const milliseconds = (seconds: number) => `${tenth(seconds * 1000)} milliseconds`
/** Seconds that stay readable when they are short. */
export const seconds = (value: number) =>
  value >= 10 ? `${whole(value)} seconds` : value >= 1 ? `${tenth(value)} seconds` : `${value.toFixed(2)} seconds`
