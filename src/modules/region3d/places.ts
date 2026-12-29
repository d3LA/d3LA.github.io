// The text for every place in Explore.
import type { Fact } from '../hall3d/utilities'
import { CAMPUS_GPUS } from '../campus3d/layout'
import { CAMPUS_MW } from '../campus3d/numbers'
import { ALL_GPUS, CAMPUSES, CITIES, EAST, HUT_KM, NORTH, SOUTH, WEST, campusName, cityPlace, type Thing, type ThingKind } from './layout'
import { COAST } from './ladders'
import { FAR_GBPS, FIBER_TBPS, PAIRS_PER_RACK, ROUTE_PBPS, kilometers, lightLeft, megabytesOnTheWay, oneWay, roundTrip, tenth, whole } from './numbers'
import { ALL_HUTS, ALL_KM, LONG_ROUTES, campusNode, entryNode, hutCount, kmOf, routeName, wayBetween } from './routes'
import { SOURCES } from './sources'

export type Page = { title: string; text: string; facts: Fact[] }
const { google, superfactory, delays, nokia, amplifiers, register, skywalker, metaNetwork } = SOURCES

/** What makes each campus different. */
const LAND = {
  [WEST]: 'It lies between the west coast and the mountains.',
  [NORTH]: 'It lies near the lakes in the middle of the network. The journeys on this page start here.',
  [SOUTH]: 'It lies in the south, with three long routes that lead away from it.',
  [EAST]: 'It is closest to the large cities on the east coast.',
}
const nearest = (n: number) =>
  [WEST, NORTH, SOUTH, EAST].map((other) => ({ other, way: wayBetween(entryNode(n), campusNode(other)) })).sort((a, b) => a.way.km - b.way.km)[0]

const PAGES: Record<ThingKind, (n: number) => Page> = {
  map: () => ({
    title: `Four regions with ${whole(ALL_GPUS)} GPUs`,
    text: 'Four campuses lie far apart in an invented country. Long fiber routes join them, and every large city has an entry point. They can train one model together or answer questions close to the people who ask.',
    facts: [
      ['GPUs', `${CAMPUSES} × ${whole(CAMPUS_GPUS)} = ${whole(ALL_GPUS)}`, 'calculated'],
      ['Power', `${CAMPUSES} × ${whole(CAMPUS_MW)} MW, about ${tenth((CAMPUSES * CAMPUS_MW) / 1000)} gigawatts`, 'calculated'],
      ['Fiber routes', `${kilometers(ALL_KM)} with ${ALL_HUTS} huts for amplifiers`, 'calculated'],
      ['From west to east', `${kilometers(COAST.km)}, or ${oneWay(COAST.km)} for light`, 'calculated'],
      ['Why not one place', 'Microsoft says land and power make it necessary to spread the work', 'documented', superfactory],
      ['A real network', 'Microsoft has laid 120,000 miles of fiber to join its AI sites', 'documented', superfactory],
      ['The size of things', 'Campuses, cities, huts and mountains are drawn far larger than they are', 'inferred'],
    ],
  }),
  campus: (n) => ({
    title: campusName(n),
    text: `This is the campus from the campus page with its four data centers. ${LAND[n]}`,
    facts: [
      ['GPUs', whole(CAMPUS_GPUS), 'calculated'],
      ['Own grid', 'Each region draws its power from a different part of the grid', 'inferred'],
      ['Training', 'In Google’s design every group of chips holds its own copy of the model and shares what it learned', 'documented', google],
      ['Questions', 'It answers the cities around it first and helps the others when it has room', 'inferred'],
      ...LONG_ROUTES.flatMap(({ ends, stretches }): Fact[] => {
        if (!ends.includes(n)) return []
        const other = ends[0] === n ? ends[1] : ends[0]
        return [[`To ${campusName(other)}`, `${kilometers(kmOf(stretches))}, ${oneWay(kmOf(stretches))}`, 'calculated']]
      }),
    ],
  }),
  route: (n) => {
    const { stretches } = LONG_ROUTES[n - 1]
    const km = kmOf(stretches)
    return {
      title: `Route ${routeName(n)}`,
      text: 'Fibers as thin as a hair run through the ground along roads and railways. Each one carries dozens of colors of light, and every color is a data link of its own.',
      facts: [
        ['Length', `${kilometers(km)} with ${hutCount(stretches)} huts`, 'calculated'],
        ['Light', `${oneWay(km)} one way, ${roundTrip(km)} there and back`, 'calculated'],
        ['A real example', 'Between Microsoft’s regions Central US and East US: 28 to 29 ms there and back', 'documented', delays],
        ['One fiber', `Up to ${FIBER_TBPS} terabits per second with 32 colors`, 'documented', nokia],
        ['One rack of amplifiers in each hut', `${PAIRS_PER_RACK} pairs × ${FIBER_TBPS} = ${tenth(ROUTE_PBPS)} petabits per second`, 'calculated', nokia],
        ['For each GPU', `${whole(FAR_GBPS)} gigabits per second if a whole campus sends at once`, 'calculated', nokia],
        ['Meta’s shorter routes', '16 to 48 petabits per second between two regions', 'documented', metaNetwork],
        ['Already on its way', `About ${whole(megabytesOnTheWay(100))} MB on one 800-gigabit link of 100 km, before a warning comes back. On this route it is about ${whole(Math.round(megabytesOnTheWay(km) / 100) * 100)} MB.`, 'calculated', register],
      ],
    }
  },
  hut: () => ({
    title: 'Amplifier hut',
    text: 'A small building without people. The fibers come in on one side, pass the amplifiers and leave on the other side with bright light again.',
    facts: [
      ['Distance', 'Every 50 to 100 km', 'documented', nokia],
      ['Why', `After ${HUT_KM} km about ${tenth(100 * lightLeft(HUT_KM))} percent of the light is left, at 0.2 decibels for each kilometer`, 'calculated', amplifiers],
      ['How', 'A short piece of special fiber and a pump laser strengthen the light. It stays light all the time.', 'documented', amplifiers],
      ['One rack', `Amplifiers for ${PAIRS_PER_RACK} pairs of fibers`, 'documented', nokia],
      ['On this map', `${ALL_HUTS} huts about ${HUT_KM} km apart, each with two generators`, 'inferred'],
    ],
  }),
  entry: (n) => {
    const { other, way } = nearest(n)
    return {
      title: `Entry point, ${cityPlace(n).name.replace('City', 'city')}`,
      text: 'Questions from the city come in here. The software in this building knows how busy every campus is and picks one for each question.',
      facts: [
        ['Nearest campus', `${campusName(other)}, ${kilometers(way.km)}`, 'calculated'],
        ['Light', `${roundTrip(way.km)} there and back`, 'calculated'],
        ['What it looks at', 'Distance, free GPUs and where the conversation was before', 'documented', skywalker],
        ['Number of entry points', `${CITIES}, our choice`, 'inferred'],
      ],
    }
  },
}

export const PLACES: { thing: Thing; name: string }[] = [
  { thing: { kind: 'map', n: 1 }, name: 'Whole map' },
  { thing: { kind: 'campus', n: NORTH }, name: 'Campus' },
  { thing: { kind: 'route', n: 1 }, name: 'Fiber route' },
  { thing: { kind: 'hut', n: 1 }, name: 'Amplifier hut' },
  { thing: { kind: 'entry', n: 1 }, name: 'Entry point' },
]

export const pageOf = ({ kind, n }: Thing): Page => PAGES[kind](n)
export function thingName({ kind, n }: Thing) {
  return pageOf({ kind, n }).title
}
