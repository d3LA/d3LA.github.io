// What Run it shows for each system.
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { MAP_SHOT, campusLabel, shotOf } from './exploreScenes'
import { HOME, MOVED, TO_SOUTH } from './journeys'
import { ALL_CAMPUSES, EAST, HOME_CITY, NORTH, SOUTH, WEST, campusName, cityPlace } from './layout'
import { share } from './numbers'
import type { RegionPlan } from './plan'
import { LONG_ROUTES, campusNode, entryNode, firstKm, wayBetween } from './routes'
import type { State } from './state'
import { workShare } from './systems'

/** How close together the pulses run: a dense stream, a rare burst or a thin steady one. */
const DENSITY = { every: 0.03, rare: 0.002, stream: 0.007 }

export function addSystem(plan: RegionPlan, state: State) {
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data, power } = plan.flows
  plan.shot = MAP_SHOT
  plan.dimRest = 0.6
  switch (state.system) {
    case 'sharing': {
      const part = workShare(state)
      data.cables = route([LONG_ROUTES.flatMap(({ ends }) => {
        const { path } = wayBetween(campusNode(ends[0]), campusNode(ends[1]))
        return [path]
      })])
      data.repeat = DENSITY[state.method]
      plan.lit = new Set(['campus', 'route'])
      plan.ride = { via: [], light: [0, 0.5], tail: 1.6, speed: 0.8 }
      if (part < 80) plan.paint.push({ key: 'campus', parts: /./, tone: 'slower', amount: 0.35 + 0.45 * (1 - part / 100) })
      for (const n of ALL_CAMPUSES) say(part > 95 ? 'Works all the time' : `Works ${part}% of the time`, campusLabel(n))
      break
    }
    case 'distance': {
      const ways = ALL_CAMPUSES.filter((n) => n !== NORTH).map((n) => ({ n, way: wayBetween(campusNode(NORTH), campusNode(n)) }))
      const cities = [1, 3, 6].map((n) => ({ n: 0, way: wayBetween(campusNode(NORTH), entryNode(n)) }))
      data.cables = route([[...ways, ...cities].map(({ way }) => firstKm(way.path, state.km))])
      plan.lit = new Set(['route', `campus ${NORTH}`, ...ways.filter(({ way }) => way.km <= state.km + 5).map(({ n }) => `campus ${n}`)])
      plan.ride = { via: [], light: [1, 1], tail: 0, speed: 0.8 }
      say(campusName(NORTH), campusLabel(NORTH))
      for (const { n, way } of ways) say(way.km <= state.km + 5 ? `${campusName(n)}, reached` : campusName(n), campusLabel(n))
      break
    }
    case 'evening': {
      const { moved } = share(state.crowd)
      const far = {
        South: { n: SOUTH, way: TO_SOUTH },
        North: { n: NORTH, way: MOVED },
        West: { n: WEST, way: wayBetween(entryNode(HOME_CITY), campusNode(WEST)) },
      }
      const used = (Object.keys(far) as (keyof typeof far)[]).filter((name) => moved[name] > 0).map((name) => far[name])
      data.cables = route([[HOME.path]])
      power.cables = route([used.map(({ way }) => way.path)])
      plan.shot = { ...MAP_SHOT, ...shotOf([...TO_SOUTH.path, ...MOVED.path, [-760, 0, 90]], 60) }
      plan.lit = new Set(['city', 'entry', `campus ${EAST}`, 'route', ...used.map(({ n }) => `campus ${n}`)])
      plan.ride = { via: [], light: [0, 0.6], tail: 1.2, speed: 0.8 }
      if (state.crowd >= 100) plan.paint.push({ key: `campus ${EAST}`, parts: /./, tone: 'slower', amount: 0.75 })
      say(state.crowd >= 100 ? 'Campus East is full' : 'Campus East', campusLabel(EAST))
      for (const { n } of used) say(`${campusName(n)} helps`, campusLabel(n))
      say('City on the east coast', [cityPlace(1).x, 34, cityPlace(1).z])
      break
    }
  }
}
