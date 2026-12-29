// Three ways across the map: the shared training, one question and a finished model.
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { CAMPUS_GPUS } from '../campus3d/layout'
import { ALL_GPUS, CAMPUSES, HUT_KM, NORTH, EAST, SOUTH, campusName, HOME_CITY } from './layout'
import {
  COPY_GBPS, COPY_SECONDS, FAR_GBPS, BETWEEN_GBPS, INSIDE_GBPS, MODEL_GB, SENT_EVERY_STEP, SENT_RARELY, STEPS_ALONE,
  kilometers, lightLeft, oneWay, roundKm, roundTrip, tenth, whole,
} from './numbers'
import { LONG_ROUTES, campusNode, entryNode, hutCount, kmOf, wayBetween } from './routes'
import { SOURCES } from './sources'
import type { Journey } from './state'

/** The number on the drawing, which changes while the light moves. */
export type Count = { from: number; to: number; what: string }
export type SceneName =
  | 'learn' | 'leave' | 'hut' | 'cross' | 'merge' | 'back'
  | 'ask' | 'near' | 'choose' | 'travel' | 'reply'
  | 'finished' | 'first' | 'all'
export type Rung = 'inside' | 'campus' | 'far' | 'huts' | 'home' | 'route' | 'moved' | 'coast'
export type Scale = 'speed' | 'distance'
export type Step = {
  scene: SceneName
  title: string
  text: string
  note: string
  evidence: Evidence
  source?: Source
  scale: Scale
  /** The rung of the ladder under the text that this step stands on. */
  rung: Rung | null
  count?: Count
  /** Where the story goes on one level closer. */
  link?: { to: string; name: string }
}

export const CROSS = LONG_ROUTES[0].stretches
export const CROSS_KM = kmOf(CROSS)
const LONGEST_KM = Math.max(...LONG_ROUTES.map(({ stretches }) => kmOf(stretches)))
export const HOME = wayBetween(entryNode(HOME_CITY), campusNode(EAST))
export const MOVED = wayBetween(entryNode(HOME_CITY), campusNode(NORTH))
export const TO_SOUTH = wayBetween(entryNode(HOME_CITY), campusNode(SOUTH))
const CAMPUS_PAGE = { to: '/systems/ai-campus', name: 'Open this campus' }

