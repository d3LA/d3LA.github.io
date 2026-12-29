// Four ways through the site: the training sum, one request, the power and the heat.
import type { Evidence } from '../rack3d/facts'
import type { Source } from '../hall3d/sources'
import { GPUS, GPUS_PER_HALL, GPUS_PER_RACK, GPUS_PER_UNIT } from './layout'
import {
  COOLANT_LIMIT,
  COOLANT_OUT,
  HALL_MW,
  SITE_MW,
  SWITCHGEAR_AMPS,
  YARD_KV,
  amps,
  travelTime,
  waterSaved,
  whole,
} from './numbers'
import { LONGEST_LINK, carrierPath, coreToUnit, entranceToCore, leafToSpine, lengthOf, rackToLeaf } from './paths'
import { SOURCES } from './sources'
import { HERO, type Journey } from './state'

/** The number on the drawing, which changes while the light moves. */
export type Count = { from: number; to: number; what: string }
export type SceneName =
  | 'rack' | 'unit' | 'way' | 'hall' | 'site' | 'answer' | 'storage'
  | 'street' | 'meet' | 'tenant' | 'reply' | 'leave'
  | 'grid' | 'switchgear' | 'loop' | 'gallery' | 'busway'
  | 'warm' | 'pump' | 'bridge' | 'plant' | 'coolers' | 'cool'
export type Rung = 'rack' | 'unit' | 'way' | 'longest' | 'limit' | 'grid' | 'yard' | 'hall' | 'bar' | 'chip' | 'out' | 'in' | 'day'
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
}
export type Scale = 'distance' | 'voltage' | 'temperature'

/** From our unit to the network spine, in meters of fiber. */
export const OUR_WAY = Math.round(lengthOf(leafToSpine(HERO, 0)))
/** From the edge of the site to our rack, rounded to 10 meters. */
const REQUEST_WAY =
  10 * Math.round([carrierPath(2), entranceToCore(2), coreToUnit(2, HERO), rackToLeaf(HERO, 4, 3)].reduce((sum, path) => sum + lengthOf(path), 0) / 10)

