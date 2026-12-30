// What the rest of the job feels when something breaks. Only effects: no repair steps.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { ALL_GPUS, COPIES, GPUS_PER_COPY, TEAM } from './layout'
import { ALL_STOPS, DAYS, READ_MBPS, ROW_KW, SAVED_TB, STOPS, tenth, whole } from './numbers'
import { BOARD_KW, PANEL_KW, ROWS_PER_BOARD } from './site/layout'
import { SOURCES } from './sources'
import type { FaultKind } from './state'

type Fault = {
  id: FaultKind
  name: string
  group: (typeof GROUPS)[number]
  headline: string
  summary: string
  evidence: Evidence
  facts: Fact[]
  note: string
  noteEvidence: Evidence
  noteSource?: Source
}
export const GROUPS = ['GPUs', 'Around the GPUs', 'The building'] as const
const { llama, split, store, building, cooling } = SOURCES
const stops = (cause: string) => STOPS.find((stop) => stop.cause === cause)?.count ?? 0

export const FAULTS: Fault[] = [
  {
    id: 'slow',
    name: 'A slow GPU',
    group: 'GPUs',
    headline: 'Everybody runs at its speed',
    summary: `One GPU gets too warm and slows down. Its ${TEAM - 1} partners wait for it in every layer, the next servers wait for this one and at the end of the step ${COPIES - 1} copies wait for ours.`,
    evidence: 'inferred',
    facts: [
      ['GPUs that wait', whole(ALL_GPUS - 1), 'calculated'],
      ['How it looks', 'Like a slow network, although the network is fine', 'documented', llama],
      ['Heat matters', 'Meta saw the speed of its run change by 1 to 2 percent over the day, because warm afternoons slow the GPUs', 'documented', llama],
    ],
    note: 'No error appears anywhere. The journey “Find the slow one” shows how Meta tracks down such a GPU.',
    noteEvidence: 'documented',
    noteSource: split,
  },
  {
    id: 'dead',
    name: 'A failed GPU',
    group: 'GPUs',
    headline: 'The whole job stops',
    summary: `Without this GPU a part of every layer in its server is missing. The other ${whole(ALL_GPUS - 1)} GPUs are healthy, but they cannot finish the step.`,
    evidence: 'documented',
    facts: [
      ['Lost', 'All steps since the last checkpoint', 'documented', llama],
      ['Stops because of a faulty GPU', `${stops('Faulty GPU')} of ${ALL_STOPS} in ${DAYS} days of the run`, 'documented', llama],
      ['Stops because of its memory', `${stops('GPU memory (HBM3)')} of ${ALL_STOPS}`, 'documented', llama],
    ],
    note: `Meta’s table prints 30.1 percent for the ${stops('Faulty GPU')} faulty GPUs. Divided by ${ALL_STOPS} it is 35.3 percent, so this page uses only the counts.`,
    noteEvidence: 'calculated',
    noteSource: llama,
  },
  {
    id: 'wrong',
    name: 'A GPU that miscalculates',
    group: 'GPUs',
    headline: 'The mistake reaches every copy',
    summary: 'This GPU runs at full speed and answers in time, but one of its results is wrong. When the copies build their average, the wrong number becomes part of all of them.',
    evidence: 'inferred',
    facts: [
      ['What it is called', 'Silent data corruption, because no alarm goes off', 'documented', llama],
      ['How often', '6 of the stops in Meta’s table', 'documented', llama],
      ['Copies with the mistake', `All ${COPIES} after one step`, 'inferred'],
    ],
    note: 'A dead GPU costs some minutes. A wrong number that nobody notices can spoil the model itself, and then only an older checkpoint helps.',
    noteEvidence: 'inferred',
  },
  {
    id: 'cable',
    name: 'A switch in a rack',
    group: 'Around the GPUs',
    headline: 'Two servers drop out of the line',
    summary: 'The switch at the top of a rack fails. Both servers below it still run, but nobody can reach them. The line of this copy is broken, and with it the whole job.',
    evidence: 'inferred',
    facts: [
      ['Cut off', `${2 * TEAM} GPUs in one rack`, 'documented', llama],
      ['Their copy', `${GPUS_PER_COPY} GPUs that have no complete model any more`, 'calculated'],
      ['Stops because of a switch or cable', `${stops('Network switch or cable')} of ${ALL_STOPS}`, 'documented', llama],
    ],
    note: 'Inside a server the GPUs still talk over NVLink. They only lose the way out.',
    noteEvidence: 'inferred',
  },
  {
    id: 'text',
    name: 'Text that comes late',
    group: 'Around the GPUs',
    headline: 'The GPUs have nothing to read',
    summary: 'A few drives in the storage answer slowly. The servers that need text from them run out of it, and in the next step everybody waits for these servers.',
    evidence: 'inferred',
    facts: [
      ['Text for all GPUs', `About ${whole(READ_MBPS)} MB per second, a very small stream`, 'calculated', llama],
      ['Why it hurts anyway', 'No GPU can start a step without its text', 'inferred'],
      ['What helps', 'The data loader fetches the next text while the GPUs still work', 'documented', store],
    ],
    note: 'Meta counts slow storage among the main reasons why GPUs stand still.',
    noteEvidence: 'documented',
    noteSource: store,
  },
  {
    id: 'storage',
    name: 'Slow saving',
    group: 'Around the GPUs',
    headline: 'The risk grows with every save',
    summary: 'The storage for the checkpoints gets slow. The training goes on, but every save takes longer, so the last good state gets older and older. The next stop will cost more work.',
    evidence: 'inferred',
    facts: [
      ['All GPUs at once', `Up to ${whole(SAVED_TB)} TB, with 4 GB for each GPU`, 'calculated', llama],
      ['Meta’s storage', '2 TB per second all the time and 7 TB per second for a short while', 'documented', llama],
      ['At 2 TB per second', `About ${whole(SAVED_TB / 2)} seconds for one save`, 'calculated'],
    ],
    note: 'Meta calls these sudden waves of data a major challenge for its storage.',
    noteEvidence: 'documented',
    noteSource: llama,
  },
  {
    id: 'pause',
    name: 'Everybody pauses at once',
    group: 'Around the GPUs',
    headline: 'The power grid feels it',
    summary: 'No machine is broken. But when all GPUs wait for the same save or the same message, they stop computing in the same moment. The power that the building draws falls and then jumps back.',
    evidence: 'documented',
    facts: [
      ['Size of the swing', 'Tens of megawatts, says Meta', 'documented', llama],
      ['When it happens', 'At saves, at the start and end of a job and while everybody waits', 'documented', llama],
      ['The GPUs', 'Notice nothing', 'inferred'],
    ],
    note: 'Meta calls this a continuing challenge that grows with every larger model.',
    noteEvidence: 'documented',
    noteSource: llama,
  },
  {
    id: 'board',
    name: 'A main switchboard',
    group: 'The building',
    headline: 'Twelve rows go dark',
    summary: `A main switchboard behind the hall fails. Its generator cannot help, because the generator’s power would pass the same board. The batteries in the racks run for some minutes, then ${ROWS_PER_BOARD} copies of the model are gone and the job stops.`,
    evidence: 'inferred',
    facts: [
      ['One switchboard', `Up to ${tenth(BOARD_KW / 1000)} MW`, 'documented', building],
      ['Its share', 'A quarter of a hall in our drawing', 'inferred'],
      ['Rows on it', `${ROWS_PER_BOARD} here, with ${whole(ROWS_PER_BOARD * GPUS_PER_COPY)} GPUs`, 'calculated'],
      ['The rest of the building', 'Keeps its power, but its GPUs have to wait', 'inferred'],
    ],
    note: `A panel for ${PANEL_KW} kW can carry 10 percent too much for about 17 minutes before it opens. That leaves time to slow the servers down. Our row needs up to ${tenth(ROW_KW)} kW.`,
    noteEvidence: 'documented',
    noteSource: building,
  },
  {
    id: 'mist',
    name: 'The mist on a hot day',
    group: 'The building',
    headline: 'The whole hall gets warmer',
    summary: 'The nozzles of the mist chamber stop on a hot afternoon. The air still flows, but it reaches the servers too warm. The hottest GPUs slow down, and all others wait for them in every step.',
    evidence: 'inferred',
    facts: [
      ['Limit for the air', '30 °C', 'documented', cooling],
      ['No server is broken', 'The job goes on, only slower', 'inferred'],
      ['Seen in Meta’s run', 'Its speed changed by 1 to 2 percent over the day, because the temperature outside changes', 'documented', llama],
    ],
    note: 'One warm hall is enough to slow down a job that spans three halls.',
    noteEvidence: 'inferred',
  },
]
export const faultOf = (id: FaultKind) => FAULTS.find((fault) => fault.id === id) ?? FAULTS[0]
