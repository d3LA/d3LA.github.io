// What every step of a journey shows. The steps of one journey share a route, so the light runs on from
// where it was and the camera follows it across the country.
import type { Shot } from '../rack3d/camera'
import { endOf, route, type Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { ALL_CITIES, ALL_CAMPUSES, EAST, HOME_CITY, NORTH, SOUTH, WEST, campusName, campusPlace, cityPlace, entryPlace } from './layout'
import { GENERATOR, HERO_STRETCH, HUT_AT, HUT_SHOT, MAP_SHOT, campusLabel, campusShot, cityShot, entryLabel, shotOf } from './exploreScenes'
import { HOME, JOURNEYS, MOVED, TO_SOUTH } from './journeys'
import { onLand } from './land'
import type { RegionPlan } from './plan'
import { campusNode, entryNode, stretchPath, wayBetween } from './routes'
import type { State } from './state'

const between = (from: number, to: number) => wayBetween(campusNode(from), campusNode(to)).path
const back = (path: Vec3[]) => [...path].reverse()
const north = campusPlace(NORTH)

const inCampus: Vec3[][] = [-1, 1].flatMap((sx) => [-1, 1].map((sz): Vec3[] => [
  [north.x + sx * 38, 6.4, north.z + sz * 34], [north.x, 6.4, north.z + sz * 34], [north.x, 6.4, north.z],
]))
const LONG = between(NORTH, EAST)
const heroPath = stretchPath(HERO_STRETCH, 2.4)
/** The light up to the hut, and from there to the other campus. */
const toHut = ([x, , z]: Vec3) => Math.hypot(x - HUT_AT[0], z - HUT_AT[2])
const hutIndex = heroPath.reduce((best, point, i) => (toHut(point) < toHut(heroPath[best]) ? i : best), 0)
const TO_HUT = LONG.slice(0, hutIndex + 1)
const FROM_HUT = LONG.slice(hutIndex)
const others = [between(EAST, SOUTH), between(NORTH, WEST), between(SOUTH, WEST), between(NORTH, SOUTH)]

const home = cityPlace(HOME_CITY)
const entry = entryPlace(HOME_CITY)
/** From the houses to the entry point. */
const ASK: Vec3[] = [
  onLand(home.x + 36, home.z + 26, 8),
  onLand(home.x + 30, home.z + 46, 3),
  onLand(home.x - 26, home.z + 50, 3),
  onLand(entry.x, entry.z, 5),
]
const HOME_SHOT: Shot = { ...shotOf([...HOME.path, onLand(home.x + 40, home.z, 0)], 70), yaw: 0.3, pitch: 0.6, labelsAbove: true }
const EASTERN: Shot = { ...shotOf([...MOVED.path, ...TO_SOUTH.path], 70), yaw: 0.18, pitch: 0.8, labelsAbove: true }

export function addStep(plan: RegionPlan, { journey, step }: State) {
  const { scene, count } = JOURNEYS[journey].steps[step]
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data } = plan.flows
  plan.dimRest = 0.6
  plan.clearTop = 64
  plan.count = count ?? null

  const light = (cables: Cable[], repeat = 0.008) => {
    Object.assign(data, { cables, repeat })
    return cables
  }
  /** `from` and `arrive` say how much of the route is lit at the start and when the camera arrives. */
  const ride = (from: number, arrive: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
    plan.ride = { via, light: [from, arrive], tail, speed: 0.62 }
  }
  const lit = (...keys: string[]) => {
    plan.lit = new Set(keys)
  }
  const nameCampus = (n: number) => say(campusName(n), campusLabel(n))

  switch (scene) {
    case 'learn':
      plan.shot = campusShot(NORTH)
      lit(`campus ${NORTH}`)
      light(route([inCampus]), 0.03)
      ride(0, 0.5, 1.6)
      nameCampus(NORTH)
      break
    case 'leave': {
      plan.shot = { ...shotOf([[north.x - 80, 0, north.z - 80], ...TO_HUT], 24), yaw: 0.36, pitch: 0.6, labelsAbove: true }
      lit(`campus ${NORTH}`, 'route')
      const cables = light(route([inCampus, [TO_HUT]]), 0.016)
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.7, 1)
      nameCampus(NORTH)
      say('First huts', TO_HUT[Math.floor(TO_HUT.length * 0.7)])
      break
    }
    case 'hut': {
      plan.shot = HUT_SHOT
      Object.assign(data, { radius: 0.12, swell: 0.001 })
      light(route([[TO_HUT], [FROM_HUT.slice(0, 5)]]), 0.05)
      plan.joins = 0.62
      ride(0.62, 0.9, 0.6)
      const [x, y, z] = HUT_AT
      say('Amplifiers inside', [x - 1, y + 3.4, z])
      say('Its own generators', GENERATOR)
      break
    }
    case 'cross': {
      plan.shot = { ...shotOf(LONG, 80), yaw: 0.2, pitch: 0.74, labelsAbove: true }
      lit(`campus ${NORTH}`, `campus ${EAST}`, 'route 2', 'route 3', 'city')
      const cables = light(route([[TO_HUT], [FROM_HUT]]))
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.92, 1)
      plan.arrivals.set(`campus ${EAST}`, 0.98)
      nameCampus(NORTH)
      nameCampus(EAST)
      say('City by the lakes', entryLabel(4))
      break
    }
    case 'merge': {
      plan.shot = MAP_SHOT
      const cables = light(route([[LONG], others]))
      const before = endOf(cables, 1)
      plan.joins = before
      lit('campus', 'route')
      ride(before, before + 0.3, 2.6)
      for (const n of [WEST, SOUTH]) plan.arrivals.set(`campus ${n}`, 0.96)
      ALL_CAMPUSES.forEach(nameCampus)
      break
    }
    case 'back':
      plan.shot = { ...MAP_SHOT, yaw: -0.2 }
      lit('campus', 'route')
      light(route([[...others.map(back), back(LONG)]]), 0.004)
      ride(0, 0.4, 2.4)
      ALL_CAMPUSES.forEach(nameCampus)
      break

    case 'ask':
      plan.shot = cityShot(HOME_CITY)
      lit(`city ${HOME_CITY}`, `entry ${HOME_CITY}`)
      Object.assign(data, { radius: 0.25, swell: 0.0016 })
      light(route([[ASK]]), 0.03)
      ride(0, 0.7, 1)
      plan.arrivals.set(`entry ${HOME_CITY}`, 0.96)
      say('Somebody asks here', ASK[0])
      say('Entry point', entryLabel(HOME_CITY))
      break
    case 'near': {
      plan.shot = HOME_SHOT
      lit(`city ${HOME_CITY}`, `entry ${HOME_CITY}`, `campus ${EAST}`, 'route 10')
      const cables = light(route([[ASK], [HOME.path]]), 0.016)
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.9, 0.9)
      plan.paint.push({ key: `campus ${EAST}`, parts: /./, tone: 'slower', amount: 0.75 })
      say('City on the east coast', [home.x, 34, home.z])
      say('Campus East is full', campusLabel(EAST))
      break
    }
    case 'choose':
      plan.shot = EASTERN
      lit('campus', `city ${HOME_CITY}`, `entry ${HOME_CITY}`, ...[...MOVED.stretches, ...TO_SOUTH.stretches].map((n) => `route ${n}`))
      light(route([[HOME.path]]))
      ride(1, 1, 0)
      plan.paint.push({ key: `campus ${EAST}`, parts: /./, tone: 'slower', amount: 0.75 })
      say('Full', campusLabel(EAST))
      say('Closer', campusLabel(SOUTH))
      say('Knows the conversation', campusLabel(NORTH))
      break
    case 'travel': {
      plan.shot = EASTERN
      lit(`campus ${NORTH}`, `campus ${EAST}`, `city ${HOME_CITY}`, `entry ${HOME_CITY}`, ...MOVED.stretches.map((n) => `route ${n}`))
      const cables = light(route([[HOME.path], [MOVED.path.slice(HOME.path.length - 1)]]))
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.86, 1.2)
      plan.arrivals.set(`campus ${NORTH}`, 0.98)
      nameCampus(NORTH)
      say('City on the east coast', [home.x, 34, home.z])
      break
    }
    case 'reply':
      plan.shot = { ...EASTERN, yaw: -0.1 }
      lit(`campus ${NORTH}`, `city ${HOME_CITY}`, `entry ${HOME_CITY}`, ...MOVED.stretches.map((n) => `route ${n}`))
      light(route([[back(MOVED.path)], [back(ASK)]]), 0.02)
      ride(0, 0.7, 1.6)
      plan.arrivals.set(`city ${HOME_CITY}`, 0.96)
      nameCampus(NORTH)
      say('The answer arrives', [home.x, 34, home.z])
      break

    case 'finished':
      plan.shot = campusShot(NORTH)
      lit(`campus ${NORTH}`)
      light(route([inCampus]), 0.03)
      ride(0, 0.5, 1.6)
      say('The new model', campusLabel(NORTH))
      break
    case 'first': {
      const way = between(NORTH, SOUTH)
      plan.shot = { ...shotOf(way, 90), yaw: 0.3, pitch: 0.74, labelsAbove: true }
      lit(`campus ${NORTH}`, `campus ${SOUTH}`, 'route 9')
      const cables = light(route([inCampus, [way]]), 0.016)
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.86, 1.2)
      plan.arrivals.set(`campus ${SOUTH}`, 0.98)
      nameCampus(NORTH)
      say('Campus South starts first', campusLabel(SOUTH))
      break
    }
    case 'all': {
      plan.shot = MAP_SHOT
      lit('campus', 'route', 'city', 'entry')
      const cables = light(route([[between(NORTH, WEST), LONG], ALL_CITIES.map((n) => nearestWay(n))]))
      const before = endOf(cables, 1)
      ride(0, 0.4, 2.8)
      for (const n of [WEST, EAST]) plan.arrivals.set(`campus ${n}`, before - 0.01)
      for (const n of ALL_CITIES) plan.arrivals.set(`city ${n}`, 0.95)
      ALL_CAMPUSES.forEach(nameCampus)
      break
    }
  }
}

/** From the closest campus to a city. */
export const nearestWay = (n: number) =>
  back(ALL_CAMPUSES.map((other) => wayBetween(entryNode(n), campusNode(other))).sort((a, b) => a.km - b.km)[0].path)
