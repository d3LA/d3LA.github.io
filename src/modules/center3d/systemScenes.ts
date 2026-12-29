// What Run the site shows for each system.
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { BUILDING_SHOT, SITE_SHOT } from './exploreScenes'
import { COOLERS, HALLS, PLANT, blocksOf, hallPlace, unitsOf } from './layout'
import { needsChillers } from './numbers'
import {
  back,
  batteryToBus,
  coreFeed,
  gridToTransformer,
  loopPath,
  plume,
  pumpToPlant,
  throughPlant,
  toCooler,
  transformerToSwitchgear,
} from './paths'
import type { CenterPlan } from './plan'
import type { State } from './state'

const four = [1, 2, 3, 4]
export const allLoops = () => four.map((hall) => [...loopPath(hall).out, ...loopPath(hall).along.slice(1)])
/** Water from every block to the plant on its side and on to the dry coolers, or back. */
export function water(isCold: boolean): Vec3[][][] {
  const blocks = four.flatMap((hall) => blocksOf(hall).map((block) => pumpToPlant(block, 2, isCold)))
  const plants = [-1, 1].flatMap((side) => [-1, 1].map((end) => throughPlant(side, end, isCold)))
  const coolers = [-1, 1].flatMap((side) =>
    [0, 1, 2, 3].flatMap((column) => [3, 9, 15].map((row) => toCooler(side, column, row + column, isCold))),
  )
  return isCold ? [coolers.map(back), plants.map(back), blocks.map(back)] : [blocks, plants, coolers]
}

export function addSystem(plan: CenterPlan, { system, outdoor, hasBattery }: State) {
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { power, cold, hot } = plan.flows
  plan.dimRest = 0.7
  switch (system) {
    case 'power': {
      plan.shot = SITE_SHOT
      plan.lit = new Set(['substation', 'switchgear', 'block', 'unit', 'inside', 'building', 'spine'])
      power.repeat = 0.02
      power.cables = route([
        four.map((n) => gridToTransformer(n)),
        four.map(transformerToSwitchgear),
        [...allLoops(), coreFeed(2), coreFeed(3)],
      ])
      plan.ride = { via: [], light: [0, 0.35], tail: 2.4, speed: 0.7 }
      say('230 kV from the grid', [39, 28, -360])
      say('Main switchgear', [0, 9, -194])
      for (const hall of [1, 4]) say(`Hall ${hall}, 60 MW`, [hallPlace(hall).x, 4, hallPlace(hall).z])
      say('Network core, 23 MW', [0, 5, 50])
      break
    }
    case 'cooling': {
      const isHelped = needsChillers(outdoor)
      plan.shot = { ...SITE_SHOT, low: [-296, 0, -334], high: [296, 12, 120] }
      plan.lit = new Set(['plant', 'coolers', 'bridges', 'block', 'inside', 'building'])
      const stages = water(false)
      const air = [-1, 1].flatMap((side) => [0, 2].flatMap((column) => [4, 10, 16].map((row) => plume(side, column, row))))
      hot.repeat = cold.repeat = 0.02
      hot.cables = route([...stages, air])
      cold.cables = route(water(true))
      hot.swell = cold.swell = 0.001
      if (isHelped) {
        for (const n of [1, 2]) plan.paint.push({ key: `plant ${n}`, parts: /Chillers/, tone: 'slower', amount: 0.75 })
      }
      plan.ride = { via: [], light: [0, 0.4], tail: 2, speed: 0.7 }
      say(isHelped ? 'Chillers help' : 'Chillers rest', [PLANT.x, PLANT.height, 0])
      say('Dry coolers', [COOLERS.x, 6, -240])
      say('Warm water out', [-211, 6, 25])
      break
    }
    case 'swings': {
      plan.shot = { ...BUILDING_SHOT, low: [-206, 0, -226], pitch: 0.7 }
      plan.lit = new Set(['switchgear', 'battery', 'unit', 'inside', 'building', 'spine'])
      power.repeat = 0.025
      power.cables = route([
        hasBattery ? [-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((column) => batteryToBus(side, column))) : four.map(transformerToSwitchgear),
        allLoops(),
      ])
      if (hasBattery) plan.paint.push({ key: 'battery', tone: 'highlight', amount: 0.55 })
      plan.ride = { via: [], light: [0, 0.4], tail: 1.6, speed: 0.7 }
      say(hasBattery ? 'Batteries at work' : 'Batteries off', [-96, 4, -194])
      for (let hall = 1; hall <= HALLS; hall += 1) say(`Hall ${hall}`, [hallPlace(hall).x, 4, hallPlace(hall).z])
      break
    }
  }
  void unitsOf
}
