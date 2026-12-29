// Turns the page state into a drawing plan: where the camera goes, which tray is open, which parts
// change color, which labels show and where light moves. It only calculates. The scene does the drawing.
import type { Shot } from './camera'
import { STEPS } from './facts'
import { faultReport, type Report } from './faults'
import type { Part } from './geometry'
import {
  GPUS,
  GPU_X,
  SLIDE,
  SWITCH_TRAYS,
  TRAYS,
  TRAY_Z,
  UNIT,
  gpuIndex,
  gpuOf,
  laneChip,
  laneTray,
  linkPath,
  shelfY,
  slotY,
  switchY,
  tracePath,
  trayOf,
  trayY,
} from './layout'
import type { PartKind } from './parts'
import { superchipOf, type Action, type Mode, type State, type View } from './state'
import type { Vec3 } from './vector'

/** The named parts of every shape, with the box around each one. */
export type PartBoxes = Record<PartKind, Part[]>

export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }
export type Tone = 'broken' | 'slower' | 'highlight' | 'faded'
/** Colors parts of one machine. `n` picks the machine, and no `parts` means all of it. */
export type Paint = {
  shape: 'trayShell' | 'trayChips' | 'switchShell' | 'switchChips' | 'powerShelf' | 'rear'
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
}

const box = (low: Vec3, high: Vec3) => ({ low, high })
const FRONT_VIEW = box([-3.1, 0, -5.4], [3.1, 23.6, 5.3])
const WHOLE_RACK = box([-3.1, 0, -5.6], [3.1, 23.6, 5])
/** The compute and switch trays only, seen from the rear. */
const GPU_BLOCK = box([-2.5, slotY(37) - 0.5, -5], [2.5, slotY(11) + 1, -1])

/** Halfway between two trays, for a label that covers a group. */
const between = (y: (n: number) => number, a: number, b: number) => (y(a) + y(b)) / 2 + 0.2
const sideOf = (gpu: number) => (gpu < 2 ? -1 : 1)

function viewOf(state: State): View {
  if (state.mode === 'explore') return state.view
  return state.mode === 'token' ? STEPS[state.step].view : 'xray'
}

/** `parts` is null until the 3D shapes exist, and without them there is nothing to label. */
export function planFor(state: State, parts: PartBoxes | null): Plan {
  const view = viewOf(state)
  const inTray = view === 'tray' || view === 'chip' || view === 'package'
  const openTray = inTray ? state.tray : null
  const openSwitchTray = view === 'switch' ? state.switchTray : null
  const floor = openTray ? trayY(openTray) : openSwitchTray ? switchY(openSwitchTray) : 0
  /** A point inside the open tray, measured from its front edge. */
  const at = (x: number, y: number, z: number): Vec3 => [x, floor + y, TRAY_Z + SLIDE + z]

  const isClose = view === 'chip' || view === 'package'
  const isShowingChips = state.mode === 'token' && view === 'switch'
  const plan: Plan = {
    mode: state.mode,
    view,
    shot: shotFor(state, view, at),
    cameraResets: state.cameraResets,
    seeThrough: view === 'xray',
    openTray,
    openSwitchTray,
    platesOn: !isClose && !state.platesLifted && !isShowingChips,
    dimRest: isClose ? 0.75 : view === 'tray' || view === 'switch' ? 0.35 : 0,
    labels: [],
    paint: [],
    selected: [],
    flow: { main: [], faint: [], broken: [], radius: 0.035, faintRadius: 0.035, repeat: 0.16, bend: 0.4 },
    report: null,
  }
  if (state.mode === 'explore') {
    if (parts) plan.labels = exploreLabels(state, plan, parts, at)
    if (state.part) plan.selected.push({ parts: sameThing(state.part), amount: 0.62 })
  }
  if (state.mode === 'fault') addFault(plan, state)
  if (state.mode === 'trace') addTrace(plan, state)
  if (state.mode === 'token') addStep(plan, state, at)
  return plan
}

type At = (x: number, y: number, z: number) => Vec3

