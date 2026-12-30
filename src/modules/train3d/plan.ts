// Turns the page state into a drawing plan: where the camera goes, what stands out and which labels show.
// It only calculates. The scene does the drawing.
import type { Vec3 } from '../rack3d/vector'
import type { BasePlan } from '../rack3d/viewer'
import type { Channel, Flow, Paint } from '../center3d/flows'
import type { Count } from './journeys'
import type { Opening } from './layout'
import { addExplore } from './exploreScenes'
import { addStep } from './journeyScenes'
import { JOB_SHOT } from './site/paths'
import { addFault, addSystem } from './runScenes'
import type { Action, State } from './state'

export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }
/** Which buildings stand open. On our own one the cooling floor can lie on top of the first hall. */
export type View = { ours: 'closed' | 'open' | 'loft'; store: boolean; aisles: boolean }
export type TrainPlan = BasePlan & {
  view: View
  labels: Label[]
  /** What keeps its color while the rest fades back. Null means everything. */
  lit: Set<string> | null
  dimRest: number
  /** Which servers of the copy in front stand open, and what has come out. */
  open: Map<number, Opening>
  /** What would stand between the camera and its goal. */
  hidden: Set<string>
  paint: Paint[]
  /** The colors only set things apart. Nothing is wrong here, so the map says nothing. */
  isCalm?: boolean
  flows: Record<Channel, Flow>
  /** How much of the route is lit when it reaches each place. */
  arrivals: Map<string, number>
  /** How much of the route is lit when the counter starts. */
  joins: number
  count: Count | null
}

const flow = (): Flow => ({ cables: [], radius: 0.3, repeat: 0.02, bend: 2, swell: 0.0012 })

export function planFor(state: State): TrainPlan {
  const plan: TrainPlan = {
    view: { ours: 'open', store: false, aisles: false },
    shot: JOB_SHOT,
    cameraResets: state.cameraResets,
    labels: [],
    lit: null,
    dimRest: 0.6,
    open: new Map(),
    hidden: new Set(),
    paint: [],
    flows: { data: flow(), power: flow(), cold: flow(), hot: flow(), broken: flow() },
    arrivals: new Map(),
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
