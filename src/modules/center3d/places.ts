// The text for every place in Explore.
import type { Fact } from '../hall3d/utilities'
import {
  BLOCKS_PER_HALL,
  GENERATORS,
  GPUS_PER_HALL,
  GPUS_PER_UNIT,
  RACKS_PER_UNIT,
  UNITS_PER_BLOCK,
  UNITS_PER_HALL,
  hallOf,
  thingName,
  type Thing,
  type ThingKind,
} from './layout'
import {
  COMPUTE_MW,
  CORE_MW,
  GENERATOR_MW,
  HALL_MW,
  SITE_MW,
  SWITCHGEAR_AMPS,
  UNIT_MW,
  YARD_KV,
  amps,
  tenth,
  travelTime,
  waterSaved,
  whole,
} from './numbers'
import { LONGEST_LINK } from './paths'
import { SOURCES } from './sources'

export type Page = { title: string; text: string; facts: Fact[] }
const { dsx, bess, warmWater, schneider } = SOURCES
const each = (hall: number) => (hall % 2 ? 'west' : 'east')

const PAGES: Record<ThingKind, (n: number) => Omit<Page, 'title'> & { title?: string }> = {
  site: () => ({
    title: 'One site with 110,592 GPUs',
    text: 'Four halls stand around a network spine. Power comes in from the north and the cooling plants stand at both ends of the building. The roofs are taken off so you can look inside.',
    facts: [
      ['GPUs', '1,536 racks × 72 = 110,592', 'documented', dsx],
      ['Power', `${COMPUTE_MW} MW for the halls and ${CORE_MW} MW for the network core, both with their cooling`, 'documented', dsx],
      ['Land', '157 acres', 'documented', dsx],
      ['Width of the square', 'About 800 m, if the land were square', 'calculated', dsx],
      ['Buildings', '972,500 square feet', 'documented', dsx],
      ['Positions', 'Follow NVIDIA’s picture of the site. Sizes are fitted to the documented areas.', 'inferred', dsx],
      ['Racks', 'Newer NVL72 racks of 198 to 330 kW', 'documented', dsx],
      ['Shape of the racks', 'Drawn like the GB200 one', 'inferred'],
    ],
  }),
  building: () => ({
    text: 'The four halls are wings of one building. NVIDIA calls the shape an H. It keeps every hall close to the spine, so all GPUs can work as one computer.',
    facts: [
      ['Halls', `4, each with ${UNITS_PER_HALL} units`, 'documented', dsx],
      ['Longest fiber', `About ${LONGEST_LINK} m in this model. The limit is 500 m.`, 'calculated', dsx],
      ['Built in steps', 'Halls can open one after the other while the first ones already work', 'documented', dsx],
      ['Size', '388 m from west to east in this model', 'inferred'],
    ],
  }),
  hall: (n) => ({
    text: `A corridor with the fiber route runs through the middle. Racks stand on both sides of it, then come the mechanical galleries and along the outer walls the electrical ones. Fibers leave for the spine in the ${n % 2 ? 'east' : 'west'}.`,
    facts: [
      ['GPUs', `${UNITS_PER_HALL} units × ${whole(GPUS_PER_UNIT)} = ${whole(GPUS_PER_HALL)}`, 'calculated', dsx],
      ['Blocks', `${BLOCKS_PER_HALL}, in two groups of three. NVIDIA calls a block a Deployment Unit.`, 'documented', dsx],
      ['Power', `${COMPUTE_MW} MW ÷ 4 = ${HALL_MW} MW with its cooling`, 'calculated', dsx],
      ['Compared', 'The hall on the data hall page holds 3,456 GPUs. This one holds eight times as many.', 'calculated', schneider],
    ],
  }),
  unit: () => ({
    text: 'Two groups of racks turn their backs to a closed hot aisle. The GPU racks stand on the side of the coolant pipes. The network racks stand beside the fiber route.',
    facts: [
      ['GPUs', `${RACKS_PER_UNIT} racks × 72 = ${whole(GPUS_PER_UNIT)}`, 'calculated', dsx],
      ['Name', 'NVIDIA calls it a Scalable Unit', 'documented', dsx],
      ['Network racks', 'Leaf switches for the GPUs, the tenant network and the management network', 'documented', dsx],
      ['Power', `About ${tenth(UNIT_MW)} MW with its share of the cooling`, 'calculated', dsx],
      ['Racks', '16 follows from the site’s totals. The newest version of the design plans 14 in a unit.', 'calculated', dsx],
    ],
  }),
  block: () => ({
    text: 'Two galleries run behind each block of four units. The electrical one makes 480 volts. The mechanical one holds the coolant units and the machines that cool the air.',
    facts: [
      ['Serves', `${UNITS_PER_BLOCK} units with ${whole(UNITS_PER_BLOCK * GPUS_PER_UNIT)} GPUs`, 'documented', dsx],
      ['Coolant units', 'One spare in each group. They move at least 1.5 liters a minute for each kW.', 'documented', dsx],
      ['Transformers', '34,500 volts in and 480 volts out', 'documented', dsx],
      ['Number of machines', 'Four transformers and six coolant units are our choice', 'inferred'],
      ['Why beside the racks', 'Technicians can work on pumps and power without walking between the racks', 'inferred', dsx],
    ],
  }),
  spine: () => ({
    text: 'Every fiber that joins two units meets here. The switches in these rows make 96 units work as one computer.',
    facts: [
      ['Job', 'Joins the GPUs of all halls. NVIDIA calls it the compute network.', 'documented', dsx],
      ['Limit', `500 m of fiber for each link. Light needs ${travelTime(500)} for that.`, 'calculated', dsx],
      ['Kind', 'InfiniBand or Ethernet', 'documented', dsx],
      ['Racks', 'The page gives no number. The rows here are our choice.', 'inferred', dsx],
    ],
  }),
  core: (n) => ({
    text: `Everything the halls share stands in the two network cores: the networks for customers and for management, storage, control servers and the rooms where outside fibers come in. This one holds ${n === 1 ? 'the storage' : 'the control servers'}.`,
    facts: [
      ['Power', `${CORE_MW} MW for both, with their cooling`, 'documented', dsx],
      ['Backup', 'UPS and generators. The goal is 99.999% of the time.', 'documented', dsx],
      ['Outside fibers', 'Arrive on separate paths', 'documented', dsx],
      ['Who stands where', 'Our choice', 'inferred'],
    ],
  }),
  substation: () => ({
    text: 'Lines from the grid end here. Four large transformers bring 230,000 volts down to 34,500 volts for the site.',
    facts: [
      ['Voltage', '230 kV in and 34.5 kV out', 'documented', dsx],
      ['Load', `Up to ${whole(SITE_MW)} MW`, 'calculated', dsx],
      ['Current', `${whole(amps(SITE_MW, 230))} A at 230 kV`, 'calculated', dsx],
      ['Four transformers', 'One for each main switchgear in this model', 'inferred', dsx],
    ],
  }),
  switchgear: () => ({
    text: 'Four main switchgears take the power from the transformers and share it between the halls, the plants and the network core. Batteries and generators connect here too.',
    facts: [
      ['Spare', 'Three of four can carry the site', 'documented', dsx],
      ['Limit', `${whole(SWITCHGEAR_AMPS)} A at 34.5 kV each`, 'documented', dsx],
      ['One hall', `About ${whole(amps(HALL_MW, YARD_KV))} A`, 'calculated', dsx],
      ['Two sets of buses', 'One for the GPU halls and one for the network core', 'documented', dsx],
    ],
  }),
  battery: () => ({
    text: 'Containers full of batteries stand on both sides of the main switchgear. They can smooth the load, bridge a short gap or help the grid.',
    facts: [
      ['Jobs', 'Smooth swings, react to faults, bridge the change to another source, support the grid', 'documented', dsx],
      ['Size', 'Decided for each site', 'documented', bess],
      ['Number of containers', 'Our choice', 'inferred'],
      ['Connected at', '34.5 kV, at the main switchgear', 'documented', dsx],
      ['For the GPUs', 'They are not a UPS for the GPU racks', 'documented', dsx],
    ],
  }),
  generators: () => ({
    text: 'Generators start when the grid fails. They keep the network core and its cooling alive. The GPU halls wait for the grid.',
    facts: [
      ['Serve', `The core with ${CORE_MW} MW`, 'documented', dsx],
      ['Spare', 'Two more than needed', 'documented', dsx],
      ['Number', `${GENERATORS} of ${GENERATOR_MW} MW: 8 for the core and 2 spare. The size comes from another design.`, 'inferred', schneider],
    ],
  }),
  plant: (n) => ({
    text: `This plant pumps water through the two halls in the ${each(n)} and out to the dry coolers. Chillers stand ready for hot days.`,
    facts: [
      ['Two water loops', 'A warm one for the coolant units and a cooler one for the air in the halls', 'documented', dsx],
      ['Heat', `Up to about ${whole(SITE_MW / 2)} MW if both plants share equally`, 'calculated', dsx],
      ['Voltage', 'Chillers run on 4,160 volts and pumps on 480', 'documented', dsx],
      ['Number of chillers', 'Our choice', 'inferred'],
    ],
  }),
  coolers: () => ({
    text: 'Warm water runs through metal fins and fans pull air over them. It works like the radiator of a car, only much larger.',
    facts: [
      ['Water that evaporates', 'None', 'documented', dsx],
      ['Compared with cooling towers', `Saves up to ${waterSaved} million gallons a year`, 'calculated', warmWater],
      ['Best at', 'Cool air and warm water. That is why 45 °C coolant helps.', 'documented', warmWater],
      ['Number of coolers', 'Our choice', 'inferred'],
    ],
  }),
  basin: () => ({
    text: 'Rain falls on large roofs and roads and has to go somewhere. The basin holds it and lets it out slowly, as the open land did before.',
    facts: [
      ['Size', '5 acres for both', 'documented', dsx],
      ['Cooling', 'No water from the cooling system goes in here', 'documented', dsx],
    ],
  }),
  offices: () => ({
    text: 'People enter in the south. Three teams watch the site around the clock: one for the network, one for security and one for power and cooling.',
    facts: [
      ['Teams', 'Network, security and facilities operations, 24 hours a day', 'documented', dsx],
      ['Entrances', 'The main one in the south and a second one in the north', 'documented', dsx],
    ],
  }),
  loading: () => ({
    text: 'Trucks bring racks and spare parts to the north end of the building. A wide corridor leads from here to all four halls.',
    facts: [
      ['Place', 'In the north, away from the main entrance, as in NVIDIA’s picture', 'inferred', dsx],
      ['Racks', 'A site this size needs 1,536 GPU racks before the network racks', 'documented', dsx],
      ['Number of docks', 'Our choice', 'inferred'],
    ],
  }),
}

