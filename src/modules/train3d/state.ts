// What the visitor is looking at. The reducer changes it and nothing else does.
import { JOURNEYS } from './journeys'
import { OPEN_STAGE, SERVERS_PER_RACK, rackOf, type Thing } from './layout'

export type Mode = 'explore' | 'follow' | 'run' | 'fault'
export type Journey = 'data' | 'step' | 'failure' | 'search' | 'power' | 'air'
export type System = 'waiting' | 'saving' | 'size'
export type FaultKind = 'slow' | 'dead' | 'wrong' | 'cable' | 'text' | 'storage' | 'pause' | 'board' | 'mist'

export type State = {
  mode: Mode
  thing: Thing
  /** The server that stands open. */
  stage: number
  journey: Journey
  step: number
  /** The journey goes on by itself. */
  isPlaying: boolean
  system: System
  /** Pieces of text that a copy reads in one step. */
  texts: number
  /** Slices of the model on every server, and so how often a text passes the line. */
  rounds: number
  /** Minutes between two saves. */
  minutes: number
  /** GPUs in one job. */
  gpus: number
  fault: FaultKind
  /** Goes up when the camera should forget how the visitor turned it. */
  cameraResets: number
}
export const START: State = {
  mode: 'explore',
  thing: { kind: 'job', n: 1 },
  stage: OPEN_STAGE,
  journey: 'data',
  step: 0,
  isPlaying: false,
  system: 'waiting',
  texts: 16,
  rounds: 8,
  minutes: 30,
  gpus: 16384,
  fault: 'slow',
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
  | { type: 'set'; values: Partial<Pick<State, 'texts' | 'rounds' | 'minutes' | 'gpus'>> }
  | { type: 'fault'; fault: FaultKind }

export function reduce(state: State, action: Action): State {
  const moved = { ...state, isPlaying: false, cameraResets: state.cameraResets + 1 }
  const last = JOURNEYS[state.journey].steps.length - 1
  switch (action.type) {
    case 'mode':
      if (action.mode === state.mode) return state
      return { ...moved, mode: action.mode, thing: START.thing, stage: START.stage, step: 0 }
    case 'thing': {
      const { thing } = action
      const { stage } = state
      if (thing.kind === 'server') return { ...moved, mode: 'explore', thing, stage: thing.n }
      // Another rack brings its own servers.
      const isNear = thing.kind !== 'rack' || rackOf(stage) === thing.n
      return { ...moved, mode: 'explore', thing, stage: isNear ? stage : thing.n * SERVERS_PER_RACK }
    }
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
    case 'set':
      return { ...state, ...action.values }
    case 'fault':
      return { ...moved, mode: 'fault', fault: action.fault }
  }
}
