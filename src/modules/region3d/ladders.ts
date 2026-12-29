// The scales under the journeys.
import type { LadderScale } from '../rack3d/Ladder'
import { CROSS_KM, HOME, MOVED, SPEEDS, type Rung, type Scale } from './journeys'
import { HUT_KM, WEST, EAST } from './layout'
import { kilometers, oneWay, whole } from './numbers'
import { campusNode, wayBetween } from './routes'

const distance = (id: Rung, name: string, km: number) => ({ id, name, value: km, text: `${kilometers(km)}, ${oneWay(km)}` })
const speed = (id: Rung, name: string, value: number) => ({ id, name, value, text: `${whole(value)} Gbit/s` })
export const COAST = wayBetween(campusNode(WEST), campusNode(EAST))

export const LADDERS: Record<Scale, LadderScale> = {
  speed: {
    title: 'What is left for each GPU',
    isLog: true,
    lines: [1, 10, 100, 1000].map((value) => ({ value, text: whole(value) })),
    rungs: [
      speed('inside', 'Inside a data center', SPEEDS.inside),
      speed('campus', 'Between data centers', SPEEDS.campus),
      speed('far', 'Between campuses', SPEEDS.far),
    ] satisfies { id: Rung }[] as LadderScale['rungs'],
    foot: 'Each line is ten times more. The first two come from Meta’s network. The last one is our calculation: 160 fiber pairs with 38.4 terabits each, shared by a whole campus.',
  },
  distance: {
    title: 'How far, and how long for light',
    isLog: true,
    lines: [10, 100, 1000, 10_000].map((value) => ({ value, text: `${whole(value)} km` })),
    rungs: [
      distance('huts', 'From hut to hut', HUT_KM),
      distance('home', 'City to the nearest campus', HOME.km),
      distance('route', 'North to East', CROSS_KM),
      distance('moved', 'City to Campus North', MOVED.km),
      distance('coast', 'West to East', COAST.km),
    ] satisfies { id: Rung }[] as LadderScale['rungs'],
    foot: 'Each line is ten times farther. The time is for light in fiber, one way, without routers. The lengths come from this model.',
  },
}