export function pageOf(thing: Thing): Page {
  const page = PAGES[thing.kind](thing.n)
  const name = thingName(thing)
  return { ...page, title: page.title ?? (thing.kind === 'block' ? `${name}, hall ${hallOf(thing.n * UNITS_PER_BLOCK)}` : name) }
}

/** The places that have a button of their own, in the order of the way the power takes. */
export const PLACES: { thing: Thing; name: string }[] = [
  { thing: { kind: 'site', n: 1 }, name: 'Whole site' },
  { thing: { kind: 'building', n: 1 }, name: 'Building' },
  { thing: { kind: 'substation', n: 1 }, name: 'Substation' },
  { thing: { kind: 'switchgear', n: 1 }, name: 'Main switchgear' },
  { thing: { kind: 'battery', n: 1 }, name: 'Batteries' },
  { thing: { kind: 'generators', n: 1 }, name: 'Generators' },
  { thing: { kind: 'spine', n: 1 }, name: 'Network spine' },
  { thing: { kind: 'core', n: 2 }, name: 'Network core' },
  { thing: { kind: 'block', n: 20 }, name: 'Galleries' },
  { thing: { kind: 'plant', n: 2 }, name: 'Cooling plant' },
  { thing: { kind: 'coolers', n: 2 }, name: 'Dry coolers' },
]
