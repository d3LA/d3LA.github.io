// Turns the page state into a drawing plan: where the camera goes, which tray is open, which parts
// change color, which labels show and where light moves. It only calculates. The scene does the drawing.
import type { Shot } from './camera'
import { catalinaPlanner } from './catalina/plan'
import { STEPS } from './facts'
import { faultReport } from './faults'
import {
  GPU_X,
  LAYOUTS,
  SLIDE,
  TRAY_Z,
  UNIT,
  gpuIndex,
  laneChip,
  laneTray,
  linkPath,
  slotOf,
  slotY,
  superchipOf,
} from './layout'
import {
  addTrace,
  box,
  label,
  openSwitchTray,
  openTray,
  packageLabels,
  paintGpus,
  sameThing,
  select,
  showMath,
  showMemory,
  topOf,
  type At,
  type Label,
  type Paint,
  type PartBoxes,
  type Plan,
  type Planner,
} from './planTools'
import type { State, View } from './state'
import type { Vec3 } from './vector'

export type { Flow, Label, Paint, PartBoxes, Plan, Tone } from './planTools'

const LAYOUT = LAYOUTS.nvl72
const trayY = (n: number) => slotOf(LAYOUT, 'compute', n).y
const switchY = (n: number) => slotOf(LAYOUT, 'switch', n).y
const FRONT_VIEW = box([-3.1, 0, -5.4], [3.1, 23.6, 5.3])
const WHOLE_RACK = box([-3.1, 0, -5.6], [3.1, 23.6, 5])
/** The compute and switch trays only, seen from the rear. */
const GPU_BLOCK = box([-2.5, slotY(37) - 0.5, -5], [2.5, slotY(11) + 1, -1])

/** Halfway between two trays, for a label that covers a group. */
const between = (y: (n: number) => number, a: number, b: number) => (y(a) + y(b)) / 2 + 0.2
const sideOf = (gpu: number) => (superchipOf(LAYOUT, gpu) ? 1 : -1)

function viewOf(state: State): View {
  if (state.mode === 'explore') return state.view
  return state.mode === 'token' ? STEPS[state.system][state.step].view : 'xray'
}

/** `parts` is null until the 3D shapes exist, and without them there is nothing to label. */
export function planFor(state: State, parts: PartBoxes | null): Plan {
  const view = viewOf(state)
  const layout = LAYOUTS[state.system]
  const planner = state.system === 'nvl72' ? nvl72Planner : catalinaPlanner
  const inTray = view === 'tray' || view === 'chip' || view === 'package'
  const isSwitch = view === 'switch'
  const open = inTray
    ? slotOf(layout, 'compute', state.tray)
    : isSwitch
      ? slotOf(layout, 'switch', state.switchTray)
      : { x: 0, y: 0 }
  const at: At = (x, y, z) => [open.x + x, open.y + y, TRAY_Z + SLIDE + z]

  const isClose = view === 'chip' || view === 'package'
  const isShowingChips = state.mode === 'token' && isSwitch
  const plan: Plan = {
    mode: state.mode,
    view,
    shot: planner.shotFor(state, view, at),
    cameraResets: state.cameraResets,
    seeThrough: view === 'xray',
    openTray: inTray ? state.tray : null,
    openSwitchTray: isSwitch ? state.switchTray : null,
    platesOn: !isClose && !state.platesLifted && !isShowingChips,
    dimRest: isClose ? 0.75 : view === 'tray' || isSwitch ? 0.35 : 0,
    labels: [],
    paint: [],
    selected: [],
    flow: { main: [], faint: [], broken: [], radius: 0.035, faintRadius: 0.035, repeat: 0.16, bend: 0.4 },
    report: null,
    cableEnds: [],
  }
  if (state.mode === 'explore') {
    if (parts) plan.labels = planner.labelsFor(state, plan, parts, at)
    if (plan.seeThrough) planner.showCables?.(plan)
    if (state.part) plan.selected.push({ parts: sameThing(state.part), amount: 0.62 })
  }
  if (state.mode === 'fault') {
    const report = faultReport(state.system, state.fault, state.target, state.options)
    plan.report = report
    planner.markFault(plan, state)
    const tones = { lost: 'broken', slower: 'slower', working: null } as const
    paintGpus(plan, layout, (gpu) => tones[report.gpus[gpu]])
  }
  if (state.mode === 'trace') addTrace(plan, layout, state)
  if (state.mode === 'token') planner.addStep(plan, state, at)
  return plan
}

