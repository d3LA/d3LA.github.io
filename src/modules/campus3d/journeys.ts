// Three ways across the campus: the training sum, one question and the power.
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { lengthOf } from '../center3d/paths'
import { CAMPUS_GPUS, GPUS_PER_SITE, HERO } from './layout'
import { carrierToHub, siteToHub } from './lines'
import {
  BETWEEN_GBPS,
  CAMPUS_MW,
  GAS_MW,
  INSIDE_GBPS,
  NARROWER,
  SITE_MW,
  SITE_PBPS,
  SPARE_GPUS,
  WORKING_GPUS,
  amps,
  gridAmps,
  tenth,
  travelTime,
  whole,
} from './numbers'
import { SOURCES } from './sources'
import type { Journey } from './state'

/** The number on the drawing, which changes while the light moves. */
export type Count = { from: number; to: number; what: string }
export type SceneName =
  | 'inside' | 'narrow' | 'duct' | 'hub' | 'answer' | 'spares'
  | 'gate' | 'meet' | 'choose' | 'reply'
  | 'grid' | 'transform' | 'line' | 'yard' | 'gas'
export type Rung = 'inside' | 'limit' | 'duct' | 'near' | 'far' | 'grid' | 'site' | 'yard' | 'hall' | 'chip'
export type Step = {
  scene: SceneName
  title: string
  text: string
  note: string
  evidence: Evidence
  source?: Source
  /** The rung of the ladder under the text that this step stands on. */
  rung: Rung | null
  count?: Count
  /** Where the story goes on one level closer. */
  link?: { to: string; name: string }
}
export type Scale = 'distance' | 'voltage'

/** From the network core of our data center to the hub in the south, rounded to 10 meters. */
export const TO_HUB = 10 * Math.round(lengthOf(siteToHub(HERO, 2)) / 10)
const REQUEST_WAY = 10 * Math.round((lengthOf(carrierToHub(2)) + lengthOf(siteToHub(HERO, 2))) / 10)
const CENTER_PAGE = { to: '/systems/ai-data-center', name: 'Open this data center' }