export const JOURNEYS: Record<Journey, { name: string; intro: string; scale: Scale; steps: Step[] }> = {
  training: {
    name: 'Training',
    intro: 'All 110,592 GPUs train one model. After every step they add up what each of them learned.',
    scale: 'distance',
    steps: [
      {
        scene: 'rack',
        title: 'One rack adds up first',
        text: 'We start at one rack out of 1,536. Its 72 GPUs share their results over NVLink copper cables inside the rack, so the first sum never leaves the cabinet.',
        note: 'The rack page opens this rack and shows the cables. Adding up inside the rack first is how NVIDIA’s software usually works.',
        evidence: 'inferred',
        source: SOURCES.nccl,
        rung: 'rack',
        count: { from: 1, to: GPUS_PER_RACK, what: 'GPUs in the sum' },
      },
      {
        scene: 'unit',
        title: '16 racks make one unit',
        text: 'Fibers climb from every rack into the tray above and reach the leaf switches next door. Together the 16 racks hold 1,152 GPUs. NVIDIA calls this group a Scalable Unit.',
        note: '1,536 racks ÷ 96 units = 16 racks. 16 × 72 = 1,152 GPUs.',
        evidence: 'calculated',
        source: SOURCES.dsx,
        rung: 'unit',
        count: { from: GPUS_PER_RACK, to: GPUS_PER_UNIT, what: 'GPUs in the sum' },
      },
      {
        scene: 'way',
        title: 'The sum travels to the spine',
        text: `The leaf switches send it along the middle of the hall to the network spine in the center of the building. That is about ${OUR_WAY} meters of fiber, which light crosses in ${travelTime(OUR_WAY)}.`,
        note: 'The length is measured in this model. Light in glass needs about 4.9 nanoseconds for each meter.',
        evidence: 'calculated',
        rung: 'way',
        count: { from: 0, to: OUR_WAY, what: 'Meters of fiber' },
      },
      {
        scene: 'hall',
        title: '24 units make one hall',
        text: 'The spine joins our unit with the other 23 units of hall 4. One hall holds 27,648 GPUs, eight times as many as the hall on the data hall page.',
        note: '24 × 1,152 = 27,648. NVIDIA also describes a version with 18 units in each hall.',
        evidence: 'calculated',
        source: SOURCES.dsx,
        rung: 'way',
        count: { from: GPUS_PER_UNIT, to: GPUS_PER_HALL, what: 'GPUs in the sum' },
      },
      {
        scene: 'site',
        title: 'Four halls work as one computer',
        text: 'The same spine joins the other three halls. This is why the building has its shape: the spine stands in the middle, so no fiber gets too long.',
        note: `NVIDIA allows 500 meters for a link in this network. The longest one in this model has about ${LONGEST_LINK} meters.`,
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'limit',
        count: { from: GPUS_PER_HALL, to: GPUS, what: 'GPUs in the sum' },
      },
      {
        scene: 'answer',
        title: 'Every GPU gets the same answer',
        text: 'The total runs back out to all 96 units. Every GPU updates its copy of the model and the next step starts at the same moment, everywhere in the building.',
        note: 'All GPUs work and wait together, so their power goes up and down together too. “Run the site” shows what that does to the grid.',
        evidence: 'documented',
        source: SOURCES.swings,
        rung: 'longest',
        count: { from: 0, to: GPUS, what: 'GPUs with the answer' },
      },
      {
        scene: 'storage',
        title: 'A checkpoint goes to the network core',
        text: 'From time to time the job saves the whole model. The storage racks stand in the network core, which keeps its power when the grid fails. After an outage the job starts again from this copy.',
        note: 'NVIDIA places storage for training data and checkpoints in the network core. Only the core has standby power for critical loads.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: null,
        count: { from: GPUS, to: GPUS, what: 'GPUs in this checkpoint' },
      },
    ],
  },
  request: {
    name: 'Request',
    intro: 'Somebody far away asks a model a question. Follow it from the street to a GPU and back.',
    scale: 'distance',
    steps: [
      {
        scene: 'street',
        title: 'A question arrives under the road',
        text: 'The question travels as light in the fiber of a telephone or internet company, called a carrier. The cable enters the site underground and heads for the building.',
        note: 'NVIDIA asks for carrier fiber on separate paths, so one digger cannot cut both. The routes here are our choice.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: null,
      },
      {
        scene: 'meet',
        title: 'It enters through the fiber room',
        text: 'The cable ends in a fiber entrance room. Next comes the Meet-Me Room, where the networks of the carriers plug into the network of the site.',
        note: 'Both rooms are part of the network core. Where they stand inside it is our choice.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: null,
      },
      {
        scene: 'tenant',
        title: 'The tenant network finds a GPU',
        text: 'A network of its own carries customers’ traffic. Software picks a rack that is free or that already remembers this conversation, and the question travels to it over the hall’s fiber route.',
        note: 'NVIDIA calls it the Tenant Access Network. It is Ethernet and separate from the network that joins the GPUs.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'way',
      },
      {
        scene: 'reply',
        title: '72 GPUs write the answer',
        text: 'The GPUs of the rack work out the answer one token at a time. One question needs a tiny part of the site. The other racks answer other people or train a model.',
        note: 'The rack page follows one token through the rack in seven steps.',
        evidence: 'inferred',
        source: SOURCES.productPage,
        rung: 'rack',
      },
      {
        scene: 'leave',
        title: 'The tokens go back to the street',
        text: 'Each token returns to the network core and leaves on fiber. The light needs a few microseconds inside the site. A second entrance on the other side of the building can take over at any time.',
        note: `The whole way from the edge of the site to the rack has about ${whole(REQUEST_WAY)} meters in this model. Light crosses it in ${travelTime(REQUEST_WAY)}.`,
        evidence: 'calculated',
        rung: null,
      },
    ],
  },
  power: {
    name: 'Power',
    intro: 'Electricity comes in at 230,000 volts and ends below 1 volt in the chip. Every stop on the way brings it down.',
    scale: 'voltage',
    steps: [
      {
        scene: 'grid',
        title: 'The grid arrives at 230,000 volts',
        text: `Power lines bring up to ${whole(SITE_MW)} megawatts to the substation. High voltage keeps the current small: about ${whole(amps(SITE_MW, 230))} amps here. At 480 volts the same power would need more than 300,000 amps.`,
        note: 'NVIDIA’s page gives a line above 100 kV and names 230 kV for its transformers. The current is worked out from the site’s power.',
        evidence: 'calculated',
        source: SOURCES.dsx,
        rung: 'grid',
        count: { from: 230000, to: 230000, what: 'Volts' },
      },
      {
        scene: 'switchgear',
        title: 'Four switchgears share the load',
        text: 'Large transformers bring the voltage down to 34,500 volts for the site. Four main switchgears pass it on. Any three can carry everything, so one can fail or be serviced.',
        note: 'Batteries and standby generators connect at the same place.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'yard',
        count: { from: 230000, to: 34500, what: 'Volts' },
      },
      {
        scene: 'loop',
        title: 'A loop runs through each hall',
        text: 'One cable loop passes all six blocks of the hall and returns to a second switchgear. Only one end feeds it. When a cable fails, the other end closes and power comes from the other side.',
        note: `One hall needs ${HALL_MW} MW with its cooling. That is about ${whole(amps(HALL_MW, YARD_KV))} amps of the ${whole(SWITCHGEAR_AMPS)} that a main switchgear can carry. One loop for each hall is our choice.`,
        evidence: 'calculated',
        source: SOURCES.dsx,
        rung: 'yard',
        count: { from: 34500, to: 34500, what: 'Volts' },
      },
      {
        scene: 'gallery',
        title: 'The gallery makes 480 volts',
        text: 'In the electrical gallery, transformers bring the power down to 480 volts. The racks stand a few meters away behind a wall, so the thick low voltage lines stay short.',
        note: 'NVIDIA names 34.5/0.48 kV transformers at the building. Four in each block is our choice.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'hall',
        count: { from: 34500, to: 480, what: 'Volts' },
      },
      {
        scene: 'busway',
        title: 'The rack makes 50 volts',
        text: 'Busways carry the power over the racks. Power shelves in the rack turn it into direct current at about 50 volts for the bar in the back. Beside each chip it drops once more, to about 1 volt.',
        note: 'Four feeds share each rack’s load and any three can carry it. NVIDIA calls this “four to make three”. The bar is documented for the GB200 NVL72 rack.',
        evidence: 'documented',
        source: SOURCES.busBar,
        rung: 'bar',
        count: { from: 480, to: 50, what: 'Volts' },
      },
    ],
  },
  heat: {
    name: 'Heat',
    intro: 'Every watt that goes into a chip comes out as heat. Follow it from the rack to the air outside.',
    scale: 'temperature',
    steps: [
      {
        scene: 'warm',
        title: 'Warm liquid leaves the racks',
        text: `Liquid enters the racks at ${COOLANT_LIMIT} °C and leaves at about ${COOLANT_OUT} °C. That is hotter than a hot tub, and still cool enough for the chips to run at full speed.`,
        note: 'NVIDIA gives both temperatures for chips that are cooled by liquid only.',
        evidence: 'documented',
        source: SOURCES.warmWater,
        rung: 'out',
        count: { from: COOLANT_LIMIT, to: COOLANT_OUT, what: '°C in the liquid' },
      },
      {
        scene: 'pump',
        title: 'A coolant unit takes the heat over',
        text: 'Two loops meet in the mechanical gallery. The clean liquid of the racks gives its heat to the water of the site through thin metal plates. The two never mix.',
        note: 'The units work in groups with one spare each.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'out',
      },
      {
        scene: 'bridge',
        title: 'Water carries it out of the building',
        text: 'Large pipes run through the gallery, over a bridge and into a central plant. One plant stands at each end of the building.',
        note: `All ${whole(SITE_MW)} MW leave this way. If both plants share equally, each one moves about ${whole(SITE_MW / 2)} MW of heat.`,
        evidence: 'calculated',
        source: SOURCES.dsx,
        rung: null,
      },
      {
        scene: 'plant',
        title: 'The chillers can rest on most days',
        text: 'A chiller is a very large refrigerator. Because this water may be so warm, the air outside can cool it without help on most days, and the chillers save their power for the GPUs.',
        note: 'NVIDIA writes that even in warm places chillers may run only a few days a year with this design.',
        evidence: 'documented',
        source: SOURCES.warmWater,
        rung: 'day',
      },
      {
        scene: 'coolers',
        title: 'Dry coolers give the heat to the air',
        text: 'Fans pull outside air over metal fins with the warm water inside, like the radiator of a car. No water evaporates.',
        note: `NVIDIA puts cooling towers at about 2.6 million gallons for each megawatt in a year. For this site that would be up to ${waterSaved} million gallons.`,
        evidence: 'calculated',
        source: SOURCES.warmWater,
        rung: 'day',
      },
      {
        scene: 'cool',
        title: 'The same water comes back cooler',
        text: 'The water returns through the plant and the bridge to the coolant units, ready to take the next load. The loop is closed, so it is the same water all year.',
        note: 'The water in the loop also stores a little cold. The plant relies on it during an outage until the generators run.',
        evidence: 'documented',
        source: SOURCES.dsx,
        rung: 'in',
      },
    ],
  },
}
