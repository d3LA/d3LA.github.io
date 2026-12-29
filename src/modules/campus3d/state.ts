// What the visitor is looking at. The reducer changes it and nothing else does.
import { JOURNEYS } from './journeys'
import type { Thing } from './layout'

export type Mode = 'explore' | 'follow' | 'run' | 'fault'
export type Journey = 'training' | 'request' | 'power'
export type System = 'power' | 'swings' | 'growth'
export type FaultKind = 'gpu' | 'rack' | 'site' | 'fiber' | 'hub' | 'line' | 'grid' | 'turbine'

export type State = {
  mode: Mode
  thing: Thing
  journey: Journey
  step: number
  /** The journey goes on by itself. */
  isPlaying: boolean
  system: System
  /** How hard the GPUs work, in percent of the design load. */
  load: number
  /** The gas turbines run. */
  hasGas: boolean
  /** The data centers start their steps at different moments. */
  isStaggered: boolean
  /** How many data centers are built. */
  built: number
  fault: FaultKind
  /** The same fault in another place, counted from 0. */
  target: number
  /** Goes up when the camera should forget how the visitor turned it. */
  cameraResets: number
}

export const START: State = {
  mode: 'explore',
  thing: { kind: 'campus', n: 1 },
  journey: 'training',
  step: 0,
  isPlaying: false,
  system: 'power',
  load: 100,
  hasGas: true,
  isStaggered: false,
  built: 2,
  fault: 'gpu',
  target: 0,
  cameraResets: 0,
}

export type Action =
  | { type: 'mode'; mode: Mode }
  | { type: 'thing'; thing: Thing }
  | { type: 'journey'; journey: Journey }
  | { type: 'step'; step: number }
  /** Plays on from this step, from the start after the last one, or pauses. */
  | { type: 'play' }
  /** The next step of a journey that plays by itself. */
  | { type: 'advance' }
  | { type: 'system'; system: System }
  | { type: 'load'; load: number }
  | { type: 'gas'; isOn: boolean }
  | { type: 'stagger'; isOn: boolean }
  | { type: 'built'; built: number }
  | { type: 'fault'; fault: FaultKind }
  | { type: 'target'; target: number }

export function reduce(state: State, action: Action): State {
  const moved = { ...state, isPlaying: false, cameraResets: state.cameraResets + 1 }
  const last = JOURNEYS[state.journey].steps.length - 1
  switch (action.type) {
    case 'mode':
      return action.mode === state.mode ? state : { ...moved, mode: action.mode, thing: START.thing, step: 0 }
    case 'thing':
      return { ...moved, mode: 'explore', thing: action.thing }
    case 'journey':
      return { ...moved, mode: 'follow', journey: action.journey, step: 0 }
    case 'step':
      return { ...moved, step: action.step }
    case 'play':
      if (state.isPlaying) return { ...state, isPlaying: false }
      return { ...moved, isPlaying: true, step: state.step === last ? 0 : state.step + 1 }
    case 'advance':
      if (state.step === last) return { ...state, isPlaying: false }
      return { ...moved, isPlaying: true, step: state.step + 1 }
    case 'system':
      return { ...moved, mode: 'run', system: action.system }
    case 'load':
      return { ...state, load: action.load }
    case 'gas':
      return { ...state, hasGas: action.isOn }
    case 'stagger':
      return { ...state, isStaggered: action.isOn }
    case 'built':
      return { ...state, built: action.built }
    case 'fault':
      return { ...moved, mode: 'fault', fault: action.fault, target: 0 }
    case 'target':
      return { ...moved, target: action.target }
  }
}
