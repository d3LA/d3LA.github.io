// The way the camera travels between two views. A close view pans slowly and a wide view pans fast, so
// the picture always moves at about the same speed for the eye. Every stop on the way is rounded off.
// The zooming path is the one from "Smooth and efficient zooming and panning" by Van Wijk and Nuij.
import type { Pose } from './camera'
import type { Vec3 } from './vector'

/** A view the camera passes, and how much of the light path is lit by then, from 0 to 1. */
export type Stop = { pose: Pose; light: number }

/** Higher values zoom out more before a long pan. */
const RHO = 1.25
const SHORTEST = 1.3
const LONGEST = 7.5
const SAMPLES = 180
/** How much of a turn counts as much as one unit of zooming. */
const TURNING = 1.5

/** target x, y, z, view height, yaw, pitch, lens, light angle, shadow x, y, z, shadow size, light */
type Sample = number[]

const viewHeight = ({ distance, lens }: Pose) => 2 * distance * Math.tan(lens / 2)
const between = (a: number, b: number, t: number) => a + (b - a) * t

const pack = ({ pose, light }: Stop): Sample => [
  ...pose.target,
  Math.log(viewHeight(pose)),
  pose.yaw,
  pose.pitch,
  pose.lens,
  pose.lightAngle,
  ...pose.shadowCenter,
  Math.log(pose.shadowRadius),
  light,
]

/** The best way to zoom and pan from one view height to another over a distance. */
function zoomPath(start: number, end: number, across: number) {
  if (across < 1e-4 * Math.min(start, end)) {
    const size = Math.abs(Math.log(end / start)) / RHO
    return { size, at: (t: number) => ({ moved: t, height: start * (end / start) ** t }) }
  }
  const bend = (height: number, sign: number) => {
    const b = (end ** 2 - start ** 2 + sign * RHO ** 4 * across ** 2) / (2 * height * RHO ** 2 * across)
    return Math.log(Math.sqrt(b * b + 1) - b)
  }
  const from = bend(start, 1)
  const size = (bend(end, -1) - from) / RHO
  return {
    size,
    at: (t: number) => {
      const now = RHO * size * t + from
      return {
        moved: ((start / RHO ** 2) * (Math.cosh(from) * Math.tanh(now) - Math.sinh(from))) / across,
        height: (start * Math.cosh(from)) / Math.cosh(now),
      }
    },
  }
}

/** Starts and lands softly and keeps an even speed on the way. */
function cruise(t: number) {
  const [rise, fall] = [0.24, 0.34]
  const top = 1 / (1 - (rise + fall) / 2)
  if (t < rise) return (top * t * t) / (2 * rise)
  if (t > 1 - fall) return 1 - (top * (1 - t) ** 2) / (2 * fall)
  return top * (t - rise / 2)
}

export class Flight {
  /** How long the camera moves. */
  readonly seconds: number
  private readonly samples: Sample[]
  private readonly end: Pose

  /** `speed` is how far the picture changes in one second. */
  constructor(stops: Stop[], speed: number) {
    this.end = stops[stops.length - 1].pose
    const legs = stops.slice(1).map((stop, i) => {
      const [from, to] = [pack(stops[i]), pack(stop)]
      const across = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])
      const path = zoomPath(Math.exp(from[3]), Math.exp(to[3]), across)
      const turn = Math.hypot(to[4] - from[4], to[5] - from[5])
      return { from, to, path, size: Math.max(path.size, turn * TURNING, 0.02) }
    })
    const total = legs.reduce((sum, { size }) => sum + size, 0)
    this.seconds = Math.min(LONGEST, Math.max(SHORTEST, total / speed))

    const raw: Sample[] = []
    let current = 0
    let done = 0
    for (let i = 0; i <= SAMPLES; i += 1) {
      const along = (i / SAMPLES) * total
      while (current < legs.length - 1 && along > done + legs[current].size) {
        done += legs[current].size
        current += 1
      }
      const leg = legs[current]
      const t = Math.min(1, (along - done) / leg.size)
      const { moved, height } = leg.path.at(t)
      raw.push(
        leg.from.map((value, k) => {
          if (k < 3) return between(value, leg.to[k], moved)
          return k === 3 ? Math.log(height) : between(value, leg.to[k], t)
        }),
      )
    }
    this.samples = stops.length > 2 ? smooth(smooth(raw)) : raw
  }

  /** The view and the light at `t`, from 0 to 1 of the time. */
  at(t: number): Stop {
    const place = cruise(Math.min(1, Math.max(0, t))) * SAMPLES
    const i = Math.min(SAMPLES - 1, Math.floor(place))
    const [a, b] = [this.samples[i], this.samples[i + 1]]
    const now = a.map((value, k) => between(value, b[k], place - i))
    if (t >= 1) return { pose: this.end, light: now[12] }
    const lens = now[6]
    return {
      light: now[12],
      pose: {
        target: now.slice(0, 3) as Vec3,
        distance: Math.exp(now[3]) / (2 * Math.tan(lens / 2)),
        yaw: now[4],
        pitch: now[5],
        lens,
        inside: false,
        lightAngle: now[7],
        shadowCenter: now.slice(8, 11) as Vec3,
        shadowRadius: Math.exp(now[11]),
      },
    }
  }
}

/** Rounds the corners of the path. Both ends stay where they are. */
function smooth(samples: Sample[]): Sample[] {
  const last = samples.length - 1
  return samples.map((sample, i) => {
    const reach = Math.min(Math.round(last * 0.075), i, last - i)
    return sample.map((_, k) => {
      let sum = 0
      for (let j = i - reach; j <= i + reach; j += 1) sum += samples[j][k]
      return sum / (2 * reach + 1)
    })
  })
}
