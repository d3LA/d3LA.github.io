// Turns the page state into a drawing plan for the map: where the camera goes, what stands out, which
// labels show and where light moves. It only calculates. The scene does the drawing.
import type { Channel, Flow, Paint } from '../center3d/flows'
import type { Vec3 } from '../rack3d/vector'
import type { BasePlan } from '../rack3d/viewer'
import { addExplore } from './exploreScenes'
import { addFault } from './faultScenes'
import type { Count } from './journeys'
import { addStep } from './journeyScenes'
import type { Action, State } from './state'
import { addSystem } from './systemScenes'

export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }

export type RegionPlan = BasePlan & {
  labels: Label[]
  /** What keeps its color while the rest fades back. Null means everything. */
  lit: Set<string> | null
  dimRest: number
  paint: Paint[]
  flows: Record<Channel, Flow>
  /** How much of the route is lit when it reaches each place. */
  arrivals: Map<string, number>
  /** How much of the route is lit when the counter starts. */
  joins: number
  count: Count | null
}

const flow = (): Flow => ({ cables: [], radius: 0.3, repeat: 0.008, bend: 4, swell: 0.0012 })

export function planFor(state: State): RegionPlan {
  const plan: RegionPlan = {
    shot: { low: [0, 0, 0], high: [1, 1, 1], yaw: 0, pitch: 0.6 },
    cameraResets: state.cameraResets,
    labels: [],
    lit: null,
    dimRest: 0.6,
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
