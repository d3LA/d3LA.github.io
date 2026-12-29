// The drawing plan for two racks: camera, labels, broken parts and the steps of a token.
import {
  LANES,
  TRAY_Z,
  UNIT,
  cageX,
  gpuIndex,
  gpuX,
  laneChip,
  laneTray,
  linkPath,
  numberIn,
  rackAndNumber,
  slotOf,
  tracePath,
  trunkPath,
} from '../layout'
import {
  box,
  label,
  openSwitchTray,
  openTray,
  packageLabels,
  paintGpus,
  select,
  showMath,
  showMemory,
  topOf,
  type Label,
  type Paint,
  type Planner,
} from '../planTools'
import type { Vec3 } from '../vector'
import { wrongEnd } from './faults'
import { CATALINA, HALF_GAP, heightOf } from './layout'
import { FRONT_END_X, PORT_X } from './parts/trays'

const LOW = heightOf('compute', 1)
const HIGH = heightOf('compute', 18) + UNIT
const BOTH_RACKS = box([-6.15, 0, -5.4], [6.15, 23.6, 5.3])
const POD = box([-18.4, 0, -5.4], [18.4, 23.4, 5.2])
/** The compute and switch trays of both racks. */
const GPU_BLOCK = box([-5.6, LOW - 0.6, -4.6], [5.6, HIGH + 0.8, 5.2])
const CABLES = 'NVLink cables between the racks'

/** Halfway between two trays, for a label that covers a group. */
const between = (kind: 'compute' | 'switch', a: number, b: number) =>
  (heightOf(kind, a) + heightOf(kind, b)) / 2 + 0.2
const CPU_X = [-1.02, 1.02]

