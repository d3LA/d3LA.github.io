// What the people who ask feel when something breaks. Only effects: no repair steps.
import type { Fact } from '../hall3d/utilities'
import { SOURCES as CENTER } from '../center3d/sources'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { GPUS, SERVERS } from './layout'
import { BLOCK_AIR, BLOCK_KW, HELLOS, MLPERF, UNIT_AIR, UNIT_KW, air, glassMs, BLOCK_RATE, SERVER_RATE, conversations, modelGb, notesGb, readSeconds, seconds, tenth, whole } from './numbers'
import { TALKS, TALK_TOKENS } from './journeys'
import { AIR_UNITS, BLOCKS } from './site/layout'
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
export const GROUPS = ['On the way', 'In the building', 'In one server', 'In the whole block'] as const
const { vllm, sarathi, mooncake, splitwise, mlperf, lengths, electrical } = SOURCES
const LONG = 120000
/** An example for a longer way, in kilometers. */
const MORE = 1000

export const FAULTS: Fault[] = [
  {
    id: 'cut',
    name: 'A cut fiber',
    group: 'On the way',
    headline: 'The other route takes over',
    summary: 'An excavator cuts the cable on one of the long routes. The routers at both ends notice that the light is gone and send everything over the other route.',
    evidence: 'inferred',
    facts: [
      ['What the person sees', 'A short pause. What was on the cut fiber has to be sent again.', 'inferred'],
      ['A longer route', `Each ${whole(MORE)} kilometers more cost ${glassMs(MORE)} milliseconds in each direction`, 'calculated', SOURCES.latency],
      ['The data center', 'Every machine is healthy', 'inferred'],
    ],
    note: 'One cut can hit many companies. In a study of the long lines in the US, more than half of the conduits were shared by at least four large providers.',
    noteEvidence: 'documented',
    noteSource: SOURCES.tubes,
  },
  {
    id: 'door',
    name: 'A dark front door',
    group: 'On the way',
    headline: 'The next city takes over',
    summary: 'The site of the service near the person loses its power. The network then leads new questions to a front door in another city.',
    evidence: 'inferred',
    facts: [
      ['What the person sees', 'An answer that was on its way breaks off. The app has to connect again.', 'inferred'],
      ['A longer greeting', `With a front door ${whole(MORE)} kilometers away the ${HELLOS} round trips take ${whole(HELLOS * 2 * glassMs(MORE))} milliseconds more`, 'calculated', SOURCES.latency],
      ['The GPUs', 'Healthy. They get the same questions over another way.', 'inferred'],
    ],
    note: 'Many places can share one address. When one of them goes dark, the network finds the next one. This is called anycast.',
    noteEvidence: 'documented',
    noteSource: SOURCES.anycast,
  },
  {
    id: 'names',
    name: 'No answer from DNS',
    group: 'On the way',
    headline: 'The question never leaves',
    summary: 'The directory of the phone company does not answer. Without an address the phone does not know where to send the question.',
    evidence: 'inferred',
    facts: [
      ['What the person sees', 'An error, as if the whole service were down', 'inferred'],
      ['Phones that asked before', 'Go on for a while, because the answer is remembered', 'inferred', SOURCES.dns],
      ['The data center', 'Sees fewer questions and no error', 'inferred'],
    ],
    note: 'Every DNS answer says how long it may be remembered. A short failure therefore stays hidden from many people.',
    noteEvidence: 'documented',
    noteSource: SOURCES.dns,
  },
  {
    id: 'grid',
    name: 'No power from outside',
    group: 'In the building',
    headline: 'Nobody notices',
    summary: 'The cable of the power company goes dead. Batteries carry the servers without a gap until the generators in the yard run and take over.',
    evidence: 'inferred',
    facts: [
      ['What the person sees', 'Nothing, if the batteries and the generators work', 'inferred'],
      ['Both are required', 'NVIDIA wants a UPS and generators behind every power line', 'documented', electrical],
      ['Batteries', 'Five minutes at full load in a design by Schneider Electric for newer racks with liquid cooling', 'documented', SOURCES.backup],
      ['Generators', 'Ten seconds is the limit for emergency systems in one US standard. A data center can choose its own.', 'documented', SOURCES.engines],
      ['Cooling', 'Vertiv’s plan shows only the servers behind the batteries. The air units would then wait for the generators.', 'inferred', SOURCES.vertiv],
      ['A better way', 'The maker of the air units advises a UPS for them and for the condensers, so the cooling goes on', 'documented', SOURCES.airUnit],
    ],
    note: 'One NVIDIA design for large sites leaves out the UPS for the GPU racks. The data center page shows it.',
    noteEvidence: 'documented',
    noteSource: CENTER.dsx,
  },
  {
    id: 'line',
    name: 'A dead power line',
    group: 'In the building',
    headline: 'All servers go on',
    summary: 'The battery backup on line B fails, and the way around it fails too. The busway and the strips behind it go dark. Every server loses two of its six power supplies. It needs four.',
    evidence: 'documented',
    facts: [
      ['Power supplies left', 'Four of six in every server of the block', 'documented', electrical],
      ['Lines A and C', 'Each now carries half of the load instead of a third', 'calculated', electrical],
      ['One more failure', 'Two supplies are left, and the servers shut down', 'documented', electrical],
    ],
    note: 'With only two lines, three of the six supplies would hang on each. One dead line would then stop every server. That is why this design has three.',
    noteEvidence: 'documented',
    noteSource: electrical,
  },
  {
    id: 'fan',
    name: 'A broken air unit',
    group: 'In the building',
    headline: 'The others blow harder',
    summary: 'One air unit stops. The others press more air into the same space under the floor, so the cold aisles still get enough.',
    evidence: 'inferred',
    facts: [
      ['For each block', 'Three units, one of them spare', 'documented', SOURCES.vertiv],
      ['Two units take away', `${2 * UNIT_KW} kW. The share of one block is about ${whole(BLOCK_KW)} kW of heat.`, 'calculated', SOURCES.airUnit],
      ['The other eleven move', `${air((AIR_UNITS - 1) * UNIT_AIR.large)} with the larger fans`, 'calculated', SOURCES.airUnit],
      ['The hall needs', `${air(BLOCKS * BLOCK_AIR)} at full power`, 'calculated', SOURCES.facility],
    ],
    note: `A unit takes away ${UNIT_KW} kW when the air comes back at 35 °C and it is 35 °C outside. With cooler air coming back it takes less.`,
    noteEvidence: 'documented',
    noteSource: SOURCES.airUnit,
  },
  {
    id: 'full',
    name: 'A full memory',
    group: 'In one server',
    headline: 'Some answers stop in the middle',
    summary: 'The notes of all conversations fill the memory of the GPUs. The server has to pause the newest ones, although every part of it is healthy.',
    evidence: 'documented',
    facts: [
      ['What the person sees', 'The text stops and goes on later', 'inferred', vllm],
      ['Long conversations at once', `Up to ${TALKS}, with ${whole(TALK_TOKENS)} tokens each`, 'calculated', mlperf],
      ['The other servers', 'Notice nothing', 'inferred'],
    ],
    note: 'The GPUs look busy and no error appears. The number of waiting questions tells more about this than the load of the GPUs.',
    noteEvidence: 'inferred',
  },
  {
    id: 'slow',
    name: 'A slow GPU',
    group: 'In one server',
    headline: 'One server reads slowly',
    summary: `One GPU gets too warm and slows down. Its ${GPUS - 1} partners wait for it in every layer, so people whose question lands on this server wait longer for the first word.`,
    evidence: 'inferred',
    facts: [
      ['GPUs that wait', `${GPUS - 1}, all in the same server`, 'calculated'],
      ['Servers that go on as before', `${SERVERS - 1} of ${SERVERS}`, 'calculated'],
      ['Why the reading', 'It needs computing power. Writing depends on the memory and changed little when Microsoft halved the power limit.', 'documented', splitwise],
    ],
    note: 'In training the same slow GPU holds up all 16,384. Here the copies of the model do not wait for each other.',
    noteEvidence: 'inferred',
  },
  {
    id: 'dead',
    name: 'A failed GPU',
    group: 'In one server',
    headline: 'One server drops out',
    summary: `Without this GPU a part of every layer is missing, so the server cannot write another token. The notes of its conversations are lost with it. Other servers have to read those texts again.`,
    evidence: 'inferred',
    facts: [
      ['Lost', 'The notes of all conversations on this server', 'inferred'],
      ['Left in the block', `${SERVERS - 1} of ${SERVERS} servers, about ${whole((SERVERS - 1) * SERVER_RATE)} short questions per second instead of ${whole(BLOCK_RATE)}`, 'calculated', lengths],
      ['Before it can serve again', `The model has to move in again, ${whole(modelGb(8))} GB`, 'calculated'],
    ],
    note: 'People who ask later notice little. The ones who were in the middle of an answer wait until another server has caught up.',
    noteEvidence: 'inferred',
  },
  {
    id: 'rush',
    name: 'A sudden rush',
    group: 'In the whole block',
    headline: 'The wait before the first word grows',
    summary: 'Something is in the news and twice as many people ask as the block can serve. Every server is full. New questions stand in line, and the line grows every second.',
    evidence: 'inferred',
    facts: [
      ['The block answers', `About ${whole(BLOCK_RATE)} short questions per second`, 'calculated', lengths],
      ['With twice as many', `A new question waits longer than ${MLPERF.first} seconds after ${MLPERF.first} seconds of the rush`, 'calculated', mlperf],
      ['Answers that have begun', 'Go on at almost the same speed', 'inferred'],
    ],
    note: 'Mooncake guesses early whether a question can still be answered in time. If it cannot, the service says no before any GPU works on it.',
    noteEvidence: 'documented',
    noteSource: mooncake,
  },
  {
    id: 'long',
    name: 'One very long question',
    group: 'In one server',
    headline: 'Everybody else sees a pause',
    summary: `Somebody adds a whole book to the question, ${whole(LONG)} tokens. While the GPUs read it, the other answers on this server stand still.`,
    evidence: 'documented',
    facts: [
      ['Reading it', `At least ${seconds(readSeconds(LONG))}`, 'calculated'],
      ['Its notes', `${whole(notesGb(LONG))} GB, as much as ${whole(LONG / TALK_TOKENS)} of the long MLPerf conversations`, 'calculated'],
      ['Room for such questions', `${conversations('h200', 8, LONG)} at the same time`, 'calculated'],
    ],
    note: 'Sarathi-Serve reads such a question in pieces, one in every step. The other answers then slow down a little and never stop.',
    noteEvidence: 'documented',
    noteSource: sarathi,
  },
  {
    id: 'router',
    name: 'A router that plays favorites',
    group: 'In the whole block',
    headline: 'One server is full and 31 have time',
    summary: 'The router sends every question with the same beginning to the server that already has the notes for it. When that text gets popular, this server drowns in work.',
    evidence: 'inferred',
    facts: [
      ['What one server answers', `About ${tenth(SERVER_RATE)} short questions per second`, 'calculated', lengths],
      ['What the block could answer', whole(BLOCK_RATE), 'calculated', lengths],
      ['Every machine', 'Healthy. No alarm goes off.', 'inferred'],
    ],
    note: 'Mooncake copies popular notes to more servers, so the router has a choice again.',
    noteEvidence: 'documented',
    noteSource: mooncake,
  },
]
FAULTS.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
export const faultOf = (id: FaultKind) => FAULTS.find((fault) => fault.id === id) ?? FAULTS[0]
