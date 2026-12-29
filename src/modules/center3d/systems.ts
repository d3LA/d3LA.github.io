// What keeps the site running: power, cooling and the answer to loads that swing.
import type { Evidence } from '../rack3d/facts'
import type { Source } from '../hall3d/sources'
import type { Fact } from '../hall3d/utilities'
import { UNITS } from './layout'
import {
  COMPUTE_MW,
  CORE_MW,
  GRID_KV,
  HALL_KV,
  SWITCHGEAR_AMPS,
  YARD_KV,
  amps,
  coolantAt,
  needsChillers,
  tenth,
  warmestDay,
  whole,
} from './numbers'
import { SOURCES } from './sources'
import type { State, System } from './state'

type Page = {
  name: string
  title: string
  text: string
  now: (state: Pick<State, 'load' | 'outdoor' | 'hasBattery'>) => Fact[]
  small: string
  note: string
  evidence: Evidence
  source?: Source
}
const { dsx, bess, warmWater, swings, nerc } = SOURCES

/** An older design whose chips need cooler liquid, to compare with. */
export const OLDER_LIMIT = 30

export const SYSTEMS: Record<System, Page> = {
  power: {
    name: 'Power',
    title: 'From the grid to four halls',
    text: 'Two sets of switchgear buses leave the substation: one for the GPU halls and one for the network core. The halls make up more than nine tenths of the load.',
    now: ({ load }) => {
      const compute = (COMPUTE_MW * load) / 100
      const total = compute + CORE_MW
      return [
        ['From the grid', `${tenth(total)} MW: ${tenth(compute)} for the halls and ${CORE_MW} for the core`, 'calculated', dsx],
        ['At 230,000 volts', `${whole(amps(total, GRID_KV))} amps`, 'calculated', dsx],
        ['The same power at 480 volts', `${whole(amps(total, HALL_KV))} amps`, 'calculated', dsx],
        ['One hall', `${tenth(compute / 4)} MW, ${whole(amps(compute / 4, YARD_KV))} amps in its 34.5 kV loop`, 'calculated', dsx],
        ['One main switchgear', `Carries up to ${whole(SWITCHGEAR_AMPS)} amps`, 'documented', dsx],
        ['One unit', `${tenth((1000 * compute) / UNITS)} kW with its share of the cooling`, 'calculated', dsx],
      ]
    },
    small: 'Worked out from the design load. The core stays at full load here. A real site changes all the time.',
    note: 'Even at the smallest cabinet rating of 198 kW, 1,536 racks could ask for 304 MW, more than the halls get. Software keeps all racks together inside the budget, so the site can hold more GPUs that each run a little below their maximum. NVIDIA calls this MaxLPS.',
    evidence: 'calculated',
    source: dsx,
  },
  cooling: {
    name: 'Cooling',
    title: 'The weather decides',
    text: 'Dry coolers can only bring the water close to the temperature outside. Move the slider and see when the chillers have to help.',
    now: ({ outdoor }) => {
      const isHelped = needsChillers(outdoor)
      const older = needsChillers(outdoor, OLDER_LIMIT)
      return [
        ['Chillers for the racks', isHelped ? 'Running. They take off the last degrees.' : 'Off. The outside air is cool enough.', 'inferred', warmWater],
        ['Coolant without chillers', `${coolantAt(outdoor)} °C. The racks accept 45 °C.`, 'inferred', warmWater],
        ['Chips that need 30 °C coolant', older ? `Chillers on. They start above ${warmestDay(OLDER_LIMIT)} °C outside.` : 'Chillers off, because it is cold outside', 'inferred'],
        ['Air in the halls', 'The air handlers need cooler water, so some chillers can start earlier for them', 'inferred', dsx],
        ['Water that evaporates', 'None', 'documented', dsx],
      ]
    },
    small: 'Our assumption: the water leaves a dry cooler 8 °C warmer than the air and the coolant unit adds 4 °C. Real machines differ.',
    note: 'Warmer coolant saves power twice: the chillers rest and more of the site’s power is left for GPUs. NVIDIA writes that chillers may run only a few days a year in warm places.',
    evidence: 'documented',
    source: warmWater,
  },
  swings: {
    name: 'Swings',
    title: 'All GPUs breathe together',
    text: 'In training, all GPUs calculate at the same time and then wait for each other at the same time. The power of the whole site jumps with them. Batteries in the yard can smooth this for the grid.',
    now: ({ hasBattery }) => [
      ['Size of the swings', 'Tens or hundreds of megawatts at this scale', 'documented', swings],
      ['How often', 'From more than once a second to once in tens of seconds', 'documented', swings],
      ['Why it matters', 'Swings in a steady rhythm can shake generators and long power lines. Rhythms from 0.1 to 20 Hz need the most care.', 'documented', swings],
      ['The batteries now', hasBattery ? 'They give power in the peaks and charge in the gaps' : 'Off. The grid sees every swing.', 'inferred', bess],
      ['Other ways', 'Software that fills the gaps with extra work and GPUs that slow their own changes', 'documented', swings],
    ],
    small: 'The curve is an example with a gap every four seconds. It is not a measurement.',
    note: 'There is more than one opinion about the best place for batteries. NVIDIA’s site design connects them in the yard. Engineers from Microsoft, OpenAI and NVIDIA write that storage in every rack works best.',
    evidence: 'documented',
    source: swings,
  },
}
export const INCIDENT = nerc
