// What happens between the regions when something breaks. Only effects: no repair steps.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { CAMPUS_GPUS } from '../campus3d/layout'
import { ALL_CAMPUSES, ALL_GPUS, HOME_CITY, HUT_KM, campusName, campusPlace } from './layout'
import { kilometers, lightLeft, oneWay, roundTrip, whole } from './numbers'
import { LONG_ROUTES, campusNode, entryNode, kmOf, routeName, wayBetween } from './routes'
import { SOURCES } from './sources'
import type { FaultKind } from './state'

export type Report = { headline: string; summary: string; evidence: Evidence; facts: Fact[]; note: string; noteEvidence?: Evidence; noteSource?: Source }
export const GROUPS = ['Campuses', 'Network', 'Software'] as const
type Fault = {
  id: FaultKind
  name: string
  group: (typeof GROUPS)[number]
  /** The places a visitor can pick, and what they are called together. */
  choice: { name: string; options: string[] } | null
  report: (target: number) => Report
}
const { google, paper, skywalker, outage, nokia, amplifiers, superfactory } = SOURCES
const NAMES = ALL_CAMPUSES.map((n) => campusPlace(n).name)

/** The stretch of each long route that breaks, and the way around it. */
export const cutOf = (target: number) => {
  const { ends, stretches } = LONG_ROUTES[target]
  const closed = stretches[Math.floor((stretches.length - 1) / 2)]
  return { ends, stretches, closed, around: wayBetween(campusNode(ends[0]), campusNode(ends[1]), [closed]) }
}
/** The entry point in the next city takes over. */
export const NEXT_CITY = 8

