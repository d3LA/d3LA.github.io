// What the visitor is looking at. The reducer changes it and nothing else does.
import { JOURNEYS } from './journeys'
import { rackIn, type Machine } from './layout'

export type Mode = 'explore' | 'data' | 'run' | 'fault'
export type View = 'hall' | 'plan' | 'cold' | 'hot' | 'cooling'
export type Journey = 'training' | 'request'
export type Utility = 'power' | 'liquid' | 'air' | 'network'
export type FaultKind = 'cdu' | 'fan' | 'busway' | 'utility' | 'leaf' | 'spine' | 'ethernet' | 'leak'

/** The rack that opens up to show its inside: the fourth GPU rack of row 6. */
export const HERO = rackIn(6, 4)

export type State = {
  mode: Mode
  view: View
  /** The machine the camera is close to, in Explore. */
  machine: Machine | null
  journey: Journey
  step: number
  /** The journey goes on by itself. */
  isPlaying: boolean
  utility: Utility
  /** How hard the hall works, in percent of the design load. */
  load: number
  fault: FaultKind
  /** The same fault in another place: a pod, a unit or a rack, counted from 0. */
  target: number
  /** Goes up when the camera should forget how the visitor turned it. */
  cameraResets: number
}

export const START: State = {
  mode: 'explore',
  view: 'hall',
  machine: null,
  journey: 'training',
  step: 0,
  isPlaying: false,
  utility: 'power',
  load: 100,
  fault: 'cdu',
  target: 0,
  cameraResets: 0,
}

export type Action =
  | { type: 'mode'; mode: Mode }
  | { type: 'view'; view: View }
  | { type: 'machine'; machine: Machine | null }
  | { type: 'journey'; journey: Journey }
  | { type: 'step'; step: number }
  /** Plays on from this step, from the start after the last one, or pauses. */
  | { type: 'play' }
  /** The next step of a journey that plays by itself. */
  | { type: 'advance' }
  | { type: 'utility'; utility: Utility }
  | { type: 'load'; load: number }
  | { type: 'fault'; fault: FaultKind }
  | { type: 'target'; target: number }

export function reduce(state: State, action: Action): State {
  const moved = { ...state, isPlaying: false, cameraResets: state.cameraResets + 1 }
  const last = JOURNEYS[state.journey].steps.length - 1
  switch (action.type) {
    case 'mode':
      return action.mode === state.mode ? state : { ...moved, mode: action.mode, machine: null, step: 0 }
    case 'view':
      return { ...moved, view: action.view, machine: null }
    case 'machine':
      return { ...moved, mode: 'explore', machine: action.machine, view: 'hall' }
    case 'journey':
      return { ...moved, journey: action.journey, step: 0 }
    case 'step':
      return { ...moved, step: action.step }
    case 'play':
      if (state.isPlaying) return { ...state, isPlaying: false }
      return { ...moved, isPlaying: true, step: state.step === last ? 0 : state.step + 1 }
    case 'advance':
      if (state.step === last) return { ...state, isPlaying: false }
      return { ...moved, isPlaying: true, step: state.step + 1 }
    case 'utility':
      return { ...moved, mode: 'run', utility: action.utility }
    case 'load':
      return { ...state, load: action.load }
    case 'fault':
      return { ...moved, mode: 'fault', fault: action.fault, target: 0 }
    case 'target':
      return { ...moved, target: action.target }
  }
}
