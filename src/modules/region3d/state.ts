// What the visitor is looking at. The reducer changes it and nothing else does.
import { JOURNEYS } from './journeys'
import type { Thing } from './layout'
import type { LinkSpeed, Method } from './numbers'

export type Mode = 'explore' | 'follow' | 'run' | 'fault'
export type Journey = 'training' | 'request' | 'release'
export type System = 'sharing' | 'distance' | 'evening'
export type FaultKind = 'campus' | 'slow' | 'cut' | 'hut' | 'entry' | 'update'

export type State = {
  mode: Mode
  thing: Thing
  journey: Journey
  step: number
  /** The journey goes on by itself. */
  isPlaying: boolean
  system: System
  /** How the campuses share what they learned. */
  method: Method
  /** What the link between two sites carries. */
  link: LinkSpeed
  /** How far the light from Campus North goes, in kilometers. */
  km: number
  /** Questions in the east, in percent of what Campus East can answer. */
  crowd: number
  fault: FaultKind
  /** The same fault in another place, counted from 0. */
  target: number
  /** Goes up when the camera should forget how the visitor turned it. */
  cameraResets: number
}

export const START: State = {
  mode: 'explore',
  thing: { kind: 'map', n: 1 },
  journey: 'training',
  step: 0,
  isPlaying: false,
  system: 'sharing',
  method: 'every',
  link: '10',
  km: 1000,
  crowd: 140,
  fault: 'campus',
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
  | { type: 'method'; method: Method }
  | { type: 'link'; link: LinkSpeed }
  | { type: 'km'; km: number }
  | { type: 'crowd'; crowd: number }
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
    case 'method':
      return { ...state, method: action.method }
    case 'link':
      return { ...state, link: action.link }
    case 'km':
      return { ...state, km: action.km }
    case 'crowd':
      return { ...state, crowd: action.crowd }
    case 'fault':
      return { ...moved, mode: 'fault', fault: action.fault, target: 0 }
    case 'target':
      return { ...moved, target: action.target }
  }
}
