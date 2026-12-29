// Turns the page state into a drawing plan for the hall: where the camera goes, what stands out, which
// labels show and where light moves. It only calculates. The scene does the drawing.
import type { Shot } from '../rack3d/camera'
import type { PartBoxes, Plan as RackPlan, Tone } from '../rack3d/plan'
import type { Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import type { BasePlan } from '../rack3d/viewer'
import { addFault } from './faultScenes'
import { addExplore } from './exploreScenes'
import { addStep } from './journeyScenes'
import type { Step } from './journeys'
import { addUtility } from './utilityScenes'
import type { Action, State } from './state'

export const CHANNELS = ['data', 'power', 'cold', 'hot', 'broken'] as const
export type Channel = (typeof CHANNELS)[number]
export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }
export type Flow = {
  paths: Vec3[][]
  radius: number
  repeat: number
  bend: number
  /** Cables that follow each other, in place of `paths`. */
  cables?: Cable[]
  /** How much wider the light gets for every unit of distance, so it stays visible from far away. */
  swell?: number
}
export type Paint = { key: string; parts?: RegExp; tone: Tone; amount: number }

export type HallPlan = BasePlan & {
  labels: Label[]
  /** Layers and machines that are not drawn. */
  hidden: Set<string>
  /** Layers drawn as see-through shells. */
  ghosts: Set<string>
  /** What keeps its color while the rest fades back. Null means everything. */
  lit: Set<string> | null
  dimRest: number
  paint: Paint[]
  flows: Record<Channel, Flow>
  /** How much of the route is lit when it reaches the next GPUs, for the counter. */
  joins: number
  count: Step['count'] | null
  /** The rack that opens, when the camera is close to it. */
  rack: RackPlan | null
}

const flow = (): Flow => ({ paths: [], radius: 0.5, repeat: 0.02, bend: 2 })

export const HALL_SHOT: Shot = {
  low: [-126, 0, -120],
  high: [152, 34, 126],
  yaw: 0.4,
  pitch: 0.8,
  labelsAbove: true,
}

/** `parts` is null until the 3D shapes exist. Views inside a tray need them for their labels. */
export function planFor(state: State, parts: PartBoxes | null): HallPlan {
  const plan: HallPlan = {
    shot: HALL_SHOT,
    cameraResets: state.cameraResets,
    labels: [],
    hidden: new Set(['ceiling']),
    ghosts: new Set(),
    lit: null,
    dimRest: 0.62,
    paint: [],
    flows: { data: flow(), power: { ...flow(), bend: 0.8 }, cold: flow(), hot: flow(), broken: flow() },
    joins: 0,
    count: null,
    rack: null,
  }
  switch (state.mode) {
    case 'explore':
      addExplore(plan, state)
      break
    case 'data':
      addStep(plan, state, parts)
      break
    case 'run':
      addUtility(plan, state)
      break
    case 'fault':
      addFault(plan, state)
      break
  }
  return plan
}
