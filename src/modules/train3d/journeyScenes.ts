// What every step of a journey shows: where the camera goes, where light runs and what stands out.
import type { Shot } from '../rack3d/camera'
import { endOf, route, type Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { JOURNEYS } from './journeys'
import { ALL_STAGES, OPEN_STAGE, gpuAt, nvSwitchAt } from './layout'
import { COPY_SHOT, LINE, TOP, back, doorOf, gpuPathsOf, hero, openPlace, serverShot } from './paths'
import type { TrainPlan } from './plan'
import { addSiteStep } from './site/scenes'
import { APART, BOTH_SHOT, FROM_STORAGE, FROM_US, JOB_SHOT, TOGETHER, arrivalsApart, overBuilding } from './site/paths'
import type { State } from './state'

const [sx, sy, sz] = openPlace(OPEN_STAGE)
const gpuPaths = gpuPathsOf(OPEN_STAGE)
const overGpu: Vec3 = [sx + gpuAt(6)[0], sy + gpuAt(6)[1], sz + gpuAt(6)[2]]

/** The light reaches the copies on the last lanes of the route. */
export const arrivalsLast = (cables: Cable[]) => {
  const stages = new Set(cables.map(({ span }) => span[1])).size
  return arrivalsApart(endOf(cables, stages - 2), endOf(cables, stages - 1))
}

export function addStep(plan: TrainPlan, { journey, step }: State) {
  const { scene, count } = JOURNEYS[journey].steps[step]
  plan.shot = JOB_SHOT
  plan.clearTop = 64
  plan.count = count ?? null
  if (addSiteStep(plan, scene)) return
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data, power } = plan.flows
  const light = (cables: Cable[], radius: number, repeat: number, flow = data) => {
    Object.assign(flow, { cables, radius, repeat })
    return cables
  }
  /** `from` and `arrive` say how much of the route is lit at the start and when the camera arrives. */
  const ride = (from: number, arrive: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
    plan.ride = { via, light: [from, arrive], tail, speed: 0.62 }
  }
  const lit = (...keys: string[]) => {
    plan.lit = new Set(keys)
  }
  const paint = (key: string, tone: 'broken' | 'slower' | 'highlight', amount: number, parts?: RegExp) =>
    plan.paint.push({ key, tone, amount, parts })
  const openServer = () => {
    plan.open.set(OPEN_STAGE, 'gpus')
    plan.shot = serverShot(OPEN_STAGE)
    lit(`server ${OPEN_STAGE}`)
  }
  const showCopy = () => {
    plan.shot = COPY_SHOT
    lit('hero')
  }
  const nameEnds = () => {
    say('Server 1', doorOf(1))
    say('Server 16', doorOf(16))
  }
  const names = (text: string) => say(text, [hero.x, TOP + 2, hero.z])
  /** Every server reacts when the light reaches it. */
  const arriveAlong = (cables: Cable[], stages: number[]) =>
    stages.forEach((stage, i) => plan.arrivals.set(`server ${stage}`, i ? endOf(cables, i) : 0))

  switch (scene) {
    case 'read':
      light(route(APART), 0.8, 0.02)
      ride(0, 0.5, 1.8)
      names('We follow this copy')
      paint('hero 1', 'highlight', 0.5)
      break
    case 'team':
      openServer()
      light(route([gpuPaths, gpuPaths.map(back)]), 0.02, 0.35)
      ride(0, 0.4, 2)
      say('NVLink switches', [sx + nvSwitchAt(1)[0], sy + nvSwitchAt(1)[1], sz + nvSwitchAt(1)[2]])
      break
    case 'line': {
      showCopy()
      paint('server', 'highlight', 0.45, /Server/)
      arriveAlong(light(route(LINE), 0.3, 0.06), ALL_STAGES)
      ride(0, 0.35, 2.6)
      nameEnds()
      break
    }
    case 'back': {
      showCopy()
      const cables = light(route([...LINE].reverse().map((stage) => stage.map(back))), 0.3, 0.06, power)
      arriveAlong(cables, [...ALL_STAGES].reverse())
      ride(0, 0.2, 2.6)
      nameEnds()
      say('Orange runs back', doorOf(9))
      break
    }
    case 'agree':
      light(route(TOGETHER), 0.8, 0.02)
      ride(0, 0.45, 2.2)
      names('Our copy')
      break
    case 'improve':
      paint('copy', 'highlight', 0.55)
      paint('hero 1', 'highlight', 0.55)
      paint('server', 'highlight', 0.55, /Server/)
      names('Our copy')
      break
    case 'works':
      light(route([...LINE, ...[...LINE].reverse().map((stage) => stage.map(back))]), 0.3, 0.06)
      showCopy()
      break
    case 'fails':
      openServer()
      paint(`server ${OPEN_STAGE}`, 'broken', 0.9, /^GPU 6$/)
      paint(`server ${OPEN_STAGE}`, 'slower', 0.45, /^GPU [^6]$/)
      say('Failed GPU', overGpu)
      break
    case 'waits':
      // The failed GPU keeps its mark until the camera is far away. Then its whole copy shows where it started.
      plan.open.set(OPEN_STAGE, 'gpus')
      paint(`server ${OPEN_STAGE}`, 'broken', 0.9, /^GPU 6$/)
      paint(`server ${OPEN_STAGE}`, 'slower', 0.45, /^GPU [^6]$/)
      paint('hero 1', 'broken', 0.6)
      paint('copy', 'slower', 0.32)
      plan.arrivals = arrivalsLast(light(route(FROM_US), 0.8, 0.02, power))
      plan.arrivals.set('hero 1', 0.1)
      ride(0, 0.3, 2.6)
      names('It started here')
      break
    case 'stops':
      showCopy()
      paint(`server ${OPEN_STAGE}`, 'broken', 0.7)
      say('No sign of life', doorOf(OPEN_STAGE))
      break
    case 'loads':
      plan.view.store = true
      plan.shot = BOTH_SHOT
      light(route(FROM_STORAGE), 1, 0.012)
      ride(0, 0.4, 2.6)
      say('Storage', overBuilding(2))
      names('A healthy server took over')
      break
    case 'again':
      light(route(TOGETHER), 0.8, 0.02)
      ride(0, 0.4, 2)
      break
    case 'late':
      paint('copy', 'slower', 0.28)
      paint('hero 1', 'slower', 0.28)
      paint('server', 'slower', 0.28, /Server/)
      break
    case 'copy':
      light(route(TOGETHER), 0.8, 0.02)
      ride(0, 0.4, 2)
      paint('hero 1', 'slower', 0.8)
      names('This copy is last')
      break
    case 'server':
      showCopy()
      paint(`server ${OPEN_STAGE}`, 'slower', 0.7)
      say('This server is last', doorOf(OPEN_STAGE))
      break
    case 'gpu':
      openServer()
      light(route([gpuPaths, gpuPaths.map(back)]), 0.02, 0.35)
      ride(0, 0.4, 2)
      paint(`server ${OPEN_STAGE}`, 'slower', 0.9, /^GPU 6$/)
      say('The slow GPU', overGpu)
      break
  }
}