export const FAULTS: Fault[] = [
  {
    id: 'campus',
    name: 'One campus',
    group: 'Campuses',
    choice: { name: 'Which campus', options: NAMES },
    report: (target) => ({
      headline: 'Three regions carry on',
      summary: `${campusName(target + 1)} goes dark. The others keep training with their own copies of the model and take over its questions. When it returns, it loads the newest copy and joins again.`,
      evidence: 'inferred',
      facts: [
        ['GPUs still at work', `${whole(ALL_GPUS - CAMPUS_GPUS)} of ${whole(ALL_GPUS)}`, 'calculated'],
        ['In Google’s test', 'Training went on after whole groups of chips were lost, and they joined again later', 'documented', google],
        ['Useful work with 1.2 million chips', '82 percent in four separate groups, 27 percent in one large one. This is a model by Google and not a measurement.', 'documented', paper],
        ['Questions', 'They take a longer way to the next campus', 'inferred'],
      ],
      note: 'The other three need free GPUs for this. A region that runs at its limit cannot take over anything.',
      noteEvidence: 'inferred',
    }),
  },
  {
    id: 'slow',
    name: 'A slower campus',
    group: 'Campuses',
    choice: { name: 'Which campus', options: NAMES },
    report: (target) => ({
      headline: 'The others do not wait for it',
      summary: `${campusName(target + 1)} gets less power for a few hours, so its GPUs run slower. It makes fewer steps between two exchanges and still adds what it has learned.`,
      evidence: 'inferred',
      facts: [
        ['If they shared every step', 'All four would run at the speed of the slowest one', 'inferred'],
        ['In Google’s test', 'Chips of two generations with different speeds trained one model together, with the same quality', 'documented', google],
        ['Why it happens', 'Heat, a weak grid or older hardware', 'inferred'],
      ],
      note: 'New hardware never arrives everywhere on the same day. Training that accepts different speeds can use old and new machines side by side.',
      noteEvidence: 'documented',
      noteSource: google,
    }),
  },
  {
    id: 'cut',
    name: 'A cut fiber route',
    group: 'Network',
    choice: { name: 'Which route', options: LONG_ROUTES.map((_, i) => routeName(i + 1)) },
    report: (target) => {
      const { ends, stretches, around } = cutOf(target)
      return {
        headline: 'The data goes the other way around',
        summary: `A digger cuts the route ${routeName(target + 1)}. The traffic between the two campuses takes the next best way. Both stay online.`,
        evidence: 'inferred',
        facts: [
          ['Usual way', `${kilometers(kmOf(stretches))}, ${oneWay(kmOf(stretches))}`, 'calculated'],
          ['Way around', `${kilometers(around.km)}, ${oneWay(around.km)}`, 'calculated'],
          ['Every campus', 'Has at least two long routes, so one cut cannot take it off the network', 'inferred'],
          ['Crowded', `The way around already carries its own traffic. ${campusName(ends[0])} and ${campusName(ends[1])} may have to share less often.`, 'inferred'],
        ],
        note: 'Microsoft joins its AI sites with fiber of its own, so other traffic does not get in the way.',
        noteEvidence: 'documented',
        noteSource: superfactory,
      }
    },
  },
  {
    id: 'hut',
    name: 'One hut',
    group: 'Network',
    choice: null,
    report: () => ({
      headline: 'One dark hut stops the whole route',
      summary: `A hut between Campus North and the lakes loses its power. The light has to cover ${2 * HUT_KM} kilometers without help and becomes too weak to read.`,
      evidence: 'inferred',
      facts: [
        [`After ${HUT_KM} km`, `About 1 part in ${whole(1 / lightLeft(HUT_KM))} of the light is left`, 'calculated', amplifiers],
        [`After ${2 * HUT_KM} km`, `About 1 part in ${whole(1 / lightLeft(2 * HUT_KM))}`, 'calculated', amplifiers],
        ['What it costs', 'The same as a cut: every fiber on this route', 'inferred'],
        ['How many fibers', 'One rack of amplifiers can serve 160 pairs', 'documented', nokia],
      ],
      note: 'Huts stand alone in fields, often far from the next town. That is why each hut in this model has two generators of its own.',
      noteEvidence: 'inferred',
    }),
  },
  {
    id: 'entry',
    name: 'One entry point',
    group: 'Network',
    choice: null,
    report: () => {
      const usual = wayBetween(entryNode(HOME_CITY), campusNode(4)).km
      const next = wayBetween(entryNode(NEXT_CITY), campusNode(4)).km
      return {
        headline: 'People come in through the next city',
        summary: 'The entry point on the east coast fails. Questions from there reach the network through the city in the northeast.',
        evidence: 'inferred',
        facts: [
          ['Usual way to Campus East', `${kilometers(usual)}, ${roundTrip(usual)} there and back`, 'calculated'],
          ['From the next entry point', `${kilometers(next)}, ${roundTrip(next)} there and back`, 'calculated'],
          ['Until then', 'They cross the usual internet between the two cities, which we do not draw', 'inferred'],
          ['The campuses', 'They notice nothing', 'inferred'],
        ],
        note: 'One published design has a load balancer in every region. If one fails, the closest one takes over its GPUs until it is back.',
        noteEvidence: 'documented',
        noteSource: skywalker,
      }
    },
  },
  {
    id: 'update',
    name: 'One bad update',
    group: 'Software',
    choice: null,
    report: () => ({
      headline: 'Every region fails at the same moment',
      summary: 'All buildings, lines and fibers are fine. One wrong setting reaches the software in all regions within seconds, and nothing can take over because everything has the same mistake.',
      evidence: 'inferred',
      facts: [
        ['It has happened', 'On June 12, 2025 one policy with empty fields spread through Google Cloud worldwide within seconds', 'documented', outage],
        ['How long', 'Google had a fix out within 40 minutes. The largest region needed about 2 hours and 40 minutes.', 'documented', outage],
        ['What Google planned next', 'Such data has to spread step by step, with time to find mistakes', 'documented', outage],
      ],
      note: 'Distance protects against fire, storms and diggers. It does not protect against a change that goes everywhere at once.',
      noteEvidence: 'inferred',
    }),
  },
]

export const faultOf = (id: FaultKind) => FAULTS.find((fault) => fault.id === id) ?? FAULTS[0]
