// The drawing plan: what one picture of the model shows. These are its types, and the pieces that
// both systems use.
import type { Shot } from './camera'
import type { Report } from './faults'
import type { Part } from './geometry'
import {
  GPUS,
  gpuIndex,
  gpuOf,
  gpuX,
  isSameRack,
  laneChip,
  laneTray,
  slotOf,
  switchTrayFor,
  tracePath,
  trayOf,
  type Layout,
} from './layout'
import type { PartKind } from './parts'
import type { Action, Mode, State, View } from './state'
import type { Vec3 } from './vector'

/** The named parts of every shape, with the box around each one. */
export type PartBoxes = Partial<Record<PartKind, Part[]>>

export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }
export type Tone = 'broken' | 'slower' | 'highlight' | 'faded'
/** Colors parts of one machine. `n` picks the machine, and no `parts` means all of it. */
export type Paint = {
  shape: 'trayShell' | 'trayChips' | 'switchShell' | 'switchChips' | 'shelf' | 'rear'
  n?: number
  parts?: string[]
  tone: Tone
  amount: number
}
/** Paths that light moves along. `repeat` sets how close the pulses follow each other. */
export type Flow = {
  main: Vec3[][]
  faint: Vec3[][]
  broken: Vec3[][]
  radius: number
  faintRadius: number
  repeat: number
  bend: number
}

export type Plan = {
  mode: Mode
  view: View
  shot: Shot
  cameraResets: number
  seeThrough: boolean
  openTray: number | null
  openSwitchTray: number | null
  platesOn: boolean
  /** How far everything except the open tray fades back, from 0 to 1. */
  dimRest: number
  labels: Label[]
  paint: Paint[]
  /** Parts to highlight wherever they are visible. */
  selected: { parts: string[]; amount: number }[]
  flow: Flow
  report: Report | null
  /** The switch chips at both ends of a bad cable between racks. */
  cableEnds: { switchTray: number; chip: number }[]
}

/** A point inside the open tray, measured from its front edge. */
export type At = (x: number, y: number, z: number) => Vec3

/** What each system decides for itself. */
export type Planner = {
  shotFor: (state: State, view: View, at: At) => Shot
  labelsFor: (state: State, plan: Plan, parts: PartBoxes, at: At) => Label[]
  /** Colors the broken part and points at it. */
  markFault: (plan: Plan, state: State) => void
  addStep: (plan: Plan, state: State, at: At) => void
  /** Lights the cables between the racks while the metal is see-through. */
  showCables?: (plan: Plan) => void
}

export const box = (low: Vec3, high: Vec3) => ({ low, high })
export const label = (text: string, at: Vec3, action: Action | null = null): Label => ({ text, at, action })
export const select = (name: string): Action => ({ type: 'select part', name })
export const openTray = (tray: number): Action => ({ type: 'open tray', tray })
export const openSwitchTray = (tray: number): Action => ({ type: 'open switch tray', tray })


