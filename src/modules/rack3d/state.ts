// What the page is showing, and everything a visitor can do to change it.
import { FAULTS, type FaultKind, type FaultOptions, type FaultTarget } from './faults'
import {
  LAYOUTS,
  gpusPerTray,
  rackAndNumber,
  superchipOf,
  type GpuPosition,
  type SlotKind,
  type System,
} from './layout'

export type Mode = 'explore' | 'token' | 'fault' | 'trace'
export type View = 'rack' | 'pod' | 'rear' | 'xray' | 'tray' | 'chip' | 'package' | 'switch'
/** The views that show whole racks. */
export type RackView = Extract<View, 'rack' | 'pod' | 'rear' | 'xray'>

export type State = {
  system: System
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
  system: 'nvl72',
  mode: 'explore',
  view: 'rack',
  step: 0,
  tray: 12,
  gpu: 3,
  switchTray: 5,
  part: null,
  platesLifted: false,
  fault: 'switch',
  target: { tray: 12, gpu: 1, switchTray: 5, cartridge: 2, shelf: 6, cage: 8 },
  options: {
    software: '2.0',
    primaryController: false,
    isolateRack: false,
    hasSpare: false,
    resiliency: 'adaptive',
    mistake: 'tray',
    leak: 'tray',
  },
  a: { tray: 16, gpu: 0 },
  b: { tray: 3, gpu: 3 },
  nextEnd: 'a',
  lane: 8,
  cameraResets: 0,
}

/** What changes when the visitor goes from one rack to two. */
const START_CATALINA: Partial<State> = {
  tray: 12,
  gpu: 1,
  switchTray: 5,
  fault: 'switch',
  target: { ...START.target, shelf: 2 },
  a: { tray: 16, gpu: 0 },
  b: { tray: 21, gpu: 1 },
}

export type Action =
  | { type: 'system'; system: System }
  | { type: 'mode'; mode: Mode }
  | { type: 'view'; view: RackView }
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
    case 'system':
      return changeSystem(state, action.system)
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
      const layout = LAYOUTS[state.system]
      const isHere = action.chip === superchipOf(layout, state.gpu)
      const gpu = isHere ? state.gpu : action.chip * layout.gpusPerSuperchip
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

/** Keeps the mode, the step and the kind of fault, and starts again at whole racks. */
function changeSystem(state: State, system: System): State {
  if (system === state.system) return state
  const { mode, step, fault } = state
  const fresh = { ...START, ...(system === 'catalina' && START_CATALINA) }
  const canKeep = FAULTS[system].some(({ id }) => id === fault)
  return {
    ...fresh,
    system,
    mode,
    step,
    fault: canKeep ? fault : fresh.fault,
    cameraResets: state.cameraResets + 1,
  }
}

/** Moves one end of the trace. If both ends land on one GPU, the other end steps aside. */
function moveEnd(state: State, end: 'a' | 'b', to: Partial<GpuPosition>): State {
  const moved = { ...state, [end]: { ...state[end], ...to } }
  if (!isSameGpu(moved.a, moved.b)) return moved
  const other = end === 'a' ? 'b' : 'a'
  const gpu = (moved[other].gpu + 1) % gpusPerTray(LAYOUTS[state.system])
  return { ...moved, [other]: { ...moved[other], gpu } }
}

type Choice = Extract<Action, { type: 'choose' }>
const PART_NAMES = {
  shelf: 'Power shelf',
  management: 'Management switch',
  battery: 'Battery shelf',
  frontend: 'Front-end switch',
  controller: 'Rack management controller',
  patch: 'Fiber patch panel',
}

function choose(state: State, choice: Choice): State {
  if (state.mode === 'fault') return chooseFault(state, choice)
  if (state.mode === 'trace') return chooseEnd(state, choice)
  switch (choice.kind) {
    case 'compute':
      return reduce(state, { type: 'open tray', tray: choice.n })
    case 'switch':
      return reduce(state, { type: 'open switch tray', tray: choice.n })
    default:
      return turnTo(state, { mode: 'explore', view: 'rack', part: PART_NAMES[choice.kind] })
  }
}

const TRAY_FAULTS: FaultKind[] = ['link', 'gpu', 'tray', 'leak']
const SWITCH_FAULTS: FaultKind[] = ['switch', 'trunk', 'miswire']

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
      return {
        ...state,
        fault: SWITCH_FAULTS.includes(fault) ? fault : 'switch',
        target: { ...target, switchTray: n },
      }
    case 'shelf':
      return { ...state, fault: 'shelf', target: { ...target, shelf: n } }
    default:
      return state
  }
}

function chooseEnd(state: State, { kind, n, cell }: Choice): State {
  if (kind === 'switch') {
    const { number } = rackAndNumber(LAYOUTS[state.system], 'switch', n)
    return { ...state, lane: (number - 1) * 2 + (cell ?? 0) }
  }
  if (kind !== 'compute') return state
  const end = state.nextEnd
  const other = end === 'a' ? 'b' : 'a'
  const to = { tray: n, gpu: cell ?? state[end].gpu }
  return isSameGpu(to, state[other]) ? state : { ...state, [end]: to, nextEnd: other }
}
