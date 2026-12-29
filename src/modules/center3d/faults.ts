// What happens on the site when something breaks. Only effects: no repair steps.
import type { Evidence } from '../rack3d/facts'
import type { Fact } from '../hall3d/utilities'
import { GENERATORS, GPUS_PER_UNIT, UNITS_PER_BLOCK } from './layout'
import {
  CORE_MW,
  GENERATOR_MW,
  GENERATORS_NEEDED,
  HALL_MW,
  SWITCHGEAR_AMPS,
  UNIT_MW,
  YARD_KV,
  amps,
  coolantAt,
  tenth,
  whole,
} from './numbers'
import { partnerOf } from './paths'
import { SOURCES } from './sources'
import type { FaultKind } from './state'

export type Report = {
  headline: string
  summary: string
  evidence: Evidence
  facts: Fact[]
  note: string
}
type Fault = {
  id: FaultKind
  name: string
  group: 'Power' | 'Cooling' | 'Network'
  /** The places a visitor can pick, and what they are called together. */
  choice: { name: string; options: string[] } | null
  report: (target: number) => Report
}

const { dsx, bess, schneider, selfHealing, warmWater } = SOURCES
/** The current of one hall in its loop. */
const HALL_AMPS = amps(HALL_MW, YARD_KV)
const GPUS_PER_BLOCK = UNITS_PER_BLOCK * GPUS_PER_UNIT
const BLOCK_MW = UNIT_MW * UNITS_PER_BLOCK
const PUMPS = 6
const NUMBERS = ['1', '2', '3', '4']
export const HEAT_WAVE = [35, 40, 45]
const GAP: Fact = [
  'The gap',
  'Changing over takes a moment. GPU racks have no UPS in this design, so jobs in the hall can stop and start again.',
  'inferred',
  dsx,
]

