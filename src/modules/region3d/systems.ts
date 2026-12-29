// Run it: how often the campuses share, how far apart they are and a busy evening.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { HOME, TO_SOUTH } from './journeys'
import { HUT_KM } from './layout'
import { STEP_SECONDS, kilometers, megabytesOnTheWay, ms, msFor, oneWay, roundTrip, share, tenth, whole, type LinkSpeed, type Method } from './numbers'
import { SOURCES } from './sources'
import type { State, System } from './state'

type SystemPage = {
  name: string
  title: string
  text: string
  now: (state: State) => Fact[]
  small: string
  note: string
  evidence: Evidence
  source: Source
}

export const METHODS: Record<Method, string> = { every: 'Every step', rare: 'Every 65 steps', stream: 'In small pieces' }
export const LINKS: Record<LinkSpeed, string> = { open: 'Full speed', 30: '30 Gbit/s', 10: '10 Gbit/s' }
/** The part of the time the chips calculate. Without a slow link a step takes 5.58 seconds. */
export const workShare = ({ method, link }: Pick<State, 'method' | 'link'>) =>
  Math.min(100, Math.round((100 * STEP_SECONDS.open.every) / STEP_SECONDS[link][method]))

export const SYSTEMS: Record<System, SystemPage> = {
  sharing: {
    name: 'Sharing',
    title: 'How often do the campuses talk?',
    text: 'Sharing after every step is simple, but the link must be fast. Choose how the sites share and what the link between them carries.',
    now: (state) => [
      ['One step takes', state.link === 'open' ? '5.6 to 5.9 seconds with all three ways' : `${tenth(STEP_SECONDS[state.link][state.method])} seconds`, 'documented', SOURCES.metros],
      ['The chips calculate', `About ${workShare(state)} percent of the time`, 'calculated', SOURCES.metros],
      ['What crosses the link', state.method === 'every' ? '65.5 GB in every step' : state.method === 'rare' ? '65.5 GB at once, then 64 quiet steps' : 'About 1 GB in every step', 'documented', SOURCES.metros],
    ],
    small: 'Google measured this with a model of 32 billion parameters on two small groups of its chips. The map shows the idea at our size.',
    note: 'Sharing after every step still works over long ways if the network is strong enough. Google trained its first Gemini Ultra model that way across several data centers.',
    evidence: 'documented',
    source: SOURCES.gemini,
  },
  distance: {
    name: 'Distance',
    title: 'How far does light get?',
    text: 'Light in glass covers about 200 kilometers in one millisecond, and a stronger laser does not make it faster. Move the slider and watch how far it gets from Campus North.',
    now: ({ km }) => [
      ['One way', oneWay(km), 'calculated'],
      ['There and back', roundTrip(km), 'calculated'],
      ['Huts on the way', `About ${whole(Math.floor(km / HUT_KM))}`, 'calculated', SOURCES.nokia],
      ['Already on its way', `${whole(megabytesOnTheWay(km))} MB on one link of 800 gigabits before a warning comes back`, 'calculated', SOURCES.register],
    ],
    small: 'The times are for the light alone. Routers add a little at every stop.',
    note: 'A new kind of fiber with a hollow core cuts the delay by about 30 percent, because light is faster in air than in glass. Nokia calls it expensive and early.',
    evidence: 'documented',
    source: SOURCES.nokia,
  },
  evening: {
    name: 'Evening',
    title: 'When everybody asks at once',
    text: 'More people ask in the evening, and Campus East fills up first. Turn up the questions and see where the rest goes.',
    now: ({ crowd }) => {
      const { moved } = share(crowd)
      const away = Math.max(0, crowd - 100)
      const extra = 2 * (msFor(TO_SOUTH.km) - msFor(HOME.km))
      return [
        ['Answered at Campus East', `${whole((100 * Math.min(100, crowd)) / crowd)} percent of the questions`, 'calculated'],
        ['Sent to other campuses', away ? Object.entries(moved).filter(([, part]) => part).map(([name]) => name).join(', then ') : 'None', 'inferred'],
        ['Extra way for the light', away ? `${ms(extra)} there and back to Campus South` : 'None', 'calculated'],
      ]
    },
    small: `The loads are our example. Campus East is ${kilometers(HOME.km)} from the city and Campus South ${kilometers(TO_SOUTH.km)}.`,
    note: 'One study shared questions between regions this way and needed about 25 percent less money for the same service.',
    evidence: 'documented',
    source: SOURCES.skywalker,
  },
}
