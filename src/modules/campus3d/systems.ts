// Run the campus: the load, the swings and the growth.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { GPUS_PER_SITE, SITES } from './layout'
import { CAMPUS_MW, GAS_MW, SITE_MW, SWING, gridAmps, megawatts, tenth, whole } from './numbers'
import { SOURCES } from './sources'
import type { State, System } from './state'

/** What the campus uses, and who gives it. */
export function supply({ load, hasGas }: Pick<State, 'load' | 'hasGas'>) {
  const need = (CAMPUS_MW * load) / 100
  const gas = hasGas ? Math.min(GAS_MW, need) : 0
  return { need, gas, grid: need - gas }
}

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

export const SYSTEMS: Record<System, SystemPage> = {
  power: {
    name: 'Power',
    title: 'Who feeds the campus',
    text: 'The grid carries most of the load and the gas turbines can take a part of it. Change the load or switch the turbines off.',
    now: (state) => {
      const { need, gas, grid } = supply(state)
      return [
        ['Campus', megawatts(need), 'calculated', SOURCES.dsx],
        ['From the turbines', megawatts(gas), 'calculated', SOURCES.tribune],
        ['From the grid', `${megawatts(grid)}, ${gridAmps(grid)} A at 500 kV`, 'calculated'],
      ]
    },
    small: 'The load counts for everything on the campus, cooling included. That is simpler than a real campus.',
    note: 'Not every campus has its own plant. Microsoft writes that its site in Atlanta has no generators or UPS for the GPUs because the grid there is so reliable.',
    evidence: 'documented',
    source: SOURCES.superfactory,
  },
  swings: {
    name: 'Swings',
    title: 'When the whole campus breathes',
    text: 'GPUs on one job calculate and wait at the same moment. The more data centers share a job, the larger the swing that reaches the grid.',
    now: ({ isStaggered }) => [
      ['Swing at Meta', '30 to 40 percent of the load', 'documented', SOURCES.meta],
      [
        'On this campus',
        `${whole(CAMPUS_MW * SWING[0])} to ${whole(CAMPUS_MW * SWING[1])} MW with one job`,
        'calculated',
        SOURCES.meta,
      ],
      isStaggered
        ? ['Four separate jobs', 'Their waits rarely meet, so the swings mostly even out', 'inferred']
        : ['One large job', 'All four data centers rise and fall together', 'inferred', SOURCES.swings],
    ],
    small: 'The curve is an example. Real jobs have their own rhythm.',
    note: 'Meta smooths the swings in several places: power limits that move slowly, batteries and capacitors in the racks and large batteries on the site.',
    evidence: 'documented',
    source: SOURCES.meta,
  },
  growth: {
    name: 'Growth',
    title: 'A campus opens in steps',
    text: 'Nobody waits for the last building. Each data center starts to work as soon as its power, cooling and network are ready.',
    now: ({ built }) => [
      ['Ready', `${built} of ${SITES} data centers`, 'inferred'],
      ['GPUs', `${built} × ${whole(GPUS_PER_SITE)} = ${whole(built * GPUS_PER_SITE)}`, 'calculated', SOURCES.dsx],
      ['Power', `${built} × ${tenth(SITE_MW)} = ${megawatts(built * SITE_MW)}`, 'calculated', SOURCES.dsx],
    ],
    small: 'The order of the buildings is our choice.',
    note: 'In Abilene the first two buildings came with more than 200 megawatts. The second phase adds six more, for 1.2 gigawatts in total.',
    evidence: 'documented',
    source: SOURCES.crusoe,
  },
}
