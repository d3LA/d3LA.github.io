// What the drawing shows when something breaks.
import { around } from '../rack3d/camera'
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { HERO_STRETCH, HUT_AT, MAP_SHOT, campusLabel, entryLabel, shotOf } from './exploreScenes'
import { NEXT_CITY, cutOf } from './faults'
import { ALL_CAMPUSES, ALL_CITIES, EAST, HOME_CITY, campusName, campusPlace, cityPlace } from './layout'
import type { RegionPlan } from './plan'
import { LONG_ROUTES, campusNode, entryNode, stretchPath, wayBetween } from './routes'
import type { State } from './state'

/** Every long route that does not touch these campuses. */
const waysWithout = (n: number) =>
  LONG_ROUTES.filter(({ ends }) => !ends.includes(n)).map(({ ends }) => wayBetween(campusNode(ends[0]), campusNode(ends[1])).path)

export function addFault(plan: RegionPlan, { fault, target }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data, broken } = plan.flows
  plan.shot = MAP_SHOT
  plan.dimRest = 0.6
  plan.ride = { via: [], light: [0, 0.4], tail: 1.8, speed: 0.8 }
  broken.repeat = 0
  broken.swell = 0.0016
  const n = target + 1

  switch (fault) {
    case 'campus':
      plan.paint.push({ key: `campus ${n}`, parts: /./, tone: 'broken', amount: 0.85 })
      data.cables = route([waysWithout(n)])
      alert(`${campusName(n)} is dark`, campusLabel(n))
      for (const other of ALL_CAMPUSES) if (other !== n) say(campusName(other), campusLabel(other))
      break
    case 'slow':
      plan.paint.push({ key: `campus ${n}`, parts: /./, tone: 'slower', amount: 0.75 })
      data.cables = route([LONG_ROUTES.map(({ ends }) => wayBetween(campusNode(ends[0]), campusNode(ends[1])).path)])
      alert(`${campusName(n)} is slower`, campusLabel(n))
      for (const other of ALL_CAMPUSES) if (other !== n) say('Full speed', campusLabel(other))
      break
    case 'cut': {
      const { ends, closed, around: detour } = cutOf(target)
      const path = stretchPath(closed, 2.4)
      const middle = Math.floor(path.length / 2)
      plan.shot = { ...MAP_SHOT, ...shotOf([...detour.path, ...path], 70) }
      plan.lit = new Set([...ends.map((end) => `campus ${end}`), `route ${closed}`, ...detour.stretches.map((stretch) => `route ${stretch}`)])
      broken.cables = route([[path.slice(0, middle), path.slice(middle + 2).reverse()]])
      data.cables = route([[detour.path]])
      alert('Cut here', [path[middle][0], path[middle][1] + 4, path[middle][2]])
      for (const end of ends) say(campusName(end), campusLabel(end))
      break
    }
    case 'hut': {
      const path = stretchPath(HERO_STRETCH, 2.4)
      const [x, y, z] = HUT_AT
      plan.shot = { ...around([x, 4, z], [84, 14, 56]), yaw: 0.3, pitch: 0.6, labelsAbove: true }
      const at = path.reduce((best, [px, , pz], i) => (Math.hypot(px - x, pz - z) < Math.hypot(path[best][0] - x, path[best][2] - z) ? i : best), 0)
      data.cables = route([[path.slice(0, at + 1)]])
      broken.cables = route([[path.slice(at)]])
      Object.assign(broken, { swell: 0.0012 })
      alert('No power here', [x, y + 4, z])
      say('Too weak to read', path[Math.min(path.length - 1, at + 5)])
      say('Still bright', path[Math.max(0, at - 5)])
      break
    }
    case 'entry': {
      const east = campusNode(EAST)
      const next = wayBetween(entryNode(NEXT_CITY), east)
      plan.shot = { ...MAP_SHOT, ...shotOf([...next.path, ...wayBetween(entryNode(HOME_CITY), east).path], 90), pitch: 0.7 }
      plan.lit = new Set(['city', `campus ${EAST}`, 'route', `entry ${NEXT_CITY}`])
      plan.paint.push({ key: `entry ${HOME_CITY}`, parts: /./, tone: 'broken', amount: 0.9 })
      data.cables = route([[next.path]])
      alert('Entry point is off', entryLabel(HOME_CITY))
      say('They come in here', entryLabel(NEXT_CITY))
      say(campusName(EAST), campusLabel(EAST))
      break
    }
    case 'update':
      plan.lit = new Set(['campus', 'route', 'city', 'entry'])
      for (const key of ['campus', 'entry']) plan.paint.push({ key, parts: /./, tone: 'broken', amount: 0.85 })
      broken.cables = route([LONG_ROUTES.map(({ ends }) => wayBetween(campusNode(ends[0]), campusNode(ends[1])).path)])
      for (const other of ALL_CAMPUSES) alert(`${campusPlace(other).name} fails`, campusLabel(other))
      for (const city of ALL_CITIES.slice(0, 1)) say('Nobody gets an answer', [cityPlace(city).x, 34, cityPlace(city).z])
      break
  }
}