function shotFor(state: State, view: View, at: At): Shot {
  const side = sideOf(state.gpu)
  switch (view) {
    case 'rack':
      return { ...FRONT_VIEW, yaw: 0.52, pitch: 0.1 }
    case 'rear':
      return { ...WHOLE_RACK, yaw: 2.86, pitch: 0.1 }
    case 'xray':
      if (state.mode === 'explore') return { ...WHOLE_RACK, yaw: 2.6, pitch: 0.13 }
      if (state.mode === 'fault' && state.fault === 'shelf') return { ...WHOLE_RACK, yaw: 2.5, pitch: 0.13 }
      return { ...GPU_BLOCK, yaw: 2.5, pitch: 0.15 }
    case 'switch':
      if (state.mode === 'token') {
        return { ...box(at(-2.3, 0, -8.1), at(2.3, 0.5, -5.3)), yaw: 0.5, pitch: 0.8 }
      }
      return { ...box(at(-2.45, 0, -7.7), at(2.45, 0.45, 0.4)), yaw: 0.5, pitch: 0.84 }
    case 'tray':
      return { ...box(at(-2.45, 0, -7.7), at(2.45, 0.45, 0.4)), yaw: 0.5, pitch: 0.84 }
    case 'chip': {
      const [left, right] = side > 0 ? [0.1, 2.1] : [-2.1, -0.1]
      return { ...box(at(left, 0.05, -7.35), at(right, 0.1, -5)), yaw: 0.32, pitch: 1 }
    }
    case 'package': {
      const x = GPU_X[state.gpu]
      return { ...box(at(x - 0.42, 0.08, -7.2), at(x + 0.42, 0.1, -6.36)), yaw: 0.4, pitch: 0.98 }
    }
  }
}

/** The names that light up together, such as a GPU with its dies, memory and cold plate. */
function sameThing(part: string): string[] {
  const gpu = part.match(/^(?:GPU|Cold plate, GPU) (\d)$/)?.[1]
  if (gpu) return ['GPU ', 'Compute dies, GPU ', 'HBM3E, GPU ', 'Cold plate, GPU '].map((name) => name + gpu)
  if (part.startsWith('NVLink switch chip')) return [part, part.replace('NVLink', 'Cold plate,')]
  if (part.startsWith('NVLink cable')) return [1, 2, 3, 4].map((n) => `NVLink cable cartridge ${n}`)
  return [part]
}

const select = (name: string): Action => ({ type: 'select part', name })
const openTray = (tray: number): Action => ({ type: 'open tray', tray })
const openSwitchTray = (tray: number): Action => ({ type: 'open switch tray', tray })

