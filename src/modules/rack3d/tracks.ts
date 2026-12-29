// The cables that light runs along. A track knows how far it is from the start of the whole route, so
// the light passes from one cable to the next without a break.
import { EVERY_CORNER, roundCorners } from './geometry'
import { length, mix, subtract, type Vec3 } from './vector'

/** One cable of a route. */
export type Cable = {
  path: Vec3[]
  /** How far the light has come when it reaches this cable. */
  before: number
  /** The part of the whole route this cable covers, from 0 to 1. */
  span: [number, number]
}

export type Track = Cable & {
  points: Vec3[]
  /** How far each point is from the start of this cable. */
  marks: number[]
  size: number
}

const sizeOf = (path: Vec3[]) =>
  path.reduce((sum, point, i) => (i ? sum + length(subtract(point, path[i - 1])) : 0), 0)

/** Cables that follow each other. Each entry holds the cables that light up at the same time. */
export function route(stages: Vec3[][][]): Cable[] {
  const sizes = stages.map((paths) => Math.max(...paths.map(sizeOf)))
  const total = sizes.reduce((sum, size) => sum + size, 0)
  let before = 0
  return stages.flatMap((paths, i) => {
    const start = before
    before += sizes[i]
    return paths.map((path) => ({ path, before: start, span: [start / total, before / total] as [number, number] }))
  })
}

/** Where stage `n` of a route ends, from 0 to 1. */
export const endOf = (cables: Cable[], n: number) =>
  [...new Set(cables.map(({ span }) => span[1]))].sort((a, b) => a - b)[n - 1]

export function trackOf(cable: Cable, bend: number): Track {
  const points = roundCorners(cable.path, bend, EVERY_CORNER)
  const marks = [0]
  for (let i = 1; i < points.length; i += 1) marks.push(marks[i - 1] + length(subtract(points[i], points[i - 1])))
  return { ...cable, points, marks, size: marks[marks.length - 1] }
}

/** The point this far along a track. */
export function pointAt({ points, marks }: Track, distance: number): Vec3 {
  let low = 0
  let high = marks.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (marks[middle] <= distance) low = middle
    else high = middle
  }
  const step = marks[high] - marks[low] || 1
  return mix(points[low], points[high], Math.min(1, Math.max(0, (distance - marks[low]) / step)))
}