export const JOURNEYS: Record<Journey, { name: string; intro: string; steps: Step[] }> = {
  training: {
    name: 'Training',
    intro: `Four campuses train one model together, although up to ${kilometers(LONGEST_KM)} of fiber lie between them.`,
    steps: [
      {
        scene: 'learn',
        title: 'Each campus learns on its own',
        text: `We start at ${campusName(NORTH)}. It holds a full copy of the model and its own part of the training data. Its ${whole(CAMPUS_GPUS)} GPUs make ${STEPS_ALONE} steps before the other campuses hear from them.`,
        note: `Google calls such a group a learner. One of its examples uses ${STEPS_ALONE} steps between two exchanges.`,
        evidence: 'documented',
        source: SOURCES.metros,
        scale: 'speed',
        rung: 'inside',
        count: { from: 0, to: STEPS_ALONE, what: 'Steps on its own' },
        link: { to: '/systems/ai-training', name: 'Follow one of these steps' },
      },
      {
        scene: 'leave',
        title: 'Only the changes leave',
        text: `The campus sends how far its copy has moved since the last exchange. In Google’s test that cut the data between two sites from ${whole(SENT_EVERY_STEP)} to ${SENT_RARELY} gigabytes for ${STEPS_ALONE} steps.`,
        note: 'The test used a model with 32 billion parameters on two groups of Google’s chips.',
        evidence: 'documented',
        source: SOURCES.metros,
        scale: 'speed',
        rung: 'campus',
        count: { from: SENT_EVERY_STEP, to: SENT_RARELY, what: 'Gigabytes for 65 steps' },
      },
      {
        scene: 'hut',
        title: 'Huts make the light bright again',
        text: `Glass swallows light. After ${HUT_KM} kilometers only about ${tenth(100 * lightLeft(HUT_KM))} percent is left. So the fiber passes a small hut, where amplifiers strengthen all colors of light at once without turning them into electricity.`,
        note: 'Nokia names a hut every 50 to 100 kilometers. One rack of its amplifiers serves 160 pairs of fibers.',
        evidence: 'documented',
        source: SOURCES.nokia,
        scale: 'distance',
        rung: 'huts',
        count: { from: 0, to: HUT_KM, what: 'Kilometers to the hut' },
      },
      {
        scene: 'cross',
        title: `The light crosses ${kilometers(CROSS_KM)}`,
        text: `The route to ${campusName(EAST)} passes ${hutCount(CROSS)} huts. Light needs ${oneWay(CROSS_KM)} for it. A person would not notice that. A GPU could have finished many small calculations in the meantime.`,
        note: `${kilometers(CROSS_KM)} × 4.9 microseconds for each kilometer of glass = ${oneWay(CROSS_KM)}. The length is measured in this model.`,
        evidence: 'calculated',
        scale: 'distance',
        rung: 'route',
        count: { from: HUT_KM, to: roundKm(CROSS_KM), what: 'Kilometers of fiber' },
      },
      {
        scene: 'merge',
        title: 'Four copies become one',
        text: `The changes from all four campuses are averaged. A run of this size is our example. The result is a new shared model that has learned from everything the ${whole(ALL_GPUS)} GPUs have seen.`,
        note: 'Google has shown this with a model of 12 billion parameters in four regions of the United States.',
        evidence: 'documented',
        source: SOURCES.google,
        scale: 'speed',
        rung: 'far',
        count: { from: CAMPUS_GPUS, to: ALL_GPUS, what: 'GPUs behind one model' },
      },
      {
        scene: 'back',
        title: 'Nobody had to wait',
        text: 'The new model comes back in small pieces while the GPUs already work on the next steps. That hides the long way almost completely.',
        note: 'On a slow link of 10 gigabits per second Google measured 5.8 seconds for a step this way. Sharing after every step took 55 seconds. “Run it” lets you compare them.',
        evidence: 'documented',
        source: SOURCES.metros,
        scale: 'speed',
        rung: 'inside',
        count: { from: 0, to: ALL_GPUS, what: 'GPUs with the new model' },
      },
    ],
  },
  request: {
    name: 'Request',
    intro: 'Somebody asks a question on a busy evening. We follow it to a campus with room and back.',
    steps: [
      {
        scene: 'ask',
        title: 'A question enters in the same city',
        text: 'A person on the east coast asks something. The question reaches the nearest entry point, a building with routers and software that knows how busy every campus is.',
        note: 'One published design puts such software into every region, so nobody has to reach a distant center first.',
        evidence: 'documented',
        source: SOURCES.skywalker,
        scale: 'distance',
        rung: null,
      },
      {
        scene: 'near',
        title: 'The nearest campus is full',
        text: `${campusName(EAST)} is only ${kilometers(HOME.km)} away. But it is evening, and everybody around here asks at the same time.`,
        note: 'In one study the load of single regions varied by a factor of 2.9 to 32.6. For all five regions together it was only 1.3.',
        evidence: 'documented',
        source: SOURCES.skywalker,
        scale: 'distance',
        rung: 'home',
        count: { from: 0, to: roundKm(HOME.km), what: 'Kilometers to the campus' },
      },
      {
        scene: 'choose',
        title: 'Software weighs three things',
        text: `How far is a campus, how much room does it have and does it still remember this conversation? ${campusName(SOUTH)} is a little closer. ${campusName(NORTH)} has answered the last question and kept its notes, so it can start faster.`,
        note: 'The notes are called the KV cache. A request that starts with the same words can use them again if it reaches the same GPUs.',
        evidence: 'documented',
        source: SOURCES.skywalker,
        scale: 'distance',
        rung: 'home',
      },
      {
        scene: 'travel',
        title: 'The question travels on',
        text: `It takes the long route past the lakes to ${campusName(NORTH)}. In all it covers ${kilometers(MOVED.km)}, and light needs ${oneWay(MOVED.km)} for that.`,
        note: `The nearest campus would have been ${oneWay(HOME.km)} away. The lengths are measured in this model, without the time in the routers.`,
        evidence: 'calculated',
        scale: 'distance',
        rung: 'moved',
        count: { from: roundKm(HOME.km), to: roundKm(MOVED.km), what: 'Kilometers of fiber' },
        link: CAMPUS_PAGE,
      },
      {
        scene: 'reply',
        title: 'The answer streams back',
        text: `Each word leaves as soon as it is ready. The light needs ${roundTrip(MOVED.km)} for the way there and back, once. The words that follow come one behind the other.`,
        note: 'In one published example a small model on one older GPU needs about 300 milliseconds before the first word.',
        evidence: 'documented',
        source: SOURCES.skywalker,
        scale: 'distance',
        rung: 'moved',
        count: { from: 0, to: 2 * roundKm(MOVED.km), what: 'Kilometers there and back' },
      },
    ],
  },
  release: {
    name: 'New model',
    intro: 'The training is over. Now the finished model goes to work in every region.',
    steps: [
      {
        scene: 'finished',
        title: 'A finished model is a file',
        text: `After weeks of training the model is a list of numbers. An open model such as Kimi K2 has one trillion of them. At about one byte for each number that makes ${whole(MODEL_GB)} gigabytes.`,
        note: 'One trillion parameters × 1 byte = 1,000 gigabytes. The makers of Kimi K2 publish it in a format with 8 bits for each number.',
        evidence: 'calculated',
        source: SOURCES.kimi,
        scale: 'distance',
        rung: null,
        count: { from: 0, to: MODEL_GB, what: 'Gigabytes in the file' },
        link: CAMPUS_PAGE,
      },
      {
        scene: 'first',
        title: 'One region goes first',
        text: `The file travels to ${campusName(SOUTH)}. With a link of ${COPY_GBPS} gigabits per second that takes ${COPY_SECONDS} seconds. The new model answers questions there while the other regions keep the old one.`,
        note: 'Google Cloud describes this habit for its own software: a change goes out region by region, so a mistake shows up before it is everywhere.',
        evidence: 'documented',
        source: SOURCES.outage,
        scale: 'distance',
        rung: null,
        count: { from: 0, to: MODEL_GB, what: 'Gigabytes copied' },
      },
      {
        scene: 'all',
        title: 'Then the others follow',
        text: 'When everything looks good, the other regions load the file too. From now on every city gets its answers from the nearest campus with room.',
        note: 'The copies are independent. If one region stops, the others still hold the whole model.',
        evidence: 'inferred',
        scale: 'distance',
        rung: null,
        count: { from: 1, to: CAMPUSES, what: 'Regions with the new model' },
      },
    ],
  },
}

export const SPEEDS = { inside: INSIDE_GBPS, campus: BETWEEN_GBPS, far: FAR_GBPS }
