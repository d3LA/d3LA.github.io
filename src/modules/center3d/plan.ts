// Turns the page state into a drawing plan for the site: where the camera goes, what stands out, which
// labels show and where light moves. It only calculates. The scene does the drawing.
import type { Tone } from '../rack3d/plan'
import type { Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import type { BasePlan } from '../rack3d/viewer'
import { addExplore } from './exploreScenes'
import { addFault } from './faultScenes'
import { addStep } from './journeyScenes'
import type { Count } from './journeys'
import type { Action, State } from './state'
import { addSystem } from './systemScenes'

export const CHANNELS = ['data', 'power', 'cold', 'hot', 'broken'] as const
export type Channel = (typeof CHANNELS)[number]
export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }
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

export type CenterPlan = BasePlan & {
  labels: Label[]
  /** Layers and machines that are not drawn. */
  hidden: Set<string>
  /** What keeps its color while the rest fades back. Null means everything. */
  lit: Set<string> | null
  dimRest: number
  paint: Paint[]
  flows: Record<Channel, Flow>
  /** The camera is inside a hall, so a click goes to a unit and not to the whole hall. */
  isClose: boolean
  /** The unit that shows every rack in detail. */
  nearUnit: number
  /** How much of the route is lit when it reaches the next GPUs, for the counter. */
  joins: number
  count: Count | null
}

const flow = (): Flow => ({ cables: [], radius: 0.1, repeat: 0.02, bend: 2, swell: 0.0011 })

export function planFor(state: State): CenterPlan {
  const plan: CenterPlan = {
    shot: { low: [0, 0, 0], high: [1, 1, 1], yaw: 0, pitch: 0.6 },
    cameraResets: state.cameraResets,
    labels: [],
    hidden: new Set(['roof']),
    lit: null,
    dimRest: 0.6,
    paint: [],
    flows: { data: flow(), power: flow(), cold: flow(), hot: flow(), broken: flow() },
    isClose: false,
    nearUnit: 0,
    joins: 0,
    count: null,
  }
  switch (state.mode) {
    case 'explore':
      addExplore(plan, state)
      break
    case 'follow':
      addStep(plan, state)
      break
    case 'run':
      addSystem(plan, state)
      break
    case 'fault':
      addFault(plan, state)
      break
  }
  return plan
}
