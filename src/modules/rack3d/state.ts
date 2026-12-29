// What the page is showing, and everything a visitor can do to change it.
import type { FaultKind, FaultOptions, FaultTarget } from './faults'
import type { GpuPosition, SlotKind } from './layout'

export type Mode = 'explore' | 'token' | 'fault' | 'trace'
export type View = 'rack' | 'rear' | 'xray' | 'tray' | 'chip' | 'package' | 'switch'

export type State = {
  mode: Mode
  view: View
  /** Token mode: the step on show, from 0. */
  step: number
  tray: number
  gpu: number
  switchTray: number
  /** The part the visitor selected. */
  part: string | null
  platesLifted: boolean
  fault: FaultKind
  target: FaultTarget
  options: FaultOptions
  /** Trace mode: the two GPUs, which one the next click moves and the path to highlight. */
  a: GpuPosition
  b: GpuPosition
  nextEnd: 'a' | 'b'
  lane: number
  /** Goes up by one when the camera should return to its starting angle. */
  cameraResets: number
}

export const START: State = {
  mode: 'explore',
  view: 'rack',
  step: 0,
  tray: 12,
  gpu: 3,
  switchTray: 5,
  part: null,
  platesLifted: false,
  fault: 'switch',
  target: { tray: 12, gpu: 1, switchTray: 5, cartridge: 2, shelf: 6 },
  options: { software: '2.0', primaryController: false, isolateRack: false },
  a: { tray: 16, gpu: 0 },
  b: { tray: 3, gpu: 3 },
  nextEnd: 'a',
  lane: 8,
  cameraResets: 0,
}

export type Action =
  | { type: 'mode'; mode: Mode }
  | { type: 'view'; view: 'rack' | 'rear' | 'xray' }
  | { type: 'open tray'; tray: number }
  | { type: 'open switch tray'; tray: number }
  | { type: 'open superchip'; chip: number }
  | { type: 'open GPU'; gpu: number }
  | { type: 'step'; step: number }
  | { type: 'break'; fault: FaultKind }
  // The actions below keep the camera where the visitor left it.
  | { type: 'change tray'; tray: number }
  | { type: 'change switch tray'; tray: number }
  | { type: 'select part'; name: string | null }
  | { type: 'lift plates' }
  | { type: 'fault'; fault: FaultKind }
  | { type: 'target'; change: Partial<FaultTarget> }
  | { type: 'options'; change: Partial<FaultOptions> }
  | { type: 'move end'; end: 'a' | 'b'; to: Partial<GpuPosition> }
  | { type: 'lane'; lane: number }
  /** A machine chosen on the rack map or on the model. `cell` is a GPU or a switch chip. */
  | { type: 'choose'; kind: SlotKind; n: number; cell: number | null }

export const superchipOf = (gpu: number) => (gpu < 2 ? 0 : 1)
export const isSameGpu = (a: GpuPosition, b: GpuPosition) => a.tray === b.tray && a.gpu === b.gpu

/** Changes the state and returns the camera to its starting angle. */
const turnTo = (state: State, change: Partial<State>): State => ({
  ...state,
  part: null,
  ...change,
  cameraResets: state.cameraResets + 1,
})

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'mode': {
      const view = state.mode === 'explore' ? state.view : 'rack'
      return turnTo(state, { mode: action.mode, view, platesLifted: false })
    }
    case 'view':
      return turnTo(state, { view: action.view, platesLifted: false })
    case 'open tray':
      return turnTo(state, { mode: 'explore', view: 'tray', tray: action.tray, platesLifted: false })
    case 'open switch tray':
      return turnTo(state, {
        mode: 'explore',
        view: 'switch',
        switchTray: action.tray,
        platesLifted: false,
      })
    case 'open superchip': {
      const gpu = action.chip === superchipOf(state.gpu) ? state.gpu : action.chip * 2
      return turnTo(state, { view: 'chip', gpu })
    }
    case 'open GPU':
      return turnTo(state, { view: 'package', gpu: action.gpu })
    case 'step':
      return turnTo(state, { step: action.step })
    case 'break': {
      const { tray, gpu, switchTray } = state
      const target = { ...state.target, tray, gpu, switchTray }
      return turnTo(state, { mode: 'fault', fault: action.fault, target })
    }
    case 'change tray':
      return { ...state, tray: action.tray, part: null }
    case 'change switch tray':
      return { ...state, switchTray: action.tray, part: null }
    case 'select part':
      return { ...state, part: action.name === state.part ? null : action.name }
    case 'lift plates':
      return { ...state, platesLifted: !state.platesLifted }
    case 'fault':
      return { ...state, fault: action.fault }
    case 'target':
      return { ...state, target: { ...state.target, ...action.change } }
    case 'options':
      return { ...state, options: { ...state.options, ...action.change } }
    case 'move end':
      return moveEnd(state, action.end, action.to)
    case 'lane':
      return { ...state, lane: action.lane }
    case 'choose':
      return choose(state, action)
  }
}

/** Moves one end of the trace. If both ends land on one GPU, the other end steps aside. */
function moveEnd(state: State, end: 'a' | 'b', to: Partial<GpuPosition>): State {
  const moved = { ...state, [end]: { ...state[end], ...to } }
  if (!isSameGpu(moved.a, moved.b)) return moved
  const other = end === 'a' ? 'b' : 'a'
  return { ...moved, [other]: { ...moved[other], gpu: (moved[other].gpu + 1) % 4 } }
}

type Choice = Extract<Action, { type: 'choose' }>

function choose(state: State, choice: Choice): State {
  if (state.mode === 'fault') return chooseFault(state, choice)
  if (state.mode === 'trace') return chooseEnd(state, choice)
  switch (choice.kind) {
    case 'compute':
      return reduce(state, { type: 'open tray', tray: choice.n })
    case 'switch':
      return reduce(state, { type: 'open switch tray', tray: choice.n })
    default: {
      const part = choice.kind === 'shelf' ? 'Power shelf' : 'Management switch'
      return turnTo(state, { mode: 'explore', view: 'rack', part })
    }
  }
}

const TRAY_FAULTS: FaultKind[] = ['link', 'gpu', 'tray', 'leak']

function chooseFault(state: State, { kind, n, cell }: Choice): State {
  const { target, fault } = state
  switch (kind) {
    case 'compute':
      return {
        ...state,
        fault: TRAY_FAULTS.includes(fault) ? fault : 'tray',
        target: { ...target, tray: n, gpu: cell ?? target.gpu },
      }
    case 'switch':
      return { ...state, fault: 'switch', target: { ...target, switchTray: n } }
    case 'shelf':
      return { ...state, fault: 'shelf', target: { ...target, shelf: n } }
    default:
      return state
  }
}

function chooseEnd(state: State, { kind, n, cell }: Choice): State {
  if (kind === 'switch') return { ...state, lane: (n - 1) * 2 + (cell ?? 0) }
  if (kind !== 'compute') return state
  const end = state.nextEnd
  const other = end === 'a' ? 'b' : 'a'
  const to = { tray: n, gpu: cell ?? state[end].gpu }
  return isSameGpu(to, state[other]) ? state : { ...state, [end]: to, nextEnd: other }
}
