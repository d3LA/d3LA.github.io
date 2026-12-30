// Run it: waiting on the line, saving and the size of the job.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { ALL_GPUS, STAGES } from './layout'
import {
  ALL_STOPS, BEST_MINUTES, DAYS, SAVED_GB, SAVED_TB, SAVE_SECONDS, STOPS_PER_DAY, STORAGE_TBPS,
  count, hoursBetween, idleShare, saveCost, tenth, whole,
} from './numbers'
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
  source?: Source
}
const { llama, megatron } = SOURCES
/** A length of time in the unit that fits. */
export const time = (hours: number) => {
  if (hours >= 48) return `${whole(hours / 24)} days`
  return hours >= 2 ? `${tenth(hours)} hours` : `${whole(hours * 60)} minutes`
}

/** Jobs of different sizes. The larger ones are the places from the other pages. */
export const SIZES = [
  { gpus: 1024, name: '1,024' },
  { gpus: ALL_GPUS, name: `${whole(ALL_GPUS)}, Meta’s run` },
  { gpus: 110592, name: '110,592, the GB200 data center' },
  { gpus: 442368, name: '442,368, the GB200 campus' },
]

export const SYSTEMS: Record<System, SystemPage> = {
  waiting: {
    name: 'Waiting',
    title: 'How long does the line stand still?',
    text: `At the start of a step the last servers have nothing to do yet, and at the end the first ones have already finished. With more texts, or with the layers cut into more slices, the ${STAGES} servers wait less.`,
    now: ({ texts, rounds }) => [
      ['Standing still', `${whole(idleShare(texts, rounds))} percent of the step`, 'calculated', megatron],
      ['Texts for each copy', `${texts} in every step`, texts === 16 ? 'documented' : 'calculated', texts === 16 ? llama : undefined],
      ['A text passes the line', rounds === 1 ? 'Once in each direction' : `${rounds} times in each direction`, 'calculated'],
    ],
    small: 'The formula counts only this kind of waiting. It leaves out the time for sending.',
    note: 'More slices have a price: the servers send each other as many times more data. That is why nobody cuts the model as finely as possible.',
    evidence: 'documented',
    source: megatron,
  },
  saving: {
    name: 'Saving',
    title: 'How often should the job save?',
    text: 'Every save costs a little time. Every stop costs all the work since the last save. Move the slider and look for the point where both together cost least.',
    now: ({ minutes }) => {
      const { saving, lost } = saveCost(minutes)
      return [
        ['Lost at each stop', `About ${whole(minutes / 2)} minutes of work on average`, 'calculated'],
        ['Lost in a day', `${time((STOPS_PER_DAY * minutes) / 2 / 60)}, with ${tenth(STOPS_PER_DAY)} stops`, 'calculated', llama],
        ['Both together', `${tenth(saving + lost)} percent of the time`, 'calculated'],
        ['The best point', `About every ${whole(BEST_MINUTES)} minutes with these numbers`, 'calculated'],
      ]
    },
    small: `One save takes ${tenth(SAVE_SECONDS)} seconds here: ${whole(ALL_GPUS)} GPUs with ${SAVED_GB} GB each make ${whole(SAVED_TB)} TB, written at the ${STORAGE_TBPS} TB per second that Meta gives as its peak. We assume that everybody waits for it. Meta does not say how often it saved.`,
    note: 'ByteDance lets the GPUs copy their part into the memory of the server first, which takes several seconds, and go on. The slow way to storage happens beside the training.',
    evidence: 'documented',
    source: SOURCES.megascale,
  },
  size: {
    name: 'Size',
    title: 'What if the job gets larger?',
    text: 'All GPUs have to work at the same time, so one failure stops the whole job. With more GPUs that happens more often. Choose a size and see how long a job runs before something stops it.',
    now: ({ gpus }) => [
      ['GPUs in one job', whole(gpus), gpus === ALL_GPUS ? 'documented' : 'calculated', gpus === ALL_GPUS ? llama : undefined],
      ['Between two stops', `About ${time(hoursBetween(gpus))}`, 'calculated'],
      ['Stops in a day', count(24 / hoursBetween(gpus)), 'calculated'],
    ],
    small: `This assumes that every GPU causes stops as often as in Meta’s run, with ${ALL_STOPS} in the ${DAYS} days that Meta counted. Newer systems may do better or worse.`,
    note: 'This is one reason to train in separate groups that share only now and then, as on the regions page. One failure then stops one group and not all of them.',
    evidence: 'inferred',
  },
}