function shotFor(state: State, view: View, at: At): Shot {
  const side = sideOf(state.gpu)
  switch (view) {
    case 'rack':
    case 'pod':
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

function exploreLabels(state: State, plan: Plan, parts: PartBoxes, at: At): Label[] {
  const top = (shape: 'trayInside' | 'trayPlates' | 'switchInside' | 'switchPlates', name: string) =>
    topOf(parts, at, shape, name)
  const plates = plan.platesOn

  switch (plan.view) {
    case 'rack':
    case 'pod':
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
      const chip = superchipOf(LAYOUT, state.gpu)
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
    case 'package':
      return packageLabels(LAYOUT, state.gpu, at)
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

function markFault(plan: Plan, { fault, target }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const breakPart = (shape: Paint['shape'], n?: number, parts?: string[]) =>
    plan.paint.push({ shape, n, parts, tone: 'broken', amount: 1 })
  const x = GPU_X[target.gpu]
  const y = trayY(target.tray)

  switch (fault) {
    case 'link':
      plan.flow.broken.push(linkPath(LAYOUT, target.tray, target.gpu, 5, 1, 0))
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
      breakPart('shelf', target.shelf)
      alert('Failed power shelf', [1.9, slotOf(LAYOUT, 'shelf', target.shelf).y + 0.2, -2.2])
      break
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
  const say = (text: string, where: Vec3) => plan.labels.push(label(text, where))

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
      say('Prompt in', at(networkX, 0.3, 0.9))
      say('BlueField-3', at(side * 1.5, 0.3, -1.4))
      say('Grace CPU', at(cpuX, 0.32, -5.6))
      plan.selected.push({ parts: [`BlueField-3, card ${superchipOf(LAYOUT, gpu)}`], amount: 0.62 })
      break
    case 1: // From the CPU to its two GPUs.
      flow.radius = 0.012
      flow.repeat = 0.5
      for (const i of [0, 1]) {
        const from = cpuX + (i - 0.5) * 0.12
        const to = GPU_X[superchipOf(LAYOUT, gpu) * 2 + i]
        flow.main.push([
          at(from, 0.125, -5.7),
          at(from, 0.16, -6.1),
          at(to, 0.16, -6.3),
          at(to, 0.13, -6.66),
        ])
      }
      say('Grace CPU', at(cpuX, 0.11, -5.5))
      say('NVLink-C2C, 900 GB/s', at(cpuX + 0.3, 0.16, -6.2))
      say('Blackwell GPU', at(x, 0.11, -6.9))
      break
    case 2:
      showMemory(plan, LAYOUT, gpu, at)
      break
    case 3:
      showMath(plan, LAYOUT, gpu, at)
      break
    case 4: // From one GPU to all 18 switch chips.
      flow.radius = 0.0175
      flow.bend = 0.12
      for (let lane = 0; lane < 18; lane += 1) {
        flow.main.push(linkPath(LAYOUT, tray, gpu, laneTray(lane), laneChip(lane), lane))
      }
      paintGpus(plan, LAYOUT, (index) => (index === gpuIndex(LAYOUT, tray, gpu) ? 'highlight' : null))
      say('One GPU, 18 links', [x, trayY(tray) + 0.2, -3])
      say('9 switch trays', [0.9, between(switchY, 1, 9), -2.6])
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
      say('Two switch chips', at(0.5, 0.13, -6.3))
      say('To all four cartridges', at(1.5, 0.36, -7.4))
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
      say('Grace CPU', at(cpuX, 0.32, -5.6))
      say('Token out', at(networkX, 0.3, 1.1))
      break
  }
}

const nvl72Planner: Planner = { shotFor, labelsFor: exploreLabels, markFault, addStep }
