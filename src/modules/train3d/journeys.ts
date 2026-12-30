// The stories from one training run: the whole path of the data, a normal step, a GPU that fails, the search for a
// slow one, the power and the air.
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { ALL_GPUS, COPIES, LAYERS, STAGES, TEAM, layersIn } from './layout'
import { ALL_STOPS, DAYS, HANDOVER_MB, HOURS_BETWEEN, PART_GB, ROUNDS, STEP_SECONDS, STEP_TOKENS, TEXTS, TEXT_TOKENS, tenth, whole } from './numbers'
import { SOURCES } from './sources'
import { AIR_WAY, POWER_WAY } from './site/journeys'
import type { Journey } from './state'
import { WHOLE_PATH } from './wholePath'

/** The number on the drawing, which changes while the light moves. */
export type Count = { from: number; to: number; what: string; digits?: number }
export type SceneName =
  | 'read' | 'team' | 'line' | 'back' | 'agree' | 'improve'
  | 'works' | 'fails' | 'waits' | 'stops' | 'loads' | 'again'
  | 'late' | 'copy' | 'server' | 'gpu'
  | 'raw' | 'clean' | 'tokens' | 'store' | 'load' | 'learn' | 'repeat' | 'save' | 'average' | 'school' | 'pack' | 'leave'
  | 'grid' | 'boards' | 'engine' | 'panels' | 'panel' | 'bar' | 'gap' | 'limit'
  | 'fresh' | 'filter' | 'wet' | 'down' | 'through' | 'out'
export type Step = {
  scene: SceneName
  title: string
  text: string
  note: string
  evidence: Evidence
  source?: Source
  count?: Count
  /** Which of the three groups talks here. */
  group?: 'team' | 'line' | 'copies'
  /** Where a visitor can go on from here: another journey or another page. */
  go?: { text: string; journey?: Journey; to?: string }
}
export type JourneyPage = { name: string; intro: string; steps: Step[] }
const { llama, split, megatron, megascale } = SOURCES

