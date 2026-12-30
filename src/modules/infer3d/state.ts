// What the visitor is looking at. The reducer changes it and nothing else does.
import { JOURNEYS } from './journeys'
import { HERO, RACKS_PER_ROW, rackOf, upperIn, type Thing } from './layout'
import type { Bits, Chip, Line } from './numbers'

export type Mode = 'explore' | 'follow' | 'run' | 'fault'
export type Journey = 'question' | 'memory' | 'crowd'
export type System = 'trip' | 'memory' | 'speed' | 'rush'
export type FaultKind = 'cut' | 'door' | 'names' | 'full' | 'slow' | 'dead' | 'rush' | 'long' | 'router'

export type State = {
  mode: Mode
  thing: Thing
  /** The server that stands open. */
  server: number
  journey: Journey
  step: number
  /** The journey goes on by itself. */
  isPlaying: boolean
  system: System
  chip: Chip
  /** Bits for one number of the model. */
  bits: Bits
  /** Tokens in one conversation, or in the question. */
  tokens: number
  /** How the person is connected. */
  line: Line
  /** Kilometers of fiber to the data center. */
  km: number
  /** Whether the service has a front door near the person. */
  hasDoor: boolean
  /** Questions that arrive in one second. */
  rate: number
  fault: FaultKind
  /** Goes up when the camera should forget how the visitor turned it. */
  cameraResets: number
}
export const START: State = {
  mode: 'explore',
  thing: { kind: 'trip', n: 1 },
  server: HERO,
  journey: 'question',
  step: 0,
  isPlaying: false,
  system: 'trip',
  chip: 'h200',
  bits: 8,
  tokens: 10000,
  rate: 60,
  line: '4g',
  km: 4148,
  hasDoor: true,
  fault: 'cut',
  cameraResets: 0,
}
export type Values = Partial<Pick<State, 'chip' | 'bits' | 'tokens' | 'rate' | 'line' | 'km' | 'hasDoor'>>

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
  | { type: 'set'; values: Values }
  | { type: 'fault'; fault: FaultKind }

export function reduce(state: State, action: Action): State {
  const moved = { ...state, isPlaying: false, cameraResets: state.cameraResets + 1 }
  const last = JOURNEYS[state.journey].steps.length - 1
  switch (action.type) {
    case 'mode':
      if (action.mode === state.mode) return state
      return { ...moved, mode: action.mode, thing: START.thing, server: START.server, step: 0 }
    case 'thing': {
      const { thing } = action
      const { server } = state
      if (thing.kind === 'server') return { ...moved, mode: 'explore', thing, server: thing.n }
      // Another rack brings its own servers.
      const isNear = thing.kind !== 'rack' || rackOf(server) === thing.n
      return { ...moved, mode: 'explore', thing, server: isNear ? server : upperIn(thing.n) }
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
/** The other server in the same rack. */
export const neighborOf = (server: number) => (upperIn(rackOf(server)) === server ? server + RACKS_PER_ROW : server - RACKS_PER_ROW)