/** The middle of a part's top, in a tray that is open. */
export function topOf(parts: PartBoxes, at: At, shape: PartKind, name: string) {
  const part = parts[shape]?.find((candidate) => candidate.name === name)
  if (!part) throw new Error(`There is no part called ${name}`)
  const { min, max } = part
  return at((min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2)
}

export function packageLabels(layout: Layout, gpu: number, at: At): Label[] {
  const x = gpuX(layout, gpu)
  return [
    label('Die 1', at(x - 0.08, 0.112, -6.91), select(`Compute dies, GPU ${gpu}`)),
    label('Die 2', at(x - 0.08, 0.112, -6.65), select(`Compute dies, GPU ${gpu}`)),
    label('10 TB/s between dies', at(x + 0.1, 0.112, -6.78)),
    label('HBM3E stacks', at(x + 0.223, 0.112, -6.6), select(`HBM3E, GPU ${gpu}`)),
  ]
}

/** The names that light up together, such as a GPU with its dies, memory and cold plate. */
export function sameThing(part: string): string[] {
  const gpu = part.match(/^(?:GPU|Cold plate, GPU) (\d)$/)?.[1]
  if (gpu) return ['GPU ', 'Compute dies, GPU ', 'HBM3E, GPU ', 'Cold plate, GPU '].map((name) => name + gpu)
  if (part.startsWith('NVLink switch chip')) return [part, part.replace('NVLink', 'Cold plate,')]
  if (part.startsWith('NVLink cable')) return [1, 2, 3, 4].map((n) => `NVLink cable cartridge ${n}`)
  return [part]
}

/** Colors single GPUs, given a tone for each of the 72. */
export function paintGpus(plan: Plan, layout: Layout, toneOf: (gpu: number) => Tone | null) {
  for (let gpu = 0; gpu < GPUS; gpu += 1) {
    const tone = toneOf(gpu)
    if (!tone) continue
    const parts = [`GPU ${gpuOf(layout, gpu)}`]
    plan.paint.push({ shape: 'trayChips', n: trayOf(layout, gpu), parts, tone, amount: 1 })
  }
}

/** The bright path between two GPUs, the 17 others and the chips they pass. */
export function addTrace(plan: Plan, layout: Layout, { a, b, lane }: Pick<State, 'a' | 'b' | 'lane'>) {
  const ends = [a, b].map(({ tray, gpu }) => gpuIndex(layout, tray, gpu))
  const chip = laneChip(lane)
  const stops = isSameRack(layout, a, b) ? [a] : [a, b]
  const switchTrays = stops.map(({ tray }) => switchTrayFor(layout, tray, lane))

  plan.flow.main = [tracePath(layout, a, b, lane)]
  for (let other = 0; other < 18; other += 1) {
    if (other !== lane) plan.flow.faint.push(tracePath(layout, a, b, other))
  }
  plan.flow.radius = 0.04725
  plan.flow.faintRadius = 0.016
  plan.flow.bend = 0.12

  const atGpu = ({ tray, gpu }: State['a']): Vec3 => {
    const { x, y } = slotOf(layout, 'compute', tray)
    return [x + gpuX(layout, gpu), y + 0.2, -3]
  }
  plan.labels = [label('GPU A', atGpu(a)), label('GPU B', atGpu(b))]
  for (const n of switchTrays) {
    const { x, y } = slotOf(layout, 'switch', n)
    const at: Vec3 = [x + (chip ? 0.5 : -0.5), y + 0.2, -2.6]
    plan.labels.push(label(`Switch tray ${laneTray(lane)}, chip ${chip + 1}`, at))
  }

  paintGpus(plan, layout, (gpu) => (ends.includes(gpu) ? 'highlight' : 'faded'))
  for (const { kind, n } of layout.slots) {
    if (kind === 'compute') {
      const parts = ['Grace CPU 0', 'Grace CPU 1']
      plan.paint.push({ shape: 'trayChips', n, parts, tone: 'faded', amount: 0.9 })
    }
    if (kind !== 'switch') continue
    for (const other of [0, 1]) {
      const tone = switchTrays.includes(n) && other === chip ? 'highlight' : 'faded'
      const parts = [`NVLink switch chip ${other + 1}`]
      plan.paint.push({ shape: 'switchChips', n, parts, tone, amount: 1 })
    }
  }
}

/** Token step 3: the model waits in the memory stacks. */
export function showMemory(plan: Plan, layout: Layout, gpu: number, at: At) {
  const x = gpuX(layout, gpu)
  plan.labels.push(
    label('One of eight HBM3E stacks', at(x + 0.223, 0.112, -6.6)),
    label('186 GB per GPU', at(x - 0.223, 0.112, -6.85)),
  )
  plan.selected.push({ parts: [`HBM3E, GPU ${gpu}`], amount: 0.62 })
}

/** Token step 4: from eight memory stacks into the dies, and between the dies. */
export function showMath(plan: Plan, layout: Layout, gpu: number, at: At) {
  const { flow } = plan
  const x = gpuX(layout, gpu)
  flow.radius = 0.0045
  flow.faintRadius = 0.0045
  flow.repeat = 1.6
  for (const half of [-1, 1]) {
    for (let stack = 0; stack < 4; stack += 1) {
      const z = -6.983 + stack * 0.1353
      flow.main.push([
        at(x + half * 0.223, 0.116, z),
        at(x + half * 0.2, 0.15, z),
        at(x + half * 0.1, 0.15, z),
        at(x + half * 0.07, 0.116, z),
      ])
    }
  }
  flow.faint.push([
    at(x - 0.05, 0.118, -6.9),
    at(x - 0.05, 0.14, -6.86),
    at(x - 0.05, 0.14, -6.7),
    at(x - 0.05, 0.118, -6.66),
  ])
  plan.labels.push(
    label('8 TB/s from memory', at(x + 0.15, 0.15, -6.58)),
    label('Compute dies', at(x - 0.08, 0.112, -6.95)),
  )
  plan.selected.push({ parts: [`Compute dies, GPU ${gpu}`], amount: 0.3 })
}