export const JOURNEYS: Record<Journey, JourneyPage> = {
  data: WHOLE_PATH,
  step: {
    name: 'One step',
    intro: `One training step on ${whole(ALL_GPUS)} GPUs, from new text to a slightly better model.`,
    steps: [
      {
        scene: 'read',
        title: 'Every copy reads its own text',
        text: `The job holds ${COPIES} copies of the model. In each step every copy reads ${TEXTS} pieces of text that no other copy gets, with ${whole(TEXT_TOKENS)} tokens in each piece.`,
        note: `Together that makes ${whole(STEP_TOKENS)} tokens. Meta rounds this to 16 million.`,
        evidence: 'documented',
        source: llama,
        count: { from: 0, to: STEP_TOKENS, what: 'Tokens in this step' },
      },
      {
        scene: 'team',
        group: 'team',
        title: `${TEAM} GPUs work on the same layer`,
        text: `The model is too large for one GPU, so the ${TEAM} GPUs of a server split every layer. Each one works out its share, and then they put the shares together over NVLink. Nobody can go on before that is done.`,
        note: 'They talk four times in every layer. That is why this group stays inside one server, on the fastest links.',
        evidence: 'documented',
        source: split,
        count: { from: 0, to: 4, what: 'Talks in one layer' },
      },
      {
        scene: 'line',
        group: 'line',
        title: 'The text runs down the line',
        text: `${STAGES} servers share the ${LAYERS} layers. When a server has finished a layer, it hands the result to the next one, about ${whole(HANDOVER_MB)} megabytes for each piece of text.`,
        note: `Most servers hold ${layersIn(2)} layers that do not follow each other, so a text passes the line ${ROUNDS} times. We worked this out from Meta’s description.`,
        evidence: 'calculated',
        source: llama,
        count: { from: 0, to: LAYERS, what: 'Layers done' },
      },
      {
        scene: 'back',
        group: 'line',
        title: 'The mistakes run back',
        text: 'At the end the model has guessed the next token everywhere. The difference from the real text now runs back through the same servers, and every GPU notes how its part should change.',
        note: 'Many texts are on the line at the same time, so most servers work while they wait for the next one.',
        evidence: 'documented',
        source: megatron,
        count: { from: LAYERS, to: 0, what: 'Layers left' },
      },
      {
        scene: 'agree',
        group: 'copies',
        title: `${COPIES} copies agree`,
        text: `Every copy learned something else. GPUs that hold the same part of the model now exchange their notes across all ${COPIES} copies and use the average.`,
        note: 'This happens once in a step, and most of it can hide behind the computing. So this group may be spread over the slower network.',
        evidence: 'documented',
        source: split,
        count: { from: 1, to: COPIES, what: 'Copies that agree' },
      },
      {
        scene: 'improve',
        title: 'All copies are the same again',
        text: `Every GPU changes its ${tenth(PART_GB)} gigabytes of the model in the same way as its partners. The next step can start.`,
        note: `A step takes about ${whole(STEP_SECONDS)} seconds. We worked that out from the speed that Meta reports.`,
        evidence: 'calculated',
        source: llama,
        count: { from: 0, to: Math.round(STEP_SECONDS), what: 'Seconds for one step' },
      },
    ],
  },
  failure: {
    name: 'A GPU fails',
    intro: `For ${DAYS} days, a part of the run, Meta counted every unexpected stop and found ${ALL_STOPS}. This is what one of them looks like.`,
    steps: [
      {
        scene: 'works',
        title: 'The job runs',
        text: `All ${whole(ALL_GPUS)} GPUs move from step to step together. From time to time each one saves its part of the model to storage. Such a saved state is called a checkpoint.`,
        note: 'A checkpoint takes between 1 megabyte and 4 gigabytes for each GPU.',
        evidence: 'documented',
        source: llama,
      },
      {
        scene: 'fails',
        title: 'One GPU stops answering',
        text: 'A GPU in this server fails in the middle of a step. Its seven partners wait for its share of the layer, which never comes.',
        note: `Meta counted 148 stops because of a faulty GPU and 72 more because of its memory, out of ${ALL_STOPS}.`,
        evidence: 'documented',
        source: llama,
      },
      {
        scene: 'waits',
        title: 'The wait spreads',
        text: 'The next server gets nothing to work on, so the whole line stands still. At the end of the step the other copies wait for this one.',
        note: `One GPU holds up ${whole(ALL_GPUS - 1)} others. All of them still work, but none can go on.`,
        evidence: 'calculated',
        source: llama,
        count: { from: 1, to: ALL_GPUS, what: 'GPUs that stand still' },
      },
      {
        scene: 'stops',
        title: 'A missing heartbeat ends the wait',
        text: 'Every server sends a short sign of life to a control program. When one stays silent for too long, the program ends the job, checks the machines and takes the bad one out.',
        note: 'ByteDance describes this for its own training system. Meta says its jobs end by themselves after a time limit.',
        evidence: 'documented',
        source: megascale,
      },
      {
        scene: 'loads',
        title: 'Everybody goes back',
        text: 'A healthy server takes the empty place. Then every GPU loads its part from the last checkpoint. The steps since then are lost and have to be done again.',
        note: 'That is why Meta wants checkpoints often and wants each one to be quick.',
        evidence: 'documented',
        source: llama,
      },
      {
        scene: 'again',
        title: 'The job runs again',
        text: `This happened about every ${whole(HOURS_BETWEEN)} hours. The run still did useful work for more than 90 percent of the time, and larger work by hand was needed only three times.`,
        note: 'Meta made starting and saving faster and let programs find the cause.',
        evidence: 'documented',
        source: llama,
      },
    ],
  },
  search: {
    name: 'Find the slow one',
    intro: 'A slow GPU is harder to find than a dead one, because it still answers. Meta searches from the outside to the inside.',
    steps: [
      {
        scene: 'late',
        title: 'Every step takes longer',
        text: 'No alarm goes off and every GPU works. But all steps take longer, because everybody waits for the slowest one.',
        note: 'Meta writes that a single slow GPU can hold back thousands of others and often looks like a slow network.',
        evidence: 'documented',
        source: llama,
        count: { from: ALL_GPUS, to: ALL_GPUS, what: 'GPUs to search' },
      },
      {
        scene: 'copy',
        title: 'Which copy is last?',
        text: `The search starts with the largest groups. When the ${COPIES} copies meet at the end of a step, one arrives last. The others have waited for it.`,
        note: 'The slow one can be recognized by its short talks. It comes last, so it never waits.',
        evidence: 'documented',
        source: split,
        count: { from: ALL_GPUS, to: TEAM * STAGES, what: 'GPUs to search' },
      },
      {
        scene: 'server',
        title: 'Which server holds up the line?',
        text: `Inside this copy the same question goes to the ${STAGES} servers. All servers behind the slow one get their work late.`,
        note: 'A server can look slow only because it waits for another one. So the search always goes on to the next smaller group.',
        evidence: 'documented',
        source: split,
        count: { from: TEAM * STAGES, to: TEAM, what: 'GPUs to search' },
      },
      {
        scene: 'gpu',
        title: 'Which GPU is it?',
        text: `${TEAM} GPUs are left. Seven of them wait at every talk and one does not. Now somebody can look closely at this GPU and find the reason, in the machine or in the software.`,
        note: `Three questions were enough to get from ${whole(ALL_GPUS)} GPUs to one.`,
        evidence: 'documented',
        source: split,
        count: { from: TEAM, to: 1, what: 'GPUs to search' },
      },
    ],
  },
  power: POWER_WAY,
  air: AIR_WAY,
}
