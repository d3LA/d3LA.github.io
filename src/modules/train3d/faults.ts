// What the rest of the job feels when something breaks. Only effects: no repair steps.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { ALL_GPUS, COPIES, GPUS_PER_COPY, TEAM } from './layout'
import { ALL_STOPS, DAYS, SAVED_TB, STOPS, whole } from './numbers'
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
export const GROUPS = ['GPUs', 'Around the GPUs'] as const
const { llama, split } = SOURCES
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
      ['Stops because of a faulty GPU', `${stops('Faulty GPU')} of ${ALL_STOPS} in ${DAYS} days`, 'documented', llama],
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
    id: 'storage',
    name: 'Slow storage',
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
]
export const faultOf = (id: FaultKind) => FAULTS.find((fault) => fault.id === id) ?? FAULTS[0]
