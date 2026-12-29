// Where the camera goes in Explore, what stands out and which labels show.
import { around, type Shot } from '../rack3d/camera'
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { ALL_CAMPUSES, EAST, HUT_SCALE, NORTH, above, campusName, campusPlace, cityPlace, entryPlace, keyOf, type Thing } from './layout'
import { FLOOR, onLand } from './land'
import type { RegionPlan } from './plan'
import { LONG_ROUTES, campusNode, hutsOn, stretchPath, wayBetween } from './routes'
import type { State } from './state'

export const MAP_SHOT: Shot = { low: [-960, 0, -530], high: [960, 40, 530], yaw: 0.14, pitch: 0.94, labelsAbove: true }
export const campusShot = (n: number): Shot => ({ ...around(above(campusPlace(n), FLOOR), [98, 16, 104]), yaw: 0.42, pitch: 0.62, labelsAbove: true })
export const cityShot = (n: number): Shot => ({ ...around(above(cityPlace(n), FLOOR + 8), [66, 18, 62]), yaw: 0.5, pitch: 0.4, labelsAbove: true })

/** The hut that the journeys pass, on the way from Campus North to the lakes. */
export const HERO_STRETCH = 2
const hero = hutsOn(HERO_STRETCH)[3]
export const HUT_AT = onLand(hero.x, hero.z, 0.8)
const facing = Math.round((hero.angle + Math.PI / 2) / (Math.PI / 2)) * (Math.PI / 2)
/** A point given in meters from the middle of the hut, moved to where the hut stands. */
const inHut = (x: number, y: number, z: number): Vec3 => [
  HUT_AT[0] + (x * Math.cos(facing) + z * Math.sin(facing)) * HUT_SCALE,
  HUT_AT[1] + y * HUT_SCALE,
  HUT_AT[2] + (z * Math.cos(facing) - x * Math.sin(facing)) * HUT_SCALE,
]
export const GENERATOR = inHut(5.5, 2.1, Math.cos(facing) < 0 ? -5 : 5)
export const FIBER_AT = inHut(-9.4, 0.6, 0)
export const HUT_SHOT: Shot = { ...around([HUT_AT[0], HUT_AT[1] + 1, HUT_AT[2]], [9, 4, 7]), yaw: 0.5, pitch: 0.42, labelsAbove: true }

/** A box around everything on these paths. */
export function shotOf(points: Vec3[], margin = 50): Pick<Shot, 'low' | 'high'> {
  const xs = points.map(([x]) => x)
  const zs = points.map(([, , z]) => z)
  return { low: [Math.min(...xs) - margin, 0, Math.min(...zs) - margin], high: [Math.max(...xs) + margin, 20, Math.max(...zs) + margin] }
}
export const campusLabel = (n: number): Vec3 => above(campusPlace(n), 24)
export const entryLabel = (n: number): Vec3 => above(entryPlace(n), 12)

export function addExplore(plan: RegionPlan, { thing }: State) {
  const { kind, n } = thing
  const say = (text: string, at: Vec3, to: Thing | null = null) =>
    plan.labels.push({ text, at, action: to && { type: 'thing', thing: to } })
  switch (kind) {
    case 'map':
      plan.shot = MAP_SHOT
      for (const campus of ALL_CAMPUSES) say(campusName(campus), campusLabel(campus), { kind: 'campus', n: campus })
      say('Entry point', entryLabel(3), { kind: 'entry', n: 3 })
      break
    case 'campus': {
      plan.shot = campusShot(n)
      plan.lit = new Set([keyOf(thing), 'route'])
      const { x, z } = campusPlace(n)
      say(campusName(n), [x, 24, z])
      LONG_ROUTES.forEach(({ ends }, i) => {
        if (!ends.includes(n)) return
        const way = wayBetween(campusNode(n), campusNode(ends[0] === n ? ends[1] : ends[0]))
        // Where the route crosses the edge of the drawing.
        const point = way.path.find(([px, , pz]) => Math.hypot(px - x, pz - z) > 104) ?? way.path[0]
        say(`To ${campusName(ends[0] === n ? ends[1] : ends[0])}`, point, { kind: 'route', n: i + 1 })
      })
      break
    }
    case 'route': {
      const { ends, stretches } = LONG_ROUTES[n - 1]
      const way = wayBetween(campusNode(ends[0]), campusNode(ends[1]))
      plan.shot = { ...shotOf(way.path, 80), yaw: 0.2, pitch: 0.78, labelsAbove: true }
      plan.lit = new Set([...ends.map((end) => `campus ${end}`), ...stretches.map((stretch) => `route ${stretch}`)])
      plan.flows.data.cables = route([[way.path]])
      plan.ride = { via: [], light: [0, 0.3], tail: 2.6, speed: 0.7 }
      for (const end of ends) say(campusName(end), campusLabel(end), { kind: 'campus', n: end })
      const huts = stretches.flatMap(hutsOn)
      const { x, z } = huts[Math.floor(huts.length / 2)]
      say('One of its huts', onLand(x, z, 6), { kind: 'hut', n: 1 })
      break
    }
    case 'hut': {
      plan.shot = HUT_SHOT
      const [x, y, z] = HUT_AT
      const path = stretchPath(HERO_STRETCH, 1.5)
      plan.flows.data.cables = route([[path]])
      Object.assign(plan.flows.data, { radius: 0.12, repeat: 0.05, swell: 0.001 })
      plan.ride = { via: [], light: [0.3, 1], tail: 0.4, speed: 0.8 }
      say('Amplifiers inside', [x - 1, y + 3.4, z])
      say('Its own generators', GENERATOR)
      say('Fiber under the ground', FIBER_AT)
      break
    }
    case 'entry': {
      plan.shot = cityShot(n)
      plan.lit = new Set([keyOf(thing), 'city', 'route'])
      say('Entry point', entryLabel(n))
      const nearest = n === 1 || n === 8 ? EAST : NORTH
      if (nearest === EAST) say('To Campus East', onLand(cityPlace(n).x - 74, cityPlace(n).z + 40, 4), { kind: 'campus', n: EAST })
      break
    }
  }
}
