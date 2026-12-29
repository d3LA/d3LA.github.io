// What the drawings of the data center and of the campus share: moving light and colored parts.
import type { Tone } from '../rack3d/plan'
import type { Cable } from '../rack3d/tracks'

export const CHANNELS = ['data', 'power', 'cold', 'hot', 'broken'] as const
export type Channel = (typeof CHANNELS)[number]
export type Flow = {
  /** Cables that follow each other. Light runs from one into the next. */
  cables: Cable[]
  radius: number
  /** Pulses for every meter. */
  repeat: number
  bend: number
  /** How much wider the light gets for every meter of distance, so it stays visible from far away. */
  swell: number
}
export type Paint = { key: string; parts?: RegExp; tone: Tone; amount: number }