function exploreLabels(state: State, plan: Plan, parts: PartBoxes, at: At): Label[] {
  const label = (text: string, where: Vec3, action: Action | null): Label => ({ text, at: where, action })
  /** The middle of a part's top. */
  const top = (shape: PartKind, name: string) => {
    const part = parts[shape].find((candidate) => candidate.name === name)
    if (!part) throw new Error(`There is no part called ${name}`)
    const { min, max } = part
    return at((min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2)
  }
  const plates = plan.platesOn

  switch (plan.view) {
    case 'rack':
      return [
        label('2 management switches', [-2, slotY(4) + UNIT, 4.5], select('Management switch')),
        label('4 power shelves', [-2.3, slotY(7), 4.5], select('Power shelf')),
        label('10 compute trays', [-2.2, between(trayY, 9, 18), 4.7], openTray(12)),
        label('9 NVLink switch trays', [-2.2, between(switchY, 1, 9), 4.7], openSwitchTray(5)),
        label('8 compute trays', [-2.2, between(trayY, 1, 8), 4.7], openTray(4)),
        label('4 power shelves', [-2.3, slotY(40), 4.5], select('Power shelf')),
        label('Seismic bracing', [-2.6, 0.7, 4.9], select('Seismic bracing')),
      ]
    case 'rear':
      return [
        label('Hot water manifold', [2.14, 17.5, -4.36], select('Hot water manifold')),
        label('Cable cartridges', [1.5, 13.5, -4.4], select('NVLink cable cartridge 1')),
        label('Power bus bar', [0, 5.2, -4.1], select('Power bus bar')),
        label('Cold water manifold', [-2.14, 9.5, -4.36], select('Cold water manifold')),
        label('Power cable entry', [2.2, 23.6, -5.2], select('Power cable entry')),
      ]
    case 'xray':
      return [
        label('Compute trays 9 to 18', [1.9, between(trayY, 9, 18), -3], openTray(12)),
        label('NVLink switch trays', [0.9, between(switchY, 1, 9), -2.6], openSwitchTray(5)),
        label('Compute trays 1 to 8', [1.9, between(trayY, 1, 8), -3], openTray(4)),
      ]
    case 'tray': {
      const gpu = plates ? top('trayPlates', 'Cold plate, GPU 3') : top('trayInside', 'GPU 3')
      const cpu = plates ? top('trayPlates', 'Cold plate, CPU 1') : top('trayInside', 'Grace CPU 1')
      const network = plates ? at(-1, 0.28, -4.7) : top('trayInside', 'ConnectX-7, card 1')
      const board = 'Power distribution board'
      return [
        label('Blackwell GPUs', gpu, { type: 'open GPU', gpu: 3 }),
        label('Grace CPU', cpu, { type: 'open superchip', chip: 1 }),
        label('NVLink connector', top('trayInside', 'NVLink connector 0'), select('NVLink connector 0')),
        label('ConnectX-7', network, select('ConnectX-7, card 0')),
        label('Fan modules', at(-1.5, 0.37, -3.6), select('Fan modules')),
        label('Manifold', at(1.85, 0.34, -4.13), select('Manifold inside the tray')),
        label(board, top('trayInside', board), select(board)),
        label('BMC', top('trayInside', 'BMC'), select('BMC')),
        label('BlueField-3', at(1.5, 0.28, -1.4), select('BlueField-3, card 1')),
        label('Data drives', at(-0.72, 0.36, -1.3), select('E1.S NVMe drives')),
        label('Hot water hose', at(2.08, 0.33, -5.6), select('Hot water hose')),
        label('Cold water hose', at(-2.08, 0.33, -5.6), select('Cold water hose')),
      ]
    }
    case 'chip': {
      const chip = superchipOf(state.gpu)
      const [first, second] = [chip * 2, chip * 2 + 1]
      return [
        label(`GPU ${first}`, top('trayInside', `GPU ${first}`), { type: 'open GPU', gpu: first }),
        label(`GPU ${second}`, top('trayInside', `GPU ${second}`), { type: 'open GPU', gpu: second }),
        label('Grace CPU, 72 cores', top('trayInside', `Grace CPU ${chip}`), select(`Grace CPU ${chip}`)),
        label(
          'LPDDR5X memory',
          at((chip ? 1.02 : -1.02) + 0.46, 0.09, -5.5),
          select(`LPDDR5X, CPU ${chip}`),
        ),
        label(
          'NVLink connector',
          at(GPU_X[first] - 0.15, 0.3, -7.3),
          select(`NVLink connector ${first}`),
        ),
      ]
    }
    case 'package': {
      const { gpu } = state
      const x = GPU_X[gpu]
      return [
        label('Die 1', at(x - 0.08, 0.112, -6.91), select(`Compute dies, GPU ${gpu}`)),
        label('Die 2', at(x - 0.08, 0.112, -6.65), select(`Compute dies, GPU ${gpu}`)),
        label('10 TB/s between dies', at(x + 0.1, 0.112, -6.78), null),
        label('HBM3E stacks', at(x + 0.223, 0.112, -6.6), select(`HBM3E, GPU ${gpu}`)),
      ]
    }
    case 'switch': {
      const chips = [1, 2].map((n) => {
        const where = plates
          ? top('switchPlates', `Cold plate, switch chip ${n}`)
          : top('switchInside', `NVLink switch chip ${n}`)
        return label(`Switch chip ${n}`, where, select(`NVLink switch chip ${n}`))
      })
      return [
        ...chips,
        label('NVLink connector', top('switchInside', 'NVLink connector 0'), select('NVLink connector 0')),
        label('Power distribution board', at(1.2, 0.14, -4), select('Power distribution board')),
        label('Management board', at(1.6, 0.08, -1.7), select('Management board')),
        label('SSD', top('switchInside', 'SSD'), select('SSD')),
        label('Battery', top('switchInside', 'Battery'), select('Battery')),
      ]
    }
  }
}

/** Colors single GPUs, given a tone for each of the 72. */
function paintGpus(plan: Plan, toneOf: (gpu: number) => Tone | null) {
  for (let gpu = 0; gpu < GPUS; gpu += 1) {
    const tone = toneOf(gpu)
    if (!tone) continue
    plan.paint.push({ shape: 'trayChips', n: trayOf(gpu), parts: [`GPU ${gpuOf(gpu)}`], tone, amount: 1 })
  }
}

function addFault(plan: Plan, state: State) {
  const { fault, target } = state
  const report = faultReport(fault, target, state.options)
  plan.report = report
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const breakPart = (shape: Paint['shape'], n?: number, parts?: string[]) =>
    plan.paint.push({ shape, n, parts, tone: 'broken', amount: 1 })
  const x = GPU_X[target.gpu]
  const y = trayY(target.tray)

  switch (fault) {
    case 'link':
      plan.flow.broken.push(linkPath(target.tray, target.gpu, 5, 1, 0))
      alert('Failed link', [x, (y + switchY(5)) / 2 + 0.2, -3.95])
      alert('GPU without NVLink', [x, y + 0.2, -3])
      break
    case 'gpu':
      alert('Failed GPU', [x, y + 0.2, -3])
      break
    case 'tray':
    case 'leak':
      breakPart('trayShell', target.tray)
      alert(fault === 'leak' ? 'Leaking tray' : 'Failed tray', [1.9, y + 0.2, -3.3])
      break
    case 'switch':
      breakPart('switchShell', target.switchTray)
      breakPart('switchChips', target.switchTray)
      alert('Failed switch tray', [1.9, switchY(target.switchTray) + 0.2, -3.3])
      break
    case 'cartridge':
      breakPart('rear', undefined, [`NVLink cable cartridge ${target.cartridge}`])
      alert('Failed cartridge', [GPU_X[target.cartridge - 1], 15, -4.3])
      break
    case 'shelf':
      breakPart('powerShelf', target.shelf)
      alert('Failed power shelf', [1.9, shelfY(target.shelf) + 0.2, -2.2])
      break
  }
  const tones = { lost: 'broken', slower: 'slower', working: null } as const
  paintGpus(plan, (gpu) => tones[report.gpus[gpu]])
}

function addTrace(plan: Plan, state: State) {
  const { a, b, lane } = state
  const ends = [gpuIndex(a.tray, a.gpu), gpuIndex(b.tray, b.gpu)]
  const switchTray = laneTray(lane)
  const chip = laneChip(lane)

  plan.flow.main = [tracePath(a, b, lane)]
  for (let other = 0; other < 18; other += 1) {
    if (other !== lane) plan.flow.faint.push(tracePath(a, b, other))
  }
  plan.flow.radius = 0.04725
  plan.flow.faintRadius = 0.016
  plan.flow.bend = 0.12

  plan.labels = [
    { text: 'GPU A', at: [GPU_X[a.gpu], trayY(a.tray) + 0.2, -3], action: null },
    { text: 'GPU B', at: [GPU_X[b.gpu], trayY(b.tray) + 0.2, -3], action: null },
    {
      text: `Switch tray ${switchTray}, chip ${chip + 1}`,
      at: [chip ? 0.5 : -0.5, switchY(switchTray) + 0.2, -2.6],
      action: null,
    },
  ]

  paintGpus(plan, (gpu) => (ends.includes(gpu) ? 'highlight' : 'faded'))
  for (let n = 1; n <= TRAYS; n += 1) {
    const parts = ['Grace CPU 0', 'Grace CPU 1']
    plan.paint.push({ shape: 'trayChips', n, parts, tone: 'faded', amount: 0.9 })
  }
  for (let n = 1; n <= SWITCH_TRAYS; n += 1) {
    for (const other of [0, 1]) {
      const tone = n === switchTray && other === chip ? 'highlight' : 'faded'
      plan.paint.push({
        shape: 'switchChips',
        n,
        parts: [`NVLink switch chip ${other + 1}`],
        tone,
        amount: 1,
      })
    }
  }
}

/** One step of the token's path. The order matches STEPS in facts.ts. */
function addStep(plan: Plan, state: State, at: At) {
  const { flow } = plan
  const { tray, gpu } = state
  const x = GPU_X[gpu]
  const side = sideOf(gpu)
  const cpuX = side * 1.02
  const networkX = side * 1.4
  const label = (text: string, where: Vec3) => plan.labels.push({ text, at: where, action: null })

  switch (state.step) {
    case 0: // From the network, through BlueField-3, to the Grace CPU.
      flow.main.push([
        at(networkX, 0.3, 1.2),
        at(networkX, 0.3, 0.1),
        at(networkX, 0.52, -0.5),
        at(networkX, 0.52, -3.4),
        at(cpuX, 0.52, -4.4),
        at(cpuX, 0.36, -5.66),
      ])
      label('Prompt in', at(networkX, 0.3, 0.9))
      label('BlueField-3', at(side * 1.5, 0.3, -1.4))
      label('Grace CPU', at(cpuX, 0.32, -5.6))
      plan.selected.push({ parts: [`BlueField-3, card ${superchipOf(gpu)}`], amount: 0.62 })
      break
    case 1: // From the CPU to its two GPUs.
      flow.radius = 0.012
      flow.repeat = 0.5
      for (const i of [0, 1]) {
        const from = cpuX + (i - 0.5) * 0.12
        const to = GPU_X[superchipOf(gpu) * 2 + i]
        flow.main.push([
          at(from, 0.125, -5.7),
          at(from, 0.16, -6.1),
          at(to, 0.16, -6.3),
          at(to, 0.13, -6.66),
        ])
      }
      label('Grace CPU', at(cpuX, 0.11, -5.5))
      label('NVLink-C2C, 900 GB/s', at(cpuX + 0.3, 0.16, -6.2))
      label('Blackwell GPU', at(x, 0.11, -6.9))
      break
    case 2:
      label('One of eight HBM3E stacks', at(x + 0.223, 0.112, -6.6))
      label('186 GB per GPU', at(x - 0.223, 0.112, -6.85))
      plan.selected.push({ parts: [`HBM3E, GPU ${gpu}`], amount: 0.62 })
      break
    case 3: // From eight memory stacks into the dies, and between the dies.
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
      label('8 TB/s from memory', at(x + 0.15, 0.15, -6.58))
      label('Compute dies', at(x - 0.08, 0.112, -6.95))
      plan.selected.push({ parts: [`Compute dies, GPU ${gpu}`], amount: 0.3 })
      break
    case 4: // From one GPU to all 18 switch chips.
      flow.radius = 0.0175
      flow.bend = 0.12
      for (let lane = 0; lane < 18; lane += 1) {
        flow.main.push(linkPath(tray, gpu, laneTray(lane), laneChip(lane), lane))
      }
      paintGpus(plan, (index) => (index === gpuIndex(tray, gpu) ? 'highlight' : null))
      label('One GPU, 18 links', [x, trayY(tray) + 0.2, -3])
      label('9 switch trays', [0.9, between(switchY, 1, 9), -2.6])
      break
    case 5: // From one connector, over a switch chip, to another connector.
      for (const [from, to, chip] of [
        [0, 2, -0.5],
        [1, 3, 0.5],
        [3, 0, 0.5],
        [2, 1, -0.5],
      ]) {
        const start = GPU_X[from] - 0.12
        const end = GPU_X[to] + 0.12
        flow.main.push([
          at(start, 0.3, -7.9),
          at(start, 0.42, -7.2),
          at(chip - 0.08, 0.42, -6.8),
          at(chip, 0.14, -6.46),
          at(chip + 0.08, 0.42, -6.8),
          at(end, 0.46, -7.2),
          at(end, 0.3, -7.9),
        ])
      }
      label('Two switch chips', at(0.5, 0.13, -6.3))
      label('To all four cartridges', at(1.5, 0.36, -7.4))
      break
    case 6: // From the CPU back out to the network.
      flow.main.push([
        at(cpuX, 0.36, -5.66),
        at(cpuX, 0.52, -4.4),
        at(networkX, 0.52, -3.4),
        at(networkX, 0.52, -0.5),
        at(networkX, 0.3, 0.1),
        at(networkX, 0.3, 1.4),
      ])
      label('Grace CPU', at(cpuX, 0.32, -5.6))
      label('Token out', at(networkX, 0.3, 1.1))
      break
  }
}
