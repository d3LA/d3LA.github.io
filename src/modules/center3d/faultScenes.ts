// What the drawing shows when something breaks.
import { around } from '../rack3d/camera'
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { BUILDING_SHOT, SITE_SHOT } from './exploreScenes'
import {
  COOLERS,
  GENERATORS,
  PLANT,
  SPINE,
  blockOf,
  blockPlace,
  blocksOf,
  generatorPlace,
  hallOf,
  hallPlace,
  switchgearX,
  unitsOf,
} from './layout'
import {
  back,
  carrierPath,
  coreFeed,
  coreToUnit,
  entranceToCore,
  generatorToBus,
  gridToTransformer,
  inBlock,
  leafToSpine,
  loopPath,
  partnerOf,
  plume,
  pumpToPlant,
} from './paths'
import type { CenterPlan } from './plan'
import { PUMP_X, PUMP_Z } from './shapes/block'
import { SPINE_RACK } from './shapes/building'
import { HERO, type State } from './state'
import { water } from './systemScenes'

const FOUR = [1, 2, 3, 4]
const BLOCK = blockOf(HERO)

/** A loop with all its blocks, from its usual end. */
const wholeLoop = (hall: number) => {
  const { out, along } = loopPath(hall)
  return [...out, ...along.slice(1)]
}
/** The loop from its other end. */
const otherWay = (hall: number) => {
  const { along, home } = loopPath(hall)
  return [...back(home), ...back(along).slice(1)]
}

