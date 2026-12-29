import { add, cross, dot, length, mix, normalize, scale, subtract, type Vec3 } from './vector'

/** How wide the lens sees, in radians. */
export const LENS = 0.42

/** A box to look at and the angle to look from. Yaw turns around the rack and pitch looks down on it. */
export type Shot = {
  low: Vec3
  high: Vec3
  yaw: number
  pitch: number
  /** The labels go above and below, so a wide model can fill the width. */
  labelsAbove?: boolean
}

/** Where the camera and the light stand. */
export type Pose = {
  target: Vec3
  yaw: number
  pitch: number
  distance: number
  lightAngle: number
  shadowCenter: Vec3
  shadowRadius: number
}

/** From the target toward the eye. */
export const directionOf = (yaw: number, pitch: number): Vec3 => [
  Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  Math.cos(yaw) * Math.cos(pitch),
]

/** Finds the closest position that shows the whole box and leaves room for labels and buttons. */
export function poseFor(shot: Shot, width: number, height: number): Pose {
  const wide = width >= 720
  const side = wide && !shot.labelsAbove ? Math.min(196, width * 0.2) : 16
  const top = wide ? (shot.labelsAbove ? 90 : 66) : 58
  const bottom = wide ? (shot.labelsAbove ? 128 : 70) : 58
  const usableWidth = 1 - (2 * side) / width
  const usableHeight = 1 - (top + bottom) / height

  const { low, high } = shot
  const corners: Vec3[] = []
  for (let i = 0; i < 8; i += 1) {
    corners.push([i & 1 ? high[0] : low[0], i & 2 ? high[1] : low[1], i & 4 ? high[2] : low[2]])
  }
  const center = mix(low, high, 0.5)
  const direction = directionOf(shot.yaw, shot.pitch)
  const right = normalize(cross([0, 1, 0], direction))
  const up = cross(direction, right)
  const slope = Math.tan(LENS / 2)
  const aspect = width / height

  let target = center
  let distance = 10
  /** The screen area the box covers from this far, or null when the camera is inside the box. */
  const area = (from: number) => {
    const xs: number[] = []
    const ys: number[] = []
    for (const corner of corners) {
      const offset = subtract(corner, target)
      const depth = from - dot(offset, direction)
      if (depth <= 0.05) return null
      xs.push(dot(offset, right) / (depth * slope * aspect))
      ys.push(dot(offset, up) / (depth * slope))
    }
    return { left: Math.min(...xs), right: Math.max(...xs), down: Math.min(...ys), up: Math.max(...ys) }
  }

  // Each round finds the distance, then moves the target to center the box in the free space.
  for (let round = 0; round < 6; round += 1) {
    let near = 0.1
    let far = 400
    for (let i = 0; i < 40; i += 1) {
      const middle = (near + far) / 2
      const covers = area(middle)
      const fits =
        covers &&
        covers.right - covers.left < 2 * usableWidth &&
        covers.up - covers.down < 2 * usableHeight
      if (fits) far = middle
      else near = middle
    }
    distance = far
    const covers = area(distance)
    if (!covers) break
    const x = (covers.left + covers.right) / 2
    const y = (covers.down + covers.up) / 2 - (bottom - top) / height
    target = add(target, scale(right, x * distance * slope * aspect))
    target = add(target, scale(up, y * distance * slope))
  }

  return {
    target,
    yaw: shot.yaw,
    pitch: shot.pitch,
    distance,
    lightAngle: shot.yaw - 0.5,
    shadowCenter: center,
    shadowRadius: Math.max(1.3, (length(subtract(high, low)) / 2) * 1.12),
  }
}

/** The same angle, written so that the camera takes the short way around from `from`. */
export function shortWay(from: number, to: number) {
  const turns = Math.round((from - to) / (2 * Math.PI))
  return to + turns * 2 * Math.PI
}

export function mixPoses(a: Pose, b: Pose, t: number): Pose {
  const between = (from: number, to: number) => from + (to - from) * t
  return {
    target: mix(a.target, b.target, t),
    yaw: between(a.yaw, b.yaw),
    pitch: between(a.pitch, b.pitch),
    // Even steps in scale look steadier than even steps in distance.
    distance: Math.exp(between(Math.log(a.distance), Math.log(b.distance))),
    lightAngle: between(a.lightAngle, b.lightAngle),
    shadowCenter: mix(a.shadowCenter, b.shadowCenter, t),
    shadowRadius: between(a.shadowRadius, b.shadowRadius),
  }
}