export const FAULTS: Fault[] = [
  {
    id: 'grid',
    name: 'Grid power',
    group: 'Power',
    choice: null,
    report: () => ({
      headline: 'The network core stays up and the GPUs go dark',
      summary:
        'Only the core has standby power for everything it runs. The GPU halls have none, so their jobs stop. When power is back, training starts again from the last checkpoint in the core.',
      evidence: 'documented',
      facts: [
        ['Network core', 'Batteries beside the racks bridge the time until the generators run', 'documented', dsx],
        [
          'Generators',
          `The core needs ${CORE_MW} MW. That takes ${GENERATORS_NEEDED} machines of ${GENERATOR_MW} MW, and two more stand by.`,
          'calculated',
          dsx,
        ],
        ['GPU halls', 'No UPS for the GPU racks', 'documented', dsx],
        ['Cooling for the GPUs', 'Stops too. The water in the pipes stores some cold until the plant restarts.', 'documented', dsx],
        ['Batteries in the yard', 'Can bridge a gap. How long depends on their size, which NVIDIA leaves open.', 'documented', bess],
        ['The other way', 'Schneider Electric’s design backs its GPU racks with batteries for 5 minutes and generators.', 'documented', schneider],
      ],
      note: 'The grid also has to cope when a site leaves. On July 10, 2024 a fault on one 230 kV line in the eastern United States made about 1,500 MW of data centers switch to their own power within 82 seconds.',
    }),
  },
  {
    id: 'switchgear',
    name: 'Main switchgear',
    group: 'Power',
    choice: { name: 'Switchgear', options: NUMBERS },
    report: (target) => {
      const hall = target + 1
      return {
        headline: `Hall ${hall} gets its power from the other side`,
        summary: `Its loop also ends at main switchgear ${partnerOf(hall)}. That end is open in normal times and closes now, so one switchgear carries two halls.`,
        evidence: 'calculated',
        facts: [
          ['Switchgears left', '3 of 4. Any three can carry the site.', 'documented', dsx],
          [
            `Switchgear ${partnerOf(hall)}`,
            `about ${whole(HALL_AMPS)} A before, about ${whole(2 * HALL_AMPS)} A now, limit ${whole(SWITCHGEAR_AMPS)} A`,
            'calculated',
            dsx,
          ],
          ['Other halls', 'No change', 'inferred'],
          GAP,
          ['A second failure', `If switchgear ${partnerOf(hall)} fails too, hall ${hall} has no feed left.`, 'inferred'],
        ],
        note: 'The page describes loops with one closed and one open end. Which switchgear feeds which hall is our choice.',
      }
    },
  },
  {
    id: 'cable',
    name: 'Loop cable',
    group: 'Power',
    choice: { name: 'Hall', options: NUMBERS },
    report: (target) => {
      const hall = target + 1
      return {
        headline: 'All six blocks of the hall have power again',
        summary:
          'The broken piece is switched off at both ends. Three blocks stay on their usual switchgear and the other three get power from the far end of the loop.',
        evidence: 'inferred',
        facts: [
          ['Why a loop', 'Every block can be reached from two sides', 'documented', dsx],
          ['Each side now', `About ${whole(HALL_AMPS / 2)} A for three blocks`, 'calculated', dsx],
          [
            `Switchgear ${partnerOf(hall)}`,
            `about ${whole(HALL_AMPS)} A before, about ${whole(1.5 * HALL_AMPS)} A now, limit ${whole(SWITCHGEAR_AMPS)} A`,
            'calculated',
            dsx,
          ],
          GAP,
        ],
        note: 'The same trick lets workers switch off one piece of cable for service while the hall keeps running.',
      }
    },
  },
  {
    id: 'generator',
    name: 'Generators',
    group: 'Power',
    choice: { name: 'Fail to start', options: ['1', '2', '3'] },
    report: (target) => {
      const left = GENERATORS - target - 1
      const isEnough = left >= GENERATORS_NEEDED
      return {
        headline: isEnough ? 'The network core still has enough power' : 'The core has to switch something off',
        summary: isEnough
          ? `The grid is gone and ${left} of ${GENERATORS} generators run. The core needs ${GENERATORS_NEEDED}.`
          : `The grid is gone and only ${left} of ${GENERATORS} generators run. That is less than the core needs.`,
        evidence: 'calculated',
        facts: [
          ['Power now', `${left} × ${GENERATOR_MW} MW = ${left * GENERATOR_MW} MW`, 'calculated', schneider],
          ['The core needs', `${CORE_MW} MW with its cooling`, 'documented', dsx],
          ['Spare machines', 'Two, so any two can fail', 'documented', dsx],
          ['Size of one machine', `${GENERATOR_MW} MW, taken from Schneider Electric’s design`, 'inferred', schneider],
          ['Goal', '99.999% for the core. That is about 5 minutes without power in a year.', 'calculated', dsx],
        ],
        note: 'The generators only serve the network core. They would cover less than a tenth of the GPU halls.',
      }
    },
  },
  {
    id: 'coolant',
    name: 'Coolant unit',
    group: 'Cooling',
    choice: { name: 'Coolant unit', options: ['1', '2', '3', '4', '5', '6'] },
    report: () => ({
      headline: `All ${whole(GPUS_PER_BLOCK)} GPUs of the block keep running`,
      summary: 'Coolant units work in groups with one spare. The other five of this block pump harder and take over the heat.',
      evidence: 'documented',
      facts: [
        ['Units left', `${PUMPS - 1} of ${PUMPS} in this block`, 'inferred', dsx],
        [
          'Heat for each unit',
          `up to ${tenth(BLOCK_MW / PUMPS)} MW before, up to ${tenth(BLOCK_MW / (PUMPS - 1))} MW now`,
          'calculated',
          dsx,
        ],
        ['Other blocks', 'No change. Each block has units of its own.', 'inferred'],
        ['Service', 'One unit can be taken out while the racks run', 'documented', dsx],
      ],
      note: 'The page asks for one spare in each group. Six units for each block are our choice.',
    }),
  },
  {
    id: 'heatwave',
    name: 'Heat wave',
    group: 'Cooling',
    choice: { name: 'Air outside', options: HEAT_WAVE.map((degrees) => `${degrees} °C`) },
    report: (target) => {
      const coolant = coolantAt(HEAT_WAVE[target])
      return {
        headline: 'The chillers have to help',
        summary: `At ${HEAT_WAVE[target]} °C outside, the dry coolers alone would give ${coolant} °C coolant. The racks accept 45 °C, so the chillers take off the last ${coolant - 45} °C.`,
        evidence: 'inferred',
        facts: [
          ['Without chillers', `${coolant} °C at the racks`, 'inferred', warmWater],
          ['With chillers', '45 °C at the racks', 'documented', warmWater],
          ['Power', 'Chillers take power from the same 240 MW, so less is left for GPUs', 'inferred', dsx],
          ['How often', 'A few days a year in warm places', 'documented', warmWater],
        ],
        note: 'Our assumption: the water leaves a dry cooler 8 °C warmer than the air and the coolant unit adds 4 °C.',
      }
    },
  },
  {
    id: 'spine',
    name: 'Spine switch',
    group: 'Network',
    choice: null,
    report: () => ({
      headline: 'Every GPU can still reach every other GPU',
      summary:
        'Traffic between units is spread over many spine switches. When one stops, the leaf switches send its share over the others.',
      evidence: 'inferred',
      facts: [
        ['Lost', 'A small part of the bandwidth between units, everywhere at once', 'inferred'],
        ['Inside a rack', 'No change. NVLink does not use the spine.', 'inferred'],
        ['Training', 'Can run slower, because the slowest link sets the pace for all GPUs', 'inferred'],
        ['InfiniBand', 'Switches can route around a dead link by themselves', 'documented', selfHealing],
        ['Number of switches', 'The page does not give it', 'documented', dsx],
      ],
      note: 'The spine can use InfiniBand or Ethernet. Both spread traffic over all paths.',
    }),
  },
  {
    id: 'carrier',
    name: 'Carrier fiber',
    group: 'Network',
    choice: { name: 'Cut', options: ['North path', 'South path'] },
    report: (target) => ({
      headline: 'Users keep getting answers',
      summary: `A digger cuts the ${target ? 'south' : 'north'} path. The other cable enters on the other side of the building and takes all the traffic.`,
      evidence: 'inferred',
      facts: [
        ['Separate paths', 'Carrier fibers take different ways into the site', 'documented', dsx],
        ['Requests on the way', 'Some are sent again', 'inferred'],
        ['Training', 'No change. It stays inside the building.', 'inferred'],
        ['A second cut', 'Would take the site offline for users while the GPUs keep running', 'inferred'],
      ],
      note: 'The two routes here are our choice. The page says that they must differ and gives no map.',
    }),
  },
]
export const faultOf = (id: FaultKind) => FAULTS.find((fault) => fault.id === id)!
