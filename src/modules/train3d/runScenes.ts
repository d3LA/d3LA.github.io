// What Run it and Break something show.
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { ALL_GPUS, COPIES, GPUS_PER_COPY, HERO, OPEN_STAGE, RACK, STAGES, SWITCH_Y, gpuAt, numbersTo, rackOf, rackX } from './layout'
import { arrivalsLast } from './journeyScenes'
import { hoursBetween, idleShare, whole } from './numbers'
import { COPY_SHOT, LINE, TOP, back, doorOf, gpuPathsOf, hero, openPlace, serverShot } from './paths'
import type { TrainPlan } from './plan'
import { addSiteFault } from './site/scenes'
import { BOTH_SHOT, FROM_US, JOB_SHOT, TOGETHER, TO_STORAGE, overBuilding } from './site/paths'
import type { State } from './state'
import { time } from './systems'

const OVER_HERO: Vec3 = [hero.x, TOP + 2, hero.z]

export function addSystem(plan: TrainPlan, state: State) {
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data } = plan.flows
  plan.shot = JOB_SHOT
  switch (state.system) {
    case 'waiting': {
      const idle = idleShare(state.texts, state.rounds)
      plan.shot = COPY_SHOT
      plan.lit = new Set(['hero'])
      // More pieces of work run closer together on the line.
      Object.assign(data, { cables: route(LINE), repeat: Math.min(0.09, 0.0025 * state.texts * state.rounds) })
      plan.ride = { via: [], light: [0, 0.5], tail: 1.4, speed: 0.8 }
      plan.paint.push({ key: 'server', tone: 'slower', amount: Math.min(0.8, idle / 70), parts: /Server/ })
      say('First server', doorOf(1))
      say('Last server', doorOf(STAGES))
      break
    }
    case 'saving':
      plan.view.store = true
      plan.shot = BOTH_SHOT
      Object.assign(data, { cables: route(TO_STORAGE), radius: 1, repeat: 0.012 })
      plan.ride = { via: [], light: [0, 0.45], tail: 1.8, speed: 0.8 }
      say('Training', overBuilding(1))
      say('Storage', overBuilding(2))
      break
    case 'size': {
      const copies = Math.min(COPIES, state.gpus / GPUS_PER_COPY)
      const rooms = state.gpus / ALL_GPUS
      // A small job takes the rows closest to ours, in the first hall.
      const used = copies < COPIES ? numbersTo(HERO).slice(-copies) : numbersTo(COPIES)
      if (rooms < 1) plan.lit = new Set(used.flatMap((n) => (n === HERO ? ['hero'] : [`copy ${n}`])))
      for (const n of used) plan.paint.push({ key: n === HERO ? 'hero 1' : `copy ${n}`, tone: 'highlight', amount: 0.45 })
      if (used.includes(HERO)) plan.paint.push({ key: 'server', tone: 'highlight', amount: 0.45, parts: /Server/ })
      say(`A stop about every ${time(hoursBetween(state.gpus))}`, OVER_HERO)
      if (rooms > 1) say(`${whole(rooms)} times as many GPUs as here`, [hero.x + 600, TOP + 2, -900])
      break
    }
  }
}

export function addFault(plan: TrainPlan, { fault }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data, power, broken } = plan.flows
  const open = `server ${OPEN_STAGE}`
  const [sx, sy, sz] = openPlace(OPEN_STAGE)
  const [gx, gy, gz] = gpuAt(6)
  const overGpu: Vec3 = [sx + gx, sy + gy, sz + gz]
  const everybodyWaits = (amount: number) => {
    plan.paint.push({ key: 'copy', tone: 'slower', amount })
    plan.paint.push({ key: 'server', tone: 'slower', amount, parts: /Server/ })
  }
  const openServer = () => {
    plan.open.set(OPEN_STAGE, 'gpus')
    plan.shot = serverShot(OPEN_STAGE)
    everybodyWaits(0.18)
    plan.paint.push({ key: open, tone: 'slower', amount: 0, parts: /Server/ })
    plan.paint.push({ key: open, tone: 'slower', amount: 0.3, parts: /^GPU / })
  }
  plan.shot = JOB_SHOT
  if (addSiteFault(plan, fault)) return
  switch (fault) {
    case 'slow': {
      openServer()
      const paths = gpuPathsOf(OPEN_STAGE)
      Object.assign(data, { cables: route([paths, paths.map(back)]), radius: 0.02, repeat: 0.35, swell: 0, bend: 0.12 })
      plan.ride = { via: [], light: [0, 0.4], tail: 1.6, speed: 0.8 }
      plan.paint.push({ key: open, tone: 'slower', amount: 0.95, parts: /^GPU 6$/ })
      alert('This GPU is slow', overGpu)
      break
    }
    case 'dead':
      openServer()
      plan.paint.push({ key: open, tone: 'broken', amount: 0.9, parts: /^GPU 6$/ })
      alert('This GPU has failed', overGpu)
      break
    case 'wrong':
      plan.paint.push({ key: 'hero 1', tone: 'broken', amount: 0.75 })
      Object.assign(broken, { cables: route(FROM_US), radius: 0.8 })
      plan.paint.push({ key: 'copy', tone: 'broken', amount: 0.3 })
      plan.arrivals = arrivalsLast(broken.cables)
      plan.ride = { via: [], light: [0, 0.35], tail: 2.4, speed: 0.8 }
      alert('One wrong number starts here', OVER_HERO)
      say('It ends up in every copy', [hero.x + 620, TOP + 2, -900])
      break
    case 'cable': {
      const rack = rackOf(OPEN_STAGE)
      plan.shot = COPY_SHOT
      plan.lit = new Set(['hero'])
      plan.paint.push({ key: 'hero 1', tone: 'broken', amount: 0.95, parts: new RegExp(`^Switch ${rack}$`) })
      for (const stage of [OPEN_STAGE - 1, OPEN_STAGE]) plan.paint.push({ key: `server ${stage}`, tone: 'slower', amount: 0.6 })
      // The light gets as far as the server before the broken rack.
      Object.assign(data, { cables: route(LINE.slice(0, OPEN_STAGE - 3)), repeat: 0.06 })
      plan.ride = { via: [], light: [0, 0.5], tail: 1.4, speed: 0.8 }
      alert('The switch has failed', [hero.x + rackX(rack), SWITCH_Y + 0.9, hero.z + RACK.depth / 2])
      say('Nobody can reach these two', doorOf(OPEN_STAGE - 1))
      break
    }
    case 'storage':
      plan.view.store = true
      plan.shot = BOTH_SHOT
      plan.paint.push({ key: 'plain 1', tone: 'slower', amount: 0.7 })
      Object.assign(power, { cables: route(TO_STORAGE), radius: 1, repeat: 0.012 })
      plan.ride = { via: [], light: [0, 0.45], tail: 2.6, speed: 0.8 }
      alert('Storage is slow', overBuilding(2))
      break
    case 'pause':
      plan.paint.push({ key: 'hero 1', tone: 'slower', amount: 0.3 })
      everybodyWaits(0.3)
      Object.assign(data, { cables: route(TOGETHER), radius: 0.8 })
      plan.ride = { via: [], light: [0, 0.45], tail: 1.8, speed: 0.8 }
      say('All GPUs wait at the same moment', OVER_HERO)
      break
  }
}