export const catalinaPlanner: Planner = {
  shotFor(state, view, at) {
    switch (view) {
      case 'rack':
        return { ...BOTH_RACKS, yaw: 0.4, pitch: 0.09 }
      case 'pod':
        return { ...POD, yaw: 0.26, pitch: 0.12, labelsAbove: true }
      case 'rear':
        return { ...BOTH_RACKS, yaw: 2.86, pitch: 0.1 }
      case 'xray':
        if (state.mode === 'explore') return { ...BOTH_RACKS, yaw: 0.44, pitch: 0.13 }
        if (state.mode === 'fault' && state.fault === 'shelf') return { ...BOTH_RACKS, yaw: 0.44, pitch: 0.13 }
        return { ...GPU_BLOCK, yaw: 0.44, pitch: 0.2 }
      case 'switch':
      case 'tray':
        return { ...box(at(-2.45, 0, -7.7), at(2.45, 0.45, 0.4)), yaw: 0.5, pitch: 0.84 }
      case 'chip': {
        const [left, right] = state.gpu ? [0.1, 2.1] : [-2.1, -0.1]
        return { ...box(at(left, 0.05, -7.35), at(right, 0.1, -5)), yaw: 0.32, pitch: 1 }
      }
      case 'package': {
        const x = gpuX(CATALINA, state.gpu)
        return { ...box(at(x - 0.42, 0.08, -7.2), at(x + 0.42, 0.1, -6.36)), yaw: 0.4, pitch: 0.98 }
      }
    }
  },

  labelsFor(state, plan, parts, at): Label[] {
    const top = (shape: 'trayInside' | 'trayPlates' | 'switchInside' | 'switchPlates', name: string) =>
      topOf(parts, at, shape, name)
    const plates = plan.platesOn
    /** A point at the left front of the first rack. */
    const front = (y: number): Vec3 => [-HALF_GAP - 2.2, y, 4.6]
    const machine = (kind: 'battery' | 'shelf' | 'patch' | 'controller' | 'frontend', n: number, up: number) =>
      front(heightOf(kind, n) + up)

    switch (plan.view) {
      case 'rack':
        return [
          label('Battery shelf', machine('battery', 3, 0.5), select('Battery shelf')),
          label('Power shelf', machine('shelf', 3, 0.24), select('Power shelf')),
          label('Fiber patch panel', machine('patch', 1, 0.24), select('Fiber patch panel')),
          label('Rack controller', machine('controller', 1, 0.24), select('Rack management controller')),
          label('Front-end switch', machine('frontend', 2, 0.5), select('Front-end switch')),
          label('10 compute trays', front(between('compute', 9, 18)), openTray(12)),
          label('162 NVLink cables', [-HALF_GAP + 1.2, heightOf('switch', 7), 5.2], select(CABLES)),
          label('9 NVLink switch trays', front(heightOf('switch', 3)), openSwitchTray(5)),
          label('8 compute trays', front(between('compute', 1, 8)), openTray(4)),
          label('2 power shelves', machine('shelf', 2, 0), select('Power shelf')),
          label('2 battery shelves', machine('battery', 2, 0), select('Battery shelf')),
        ]
      case 'pod':
        return [
          label('Two cooling racks', [-12.2, 22.5, 4.6], select('Heat exchanger')),
          label('Two GPU racks', [0, 22.5, 4.6], { type: 'view', view: 'rack' }),
          label('Two cooling racks', [12.2, 22.5, 4.6], select('Heat exchanger')),
          label('Pump unit', [-9.2, 2.4, 4.4], select('Pump unit')),
          label('162 NVLink cables', [0, heightOf('switch', 2), 5.2], select(CABLES)),
        ]
      case 'rear':
        return [
          label('Hot water manifold', [HALF_GAP + 2.42, 18.6, -4.4], select('Hot water manifold')),
          label('Cable cartridges', [HALF_GAP + 1.5, 13.4, -4.4], select('NVLink cable cartridge 1')),
          label('Rear braces', [HALF_GAP + 1.6, LOW + 3, -4.6], select('Rear braces')),
          label('Power bus bar', [-HALF_GAP, 3.4, -4.7], select('Power bus bar')),
          label('Cold water manifold', [-HALF_GAP - 2.42, 18.6, -4.4], select('Cold water manifold')),
        ]
      case 'xray':
        return [
          label('Rack 1: 36 GPUs', [-HALF_GAP - 1.5, between('compute', 9, 18), -2.4], openTray(12)),
          label('Rack 2: 36 GPUs', [HALF_GAP + 0.95, between('compute', 9, 18), -2.4], openTray(30)),
          label('18 switch chips', [-HALF_GAP - 0.6, between('switch', 1, 9), -2.4], openSwitchTray(5)),
          label('18 switch chips', [HALF_GAP + 0.6, between('switch', 1, 9), -2.4], openSwitchTray(14)),
          label('162 cables, 648 links', [0.6, heightOf('switch', 2), 5], select(CABLES)),
        ]
      case 'tray': {
        const gpu = plates ? top('trayPlates', 'Cold plate, GPU 1') : top('trayInside', 'GPU 1')
        const cpu = plates ? top('trayPlates', 'Cold plate, CPU 1') : top('trayInside', 'Grace CPU 1')
        const network = plates ? at(-1, 0.28, -4.7) : top('trayInside', 'ConnectX-7, card 1')
        const board = 'Power distribution board'
        const drives = 'E1.S drives'
        const module = 'Management module'
        const empty = 'Empty GPU position 1'
        return [
          label('Blackwell GPU', gpu, { type: 'open GPU', gpu: 1 }),
          label('Empty GPU position', top('trayInside', empty), select(empty)),
          label('Grace CPU', cpu, { type: 'open superchip', chip: 1 }),
          label('NVLink connector', top('trayInside', 'NVLink connector 0'), select('NVLink connector 0')),
          label('ConnectX-7', network, select('ConnectX-7, card 0')),
          label('Fan modules', at(-1.5, 0.37, -3.6), select('Fan modules')),
          label(board, at(1.45, 0.25, -2.24), select(board)),
          label(module, top('trayInside', module), select(module)),
          label('Four network ports', at(PORT_X[1], 0.38, -0.5), select('OSFP carrier board')),
          label('Four drives', top('trayInside', drives), select(drives)),
          label('Hot water hose', at(2.08, 0.33, -5.6), select('Hot water hose')),
          label('Cold water hose', at(-2.08, 0.33, -5.6), select('Cold water hose')),
        ]
      }
      case 'chip': {
        const chip = state.gpu
        const empty = `Empty GPU position ${chip}`
        const connector = `NVLink connector ${chip}`
        return [
          label(`GPU ${chip}`, top('trayInside', `GPU ${chip}`), { type: 'open GPU', gpu: chip }),
          label('Empty GPU position', top('trayInside', empty), select(empty)),
          label('Grace CPU, 72 cores', top('trayInside', `Grace CPU ${chip}`), select(`Grace CPU ${chip}`)),
          label('LPDDR5X memory', at(CPU_X[chip] + 0.46, 0.09, -5.5), select(`LPDDR5X, CPU ${chip}`)),
          label('NVLink connector', at(gpuX(CATALINA, chip) - 0.15, 0.3, -7.3), select(connector)),
        ]
      }
      case 'package':
        return packageLabels(CATALINA, state.gpu, at)
      case 'switch': {
        const chips = [1, 2].map((n) => {
          const where = plates
            ? top('switchPlates', `Cold plate, switch chip ${n}`)
            : top('switchInside', `NVLink switch chip ${n}`)
          return label(`Switch chip ${n}`, where, select(`NVLink switch chip ${n}`))
        })
        const cages = 'Front cages and their cables'
        return [
          ...chips,
          label('Cages 1 to 9', at(cageX(3), 0.37, -0.4), select(cages)),
          label('Cages 10 to 18', at(cageX(14), 0.37, -0.4), select(cages)),
          label('Cables to the front cages', at(cageX(16) * 0.94, 0.37, -3), select(cages)),
          label('NVLink connector', top('switchInside', 'NVLink connector 0'), select('NVLink connector 0')),
          label('Power distribution board', at(1.2, 0.14, -4), select('Power distribution board')),
          label('Management board', at(1.6, 0.08, -1.7), select('Management board')),
        ]
      }
    }
  },

  markFault(plan, { fault, target, options }) {
    const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
    const breakPart = (shape: Paint['shape'], n: number) =>
      plan.paint.push({ shape, n, tone: 'broken', amount: 1 })
    const tray = slotOf(CATALINA, 'compute', target.tray)
    const x = tray.x + gpuX(CATALINA, target.gpu)
    const { rack, number } = rackAndNumber(CATALINA, 'switch', target.switchTray)
    const partner = numberIn(CATALINA, 'switch', 3 - rack, number)
    const { flow } = plan
    const middle = (path: Vec3[]): Vec3 => {
      const [a, b] = [path[3], path[4]]
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]]
    }

    switch (fault) {
      case 'trunk': {
        const cage = target.cage - 1
        const path = trunkPath(CATALINA, target.switchTray, cage, partner, cage)
        flow.broken.push(path)
        flow.radius = 0.06
        flow.bend = 0.2
        // The 17 other cables of this switch tray still work.
        for (let other = 0; other < 18; other += 1) {
          if (other !== cage) flow.faint.push(trunkPath(CATALINA, target.switchTray, other, partner, other))
        }
        flow.faintRadius = 0.016
        plan.cableEnds = [target.switchTray, partner].map((switchTray) => ({
          switchTray,
          chip: chipOf(cage),
        }))
        alert(options.hasSpare ? 'Failed cable, a spare takes over' : 'Failed cable, 4 links', middle(path))
        break
      }
      case 'miswire': {
        const cage = target.cage - 1
        const wrong = wrongEnd(target, options.mistake)
        const path = trunkPath(CATALINA, target.switchTray, cage, wrong.switchTray, wrong.cage - 1)
        const right = trunkPath(CATALINA, target.switchTray, cage, partner, cage)
        flow.broken.push(path)
        flow.faint.push(right)
        flow.radius = 0.06
        flow.faintRadius = 0.03
        flow.bend = 0.2
        plan.cableEnds = [
          { switchTray: target.switchTray, chip: chipOf(cage) },
          { switchTray: wrong.switchTray, chip: chipOf(wrong.cage - 1) },
        ]
        alert('Wrong cage', path[path.length - 3])
        plan.labels.push(label('Should end here', right[right.length - 3]))
        break
      }
      case 'link':
        flow.broken.push(linkPath(CATALINA, target.tray, target.gpu, sameRackSwitch(target.tray, 5), 1, 0))
        alert('GPU without NVLink', [x, tray.y + 0.2, -2.4])
        break
      case 'gpu':
        alert('Failed GPU', [x, tray.y + 0.2, -2.4])
        break
      case 'tray':
        breakPart('trayShell', target.tray)
        alert('Failed tray', [tray.x + 2, tray.y + 0.2, TRAY_Z])
        break
      case 'leak':
        if (options.leak !== 'rack') breakPart('trayShell', target.tray)
        alert(
          options.leak === 'rack' ? 'Rack without power' : 'Leaking tray',
          [tray.x + 2, tray.y + 0.2, TRAY_Z],
        )
        break
      case 'switch': {
        const { x: center, y } = slotOf(CATALINA, 'switch', target.switchTray)
        breakPart('switchShell', target.switchTray)
        breakPart('switchChips', target.switchTray)
        alert('Failed switch tray', [center + (rack === 1 ? -2 : 2), y + 0.2, TRAY_Z])
        break
      }
      case 'shelf': {
        const { x: center, y } = slotOf(CATALINA, 'shelf', target.shelf)
        breakPart('shelf', target.shelf)
        alert('Failed power shelf', [center + 2, y + 0.2, TRAY_Z])
        break
      }
    }
    for (const { switchTray, chip } of plan.cableEnds) {
      const parts = [`NVLink switch chip ${chip + 1}`]
      plan.paint.push({ shape: 'switchChips', n: switchTray, parts, tone: 'highlight', amount: 1 })
    }
  },

  showCables({ flow }) {
    for (let switchTray = 1; switchTray <= 9; switchTray += 1) {
      const partner = numberIn(CATALINA, 'switch', 2, switchTray)
      for (let cage = 0; cage < 18; cage += 1) {
        flow.faint.push(trunkPath(CATALINA, switchTray, cage, partner, cage))
      }
    }
    flow.faintRadius = 0.02
    flow.bend = 0.2
  },

  /** The order matches CATALINA_STEPS in facts.ts. */
  addStep(plan, { step, tray, gpu }, at) {
    const { flow } = plan
    const x = gpuX(CATALINA, gpu)
    const cpuX = CPU_X[gpu]
    const cardX = FRONT_END_X[gpu]
    const say = (text: string, where: Vec3) => plan.labels.push(label(text, where))
    const { x: rackX, y } = slotOf(CATALINA, 'compute', tray)
    const twin = { tray: tray > 18 ? tray - 18 : tray + 18, gpu }

    switch (step) {
      case 0: // From the network, through a front-end card, to the Grace CPU.
        flow.main.push([
          at(cardX, 0.12, 1.2),
          at(cardX, 0.12, 0.1),
          at(cardX, 0.5, -0.4),
          at(cardX, 0.52, -3.4),
          at(cpuX, 0.52, -4.4),
          at(cpuX, 0.36, -5.66),
        ])
        say('Prompt in', at(cardX, 0.12, 0.9))
        say('Front-end card', at(cardX, 0.2, -0.3))
        say('Grace CPU', at(cpuX, 0.32, -5.6))
        plan.selected.push({ parts: [`Front-end network card ${gpu}`], amount: 0.62 })
        break
      case 1: // From the CPU to its GPU.
        flow.radius = 0.014
        flow.repeat = 0.5
        flow.main.push([
          at(cpuX, 0.125, -5.7),
          at(cpuX, 0.16, -6.1),
          at(x, 0.16, -6.3),
          at(x, 0.13, -6.66),
        ])
        say('Grace CPU', at(cpuX, 0.11, -5.5))
        say('NVLink-C2C, 900 GB/s', at((cpuX + x) / 2, 0.16, -6.2))
        say('Its own GPU', at(x, 0.11, -6.9))
        break
      case 2:
        showMemory(plan, CATALINA, gpu, at)
        break
      case 3:
        showMath(plan, CATALINA, gpu, at)
        break
      case 4: // From one GPU to the 18 switch chips of its rack.
        flow.radius = 0.0175
        flow.bend = 0.12
        for (let lane = 0; lane < LANES; lane += 1) {
          const switchTray = sameRackSwitch(tray, laneTray(lane))
          flow.main.push(linkPath(CATALINA, tray, gpu, switchTray, laneChip(lane), lane))
        }
        paintGpus(plan, CATALINA, (index) => (index === gpuIndex(CATALINA, tray, gpu) ? 'highlight' : null))
        say('One GPU, 18 links', [rackX + x, y + 0.2, -2.4])
        say('35 partners here', [rackX + gpuX(CATALINA, 0), LOW + 1.5, -2.4])
        say('36 partners over there', [-rackX + gpuX(CATALINA, 1), LOW + 1.5, -2.4])
        break
      case 5: // Through both racks to the GPU in the same place.
        flow.radius = 0.0175
        flow.bend = 0.12
        for (let lane = 0; lane < LANES; lane += 1) {
          flow.main.push(tracePath(CATALINA, { tray, gpu }, twin, lane))
        }
        paintGpus(plan, CATALINA, (index) => {
          const ends = [gpuIndex(CATALINA, tray, gpu), gpuIndex(CATALINA, twin.tray, gpu)]
          return ends.includes(index) ? 'highlight' : null
        })
        say('First switch chip', [rackX - 0.5, heightOf('switch', 8), -2.4])
        say('Cable between the racks', [0, heightOf('switch', 4), 5.1])
        say('Second switch chip', [-rackX + 0.5, heightOf('switch', 8), -2.4])
        break
      case 6: // From the CPU back out to the network.
        flow.main.push([
          at(cpuX, 0.36, -5.66),
          at(cpuX, 0.52, -4.4),
          at(cardX, 0.52, -3.4),
          at(cardX, 0.5, -0.4),
          at(cardX, 0.12, 0.1),
          at(cardX, 0.12, 1.4),
        ])
        say('Grace CPU', at(cpuX, 0.32, -5.6))
        say('Token out', at(cardX, 0.12, 1.1))
        break
    }
  },
}

/** Cages 1 to 9 belong to the first switch chip and 10 to 18 to the second. Both count from 0 here. */
const chipOf = (cage: number) => (cage < 9 ? 0 : 1)

/** The switch tray with this number in the rack of a compute tray. */
function sameRackSwitch(tray: number, number: number) {
  return numberIn(CATALINA, 'switch', rackAndNumber(CATALINA, 'compute', tray).rack, number)
}