export function addFault(plan: CenterPlan, { fault, target }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const lose = (key: string, parts?: RegExp) => plan.paint.push({ key, parts, tone: 'broken', amount: 0.85 })
  const slow = (key: string, parts?: RegExp) => plan.paint.push({ key, parts, tone: 'slower', amount: 0.6 })
  const { data, power, hot, broken } = plan.flows
  const show = (...keys: string[]) => {
    plan.lit = new Set(['building', 'inside', ...keys])
  }
  plan.dimRest = 0.7
  plan.ride = { via: [], light: [0, 0.4], tail: 1.8, speed: 0.8 }
  broken.repeat = 0
  broken.swell = 0.0014

  switch (fault) {
    case 'grid':
      plan.shot = SITE_SHOT
      show('switchgear', 'generators', 'spine', 'unit', 'substation')
      lose('unit')
      broken.cables = route([FOUR.map((n) => gridToTransformer(n))])
      power.cables = route([[1, 3, 8, 10].map(generatorToBus), [coreFeed(2), coreFeed(3)]])
      alert('No power from the grid', [39, 28, -340])
      say('Generators run', [47, 5, -194])
      say('Network core stays up', [0, 5, 50])
      alert('GPU halls stop', [hallPlace(4).x, 4, hallPlace(4).z])
      break
    case 'switchgear': {
      const hall = target + 1
      const helper = partnerOf(hall)
      plan.shot = { ...BUILDING_SHOT, low: [-206, 0, -222], pitch: 0.8 }
      show('switchgear', 'block', ...unitsOf(hall).map((unit) => `unit ${unit}`))
      lose('switchgear', new RegExp(`Main switchgear ${hall}$`))
      slow('switchgear', new RegExp(`Main switchgear ${helper}$`))
      broken.cables = route([[loopPath(hall).out]])
      power.cables = route([[otherWay(hall), wholeLoop(helper)]])
      alert(`Switchgear ${hall} failed`, [switchgearX(hall), 6, -200])
      say(`Switchgear ${helper} takes over`, [switchgearX(helper), 6, -182])
      say(`Hall ${hall}`, [hallPlace(hall).x, 4, hallPlace(hall).z])
      break
    }
    case 'cable': {
      const hall = target + 1
      const { x, z } = hallPlace(hall)
      const { out, along, home } = loopPath(hall)
      const [first, corner, next, last] = along
      const cut: Vec3 = [corner[0], corner[1], (corner[2] + next[2]) / 2]
      const gap = (from: Vec3): Vec3 => [cut[0], cut[1], cut[2] + Math.sign(from[2] - cut[2]) * 16]
      plan.shot = {
        low: [Math.min(x - 82, -20), 0, -212],
        high: [Math.max(x + 90, 20), 10, z + 50],
        yaw: x > 0 ? 0.34 : -0.34,
        pitch: 0.82,
        labelsAbove: true,
      }
      show('switchgear', ...blocksOf(hall).map((n) => `block ${n}`), ...unitsOf(hall).map((unit) => `unit ${unit}`))
      broken.cables = route([[[gap(corner), cut, gap(next)]]])
      power.cables = route([[[...out, corner, gap(corner)], [...back(home), next, gap(next)]]])
      alert('Cable cut', cut)
      say('Three blocks from this side', [(first[0] + corner[0]) / 2, 2, corner[2]])
      say('Three blocks from the other', [(last[0] + next[0]) / 2, 2, next[2]])
      break
    }
    case 'generator': {
      const failed = [4, 7, 2].slice(0, target + 1)
      const running = Array.from({ length: GENERATORS }, (_, i) => i + 1).filter((n) => !failed.includes(n))
      plan.shot = { low: [-72, 0, -238], high: [72, 10, SPINE.north + 30], yaw: 0.36, pitch: 0.6, labelsAbove: true }
      show('generators', 'switchgear', 'spine')
      for (const n of failed) lose('generators', new RegExp(`Generator ${n}$`))
      power.cables = route([running.map(generatorToBus), [coreFeed(2), coreFeed(3)]])
      for (const n of failed) alert('Did not start', [generatorPlace(n).x, 6, generatorPlace(n).z])
      say('Main switchgear', [0, 9, -194])
      say('To the network core', [0, 5, -96])
      break
    }
    case 'coolant': {
      const { x, z } = blockPlace(BLOCK)
      const pumps = PUMP_X.map((_, i) => i)
      plan.shot = { ...around([x, 0, z - 27], [20, 5, 9]), yaw: 0.36, pitch: 0.5, labelsAbove: true }
      plan.nearUnit = HERO
      show(`block ${BLOCK}`, ...unitsOf(hallOf(HERO)).filter((unit) => blockOf(unit) === BLOCK).map((unit) => `unit ${unit}`))
      lose(`block ${BLOCK}`, new RegExp(`Coolant unit ${target + 1}$`))
      for (const i of pumps) if (i !== target) slow(`block ${BLOCK}`, new RegExp(`Coolant unit ${i + 1}$`))
      hot.cables = route([pumps.filter((i) => i !== target).map((i) => pumpToPlant(BLOCK, i))])
      hot.repeat = 0.08
      alert('Stopped', inBlock(BLOCK, [PUMP_X[target], 2.8, PUMP_Z]))
      const next = target > 2 ? target - 2 : target + 2
      say('Takes over', inBlock(BLOCK, [PUMP_X[next], 2.8, PUMP_Z]))
      break
    }
    case 'heatwave': {
      plan.shot = { ...SITE_SHOT, low: [-296, 0, -334], high: [296, 12, 120] }
      show('plant', 'coolers', 'bridges', 'block')
      for (const n of [1, 2]) slow(`plant ${n}`, /Chillers/)
      for (const n of [1, 2]) plan.paint.push({ key: `coolers ${n}`, tone: 'slower', amount: 0.3 })
      const air = [-1, 1].flatMap((side) => [0, 2].flatMap((column) => [4, 10, 16].map((row) => plume(side, column, row))))
      hot.cables = route([...water(false), air])
      hot.swell = 0.001
      say('Chillers run', [PLANT.x, PLANT.height, 0])
      say('Dry coolers at their limit', [COOLERS.x, 6, -240])
      break
    }
    case 'spine': {
      plan.shot = { low: [-60, 0, -34], high: [60, 8, 34], yaw: 0.34, pitch: 0.66, labelsAbove: true }
      show('spine', 'unit')
      lose('spine', /Spine switch rack/)
      const units = FOUR.flatMap((hall) => unitsOf(hall).filter((unit) => unit % 3 === 2))
      data.cables = route([units.map((unit) => leafToSpine(unit, unit % 3))])
      data.repeat = 0.04
      alert('Spine switch stopped', SPINE_RACK)
      say('The others take its share', [-12, 3, -9])
      break
    }
    case 'carrier': {
      const cut = target ? 2 : 1
      const open = target ? 1 : 2
      plan.shot = { low: [-240, 0, -190], high: [240, 10, 250], yaw: 0.3, pitch: 0.86, labelsAbove: true }
      show('entrance', 'spine', ...FOUR.map((hall) => `unit ${unitsOf(hall)[7]}`))
      broken.cables = route([[carrierPath(cut)]])
      data.cables = route([
        [carrierPath(open)],
        [entranceToCore(open)],
        FOUR.map((hall) => coreToUnit(open, unitsOf(hall)[7])),
      ])
      alert('Fiber cut', cut === 1 ? [-216, 1, -80] : [130, 1, 239])
      say('The other path works', open === 1 ? [-216, 1, -80] : [130, 1, 239])
      say('Both entrances', [open === 1 ? -33 : 33, 4, open === 1 ? -28 : 28])
      break
    }
  }
}