export const JOURNEYS: Record<Journey, { name: string; intro: string; scale: Scale; steps: Step[] }> = {
  training: {
    name: 'Training',
    intro: 'Four data centers train one model. After every step they add up what each of them learned.',
    scale: 'distance',
    steps: [
      {
        scene: 'inside',
        title: 'One data center adds up first',
        text: `We start in data center ${HERO}. Its ${whole(GPUS_PER_SITE)} GPUs share what they learned in this step over the network in their own building. The data center page follows this sum from one rack to the spine.`,
        note: 'Meta builds its cluster in Ohio the same way: a fast network inside each building and a second layer that joins the buildings. Traffic that can wait a little uses the second one.',
        evidence: 'documented',
        source: SOURCES.meta,
        rung: 'inside',
        count: { from: 72, to: GPUS_PER_SITE, what: 'GPUs in the sum' },
        link: CENTER_PAGE,
      },
      {
        scene: 'narrow',
        title: 'The way out is narrower',
        text: `Inside its building a GPU at Meta can send ${INSIDE_GBPS} gigabits per second. The fibers to the other buildings carry ${tenth(NARROWER)} times less, so about ${BETWEEN_GBPS} are left for each GPU. The job has to send far less between buildings than inside them.`,
        note: `${whole(GPUS_PER_SITE)} GPUs × ${INSIDE_GBPS} gigabits ÷ ${tenth(NARROWER)} = ${tenth(SITE_PBPS)} petabits per second for one data center. Meta names 16 to 48 petabits between two of its regions.`,
        evidence: 'calculated',
        source: SOURCES.metaNetwork,
        rung: 'inside',
        count: { from: INSIDE_GBPS, to: BETWEEN_GBPS, what: 'Gigabits per second for each GPU' },
      },
      {
        scene: 'duct',
        title: 'Light crosses the corridor',
        text: `The fibers run underground to a network hub. That is about ${whole(TO_HUB)} meters, which light crosses in ${travelTime(TO_HUB)}. Inside a data center the longest link is about a quarter of that.`,
        note: 'The length is measured in this model. Light in glass needs about 4.9 nanoseconds for each meter.',
        evidence: 'calculated',
        rung: 'duct',
        count: { from: 0, to: TO_HUB, what: 'Meters of fiber' },
      },
      {
        scene: 'hub',
        title: 'The hubs join all four',
        text: `Each data center sends half of its fibers to each hub. The switches there connect every building with every other one, so four sums become one for ${whole(CAMPUS_GPUS)} GPUs.`,
        note: 'Meta calls this layer Backend Aggregation. One of its examples joins five data center buildings.',
        evidence: 'documented',
        source: SOURCES.metaNetwork,
        rung: 'duct',
        count: { from: GPUS_PER_SITE, to: CAMPUS_GPUS, what: 'GPUs in the sum' },
      },
      {
        scene: 'answer',
        title: 'Every GPU gets the same answer',
        text: 'The total runs back to all four data centers. Every GPU updates its copy of the model and the next step starts everywhere at the same moment.',
        note: 'All GPUs work and wait together, so their power goes up and down together too. Meta sees swings of 30 to 40 percent. “Run the campus” shows them.',
        evidence: 'documented',
        source: SOURCES.meta,
        rung: 'near',
        count: { from: 0, to: CAMPUS_GPUS, what: 'GPUs with the answer' },
      },
      {
        scene: 'spares',
        title: 'Some GPUs wait as spares',
        text: 'On a job this large something always breaks. Meta lets 64 of the 72 GPUs in a rack work and keeps eight ready. When one fails, a spare takes its place and the job goes on from its last checkpoint.',
        note: `With Meta’s rule ${whole(WORKING_GPUS)} GPUs of this campus would work and ${whole(SPARE_GPUS)} would wait.`,
        evidence: 'calculated',
        source: SOURCES.meta,
        rung: null,
        count: { from: CAMPUS_GPUS, to: WORKING_GPUS, what: 'GPUs at work' },
      },
    ],
  },
  request: {
    name: 'Request',
    intro: 'Somebody asks a question. We follow it from the edge of the campus to a data center and back.',
    scale: 'distance',
    steps: [
      {
        scene: 'gate',
        title: 'A question arrives at the gate',
        text: 'The question travels as light in the fiber of a telephone or internet company, called a carrier. The cable follows the main road into the campus. A second one comes in from the west.',
        note: 'NVIDIA’s design asks for carrier fibers on separate paths.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: null,
      },
      {
        scene: 'meet',
        title: 'The hub has two networks',
        text: 'The question reaches the hub in the south. It uses the network for customers. The network that joins the GPUs for training is a separate one, so a busy training job does not slow the question down.',
        note: 'Meta runs a second network only for traffic between GPUs, next to the usual one.',
        evidence: 'documented',
        source: SOURCES.meta,
        rung: null,
      },
      {
        scene: 'choose',
        title: 'Software picks a data center',
        text: `Data centers that answer questions each hold a full copy of the model, so any of them can take this one. Today data center ${HERO} has room while the other three train.`,
        note: 'Microsoft describes its campuses this way too: training and other work move to wherever they fit best.',
        evidence: 'documented',
        source: SOURCES.superfactory,
        rung: 'duct',
        count: { from: 0, to: TO_HUB, what: 'Meters from the hub' },
        link: CENTER_PAGE,
      },
      {
        scene: 'reply',
        title: 'The answer goes back out',
        text: `The answer leaves the same way, word by word. From the gate to the network core of the data center it is about ${whole(REQUEST_WAY)} meters, and light needs ${travelTime(REQUEST_WAY)} for it.`,
        note: 'The GPUs need thousands of times longer for each word than the light needs for the way. Distance on the campus does not matter for the person who asks.',
        evidence: 'inferred',
        rung: 'duct',
        count: { from: 0, to: REQUEST_WAY, what: 'Meters back to the gate' },
      },
    ],
  },
  power: {
    name: 'Power',
    intro: `The campus needs ${whole(CAMPUS_MW)} megawatts. We follow them from the grid to one data center.`,
    scale: 'voltage',
    steps: [
      {
        scene: 'grid',
        title: 'Two lines bring 500,000 volts',
        text: `The campus uses ${whole(CAMPUS_MW)} megawatts at full load, about what one nuclear reactor makes. Two lines carry them in from the grid.`,
        note: `At 500,000 volts that is ${gridAmps(CAMPUS_MW)} amps for the whole campus. A higher voltage needs less current for the same power.`,
        evidence: 'calculated',
        source: SOURCES.reactor,
        rung: 'grid',
        count: { from: 0, to: Math.round(CAMPUS_MW), what: 'Megawatts from the grid' },
      },
      {
        scene: 'transform',
        title: 'The campus substation makes 230,000 volts',
        text: 'Four groups of transformers lower the voltage for the lines on the campus.',
        note: 'Meta’s campus in Louisiana gets a substation of the same kind, from 500 to 230 kilovolts.',
        evidence: 'documented',
        source: SOURCES.gridStatus,
        rung: 'site',
      },
      {
        scene: 'line',
        title: 'Each data center has its own line',
        text: `The line to data center ${HERO} runs around the outside of the campus. The fibers use the corridor in the middle, so power and data stay apart.`,
        note: `One data center needs ${whole(SITE_MW)} megawatts. At 230,000 volts that is ${whole(amps(SITE_MW, 230))} amps.`,
        evidence: 'calculated',
        source: SOURCES.dsx,
        rung: 'site',
        count: { from: 0, to: Math.round(SITE_MW), what: 'Megawatts for this data center' },
      },
      {
        scene: 'yard',
        title: 'Its own substation takes over',
        text: 'Here the voltage drops to 34,500 volts. Batteries beside the switchgear smooth the load. The data center page follows the power from here to the racks.',
        note: 'NVIDIA’s design for one site starts at this point, with 230 kilovolts on its transformers.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'yard',
        link: CENTER_PAGE,
      },
      {
        scene: 'gas',
        title: 'Gas turbines help the grid',
        text: `Ten turbines on the campus can add ${GAS_MW} megawatts when the grid runs short. That is about a third of what the campus uses at full load.`,
        note: `The Stargate campus in Abilene has a plant of this size: ten turbines with ${GAS_MW} megawatts. Its developer says they are for backup power only.`,
        evidence: 'documented',
        source: SOURCES.tribune,
        rung: 'site',
        count: { from: 0, to: GAS_MW, what: 'Megawatts from gas' },
      },
    ],
  },
}
