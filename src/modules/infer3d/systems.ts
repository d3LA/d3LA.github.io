// Run it: what fits into the memory, how long an answer takes and a rush of questions.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { SERVERS } from './layout'
import {
  CHAT, HELLOS, LINES, MEASURED, MLPERF, BLOCK_RATE, budget, glassMs, restMs, SERVER_RATE, TOGETHER, conversations, freeGb, milliseconds, modelGb, notesGb, readSeconds, seconds, serverGb, tenth, waitAfter, whole, writeSeconds,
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
const { llama, lengths, h200, mooncake } = SOURCES
export const LENGTHS = [1000, 10000, 30000, 120000]
/** Tokens in the answer that the speed page writes. */
export const ANSWER = 500

const ms = (value: number) => `${whole(value)} milliseconds`

export const SYSTEMS: Record<System, SystemPage> = {
  trip: {
    name: 'The trip',
    title: 'Where does the time go?',
    text: 'This is the time from the tap until the first word shows. Change the connection, the distance to the data center or whether the service has a front door near the person.',
    now: (state) => {
      const { hello, there, read, first } = budget(state)
      const far = glassMs(state.km)
      return [
        ['Greeting', `${ms(hello)} for ${HELLOS} round trips to the ${state.hasDoor ? 'front door' : 'data center'}`, 'calculated', SOURCES.tcp],
        ['Way of the question', `${ms(there)}, ${ms(far)} of it in the long fiber`, 'calculated', SOURCES.latency],
        ['The GPUs read', `${ms(read)} for ${whole(CHAT.question)} tokens at best`, 'calculated', h200],
        ['Way of the first word', ms(there), 'calculated', SOURCES.latency],
        ['Until the first word', ms(first), 'calculated'],
        ['The rest of the answer', `${tenth(restMs() / 1000)} seconds for ${CHAT.answer - 1} more tokens. The distance does not change this.`, 'calculated', SOURCES.speed],
      ]
    },
    small: `We count ${LINES['4g'].ms} milliseconds from the phone to the gateway on 4G and ${LINES.fiber.ms} for fiber at home, once for each direction. Our source gives ranges and leaves open if they include both directions, so the real way can be shorter. An idle 4G phone first has to wake up its radio, which takes up to 100 milliseconds. DNS, waiting in line and the time inside each building come on top as well.`,
    note: 'The greeting is one round trip for TCP and one for TLS 1.3. An app that keeps its connection open skips it for the next question.',
    evidence: 'documented',
    source: SOURCES.tls,
  },
  memory: {
    name: 'Memory',
    title: 'How many conversations fit?',
    text: 'The model takes its place first. What is left holds the notes of the conversations. Change the GPU, the size of the numbers in the model or the length of a conversation.',
    now: ({ chip, bits, tokens }) => {
      const free = freeGb(chip, bits)
      return [
        ['Memory of eight GPUs', `${whole(serverGb(chip))} GB`, 'documented', SOURCES.server],
        ['The model', `${whole(modelGb(bits))} GB`, 'calculated', llama],
        free < 0
          ? ['Missing', `${whole(-free)} GB. One copy needs two servers.`, 'calculated', llama]
          : ['One conversation', `${tenth(notesGb(tokens))} GB of notes`, 'calculated', llama],
        ['Conversations at the same time', free < 0 ? 'None' : whole(conversations(chip, bits, tokens)), 'calculated'],
      ]
    },
    small: 'With 8 bits we count one byte for every number in the model. Meta kept a part of them at two bytes, so its version is larger. The notes use two bytes for each number here. A real server also keeps some memory for its calculations, so fewer conversations fit.',
    note: 'With 8 bits a number loses some of its precision. Meta did this for a large part of its model and saw a negligible effect on the answers.',
    evidence: 'documented',
    source: llama,
  },
  speed: {
    name: 'Speed',
    title: 'What takes longer, reading or writing?',
    text: `One person sends a question, and the server writes ${ANSWER} tokens. Both chips compute equally fast, so they need the same time to read. H200 has the faster memory, so it writes faster.`,
    now: ({ tokens }) => [
      ['Reading the question', `${seconds(readSeconds(tokens))} at best on both chips`, 'calculated', h200],
      ['One token with H200', `${milliseconds(writeSeconds('h200', tokens))} at best`, 'calculated', h200],
      ['One token with H100', `${milliseconds(writeSeconds('h100', tokens))} at best`, 'calculated', SOURCES.h100],
    ],
    small: `These are the shortest times that the chips allow. Real servers need longer: our limit for a short question on H200 is about ${whole(1 / writeSeconds('h200', 1000))} tokens per second, and NVIDIA measured ${TOGETHER.one} in October 2024.`,
    note: `Longer texts cost speed in real tests too. With its software of July 2024 NVIDIA measured for one user ${MEASURED[0].one} tokens per second with ${whole(MEASURED[0].question)} tokens in the question and ${MEASURED[2].one} with ${whole(MEASURED[2].question)}. For as many users as possible the total fell from ${MEASURED[0].many} to ${MEASURED[2].many}.`,
    evidence: 'documented',
    source: lengths,
  },
  rush: {
    name: 'Rush',
    title: 'What if everybody asks at once?',
    text: `Our block of servers can answer about ${whole(BLOCK_RATE)} short questions per second. Below that a new question starts right away. Above it a line forms, and it grows for as long as the rush lasts.`,
    now: ({ rate }) => {
      const busy = Math.min(SERVERS, Math.ceil(rate / SERVER_RATE))
      const wait = waitAfter(60, rate)
      return [
        ['Busy servers', `${busy} of ${SERVERS}`, 'calculated', lengths],
        ['In line after one minute', wait ? `${whole((rate - BLOCK_RATE) * 60)} questions` : 'Nobody', 'calculated'],
        ['A new question then waits', wait ? seconds(wait) : 'Hardly at all', 'calculated'],
        ['The wait passes 6 seconds', wait ? `After ${seconds((MLPERF.first * BLOCK_RATE) / (rate - BLOCK_RATE))} of the rush` : 'Never', 'calculated', SOURCES.mlperf],
      ]
    },
    small: `The calculation uses NVIDIA’s measurement on one DGX H200 from July 2024, ${MEASURED[0].many} tokens per second, with ${whole(MEASURED[0].question)} tokens in each question and ${MEASURED[0].answer} in each answer. Newer software reached ${TOGETHER.many} a few months later with the same way of splitting the model, and 764 with another one. The calculation treats the questions as evenly spread.`,
    note: 'Under a real overload Mooncake turns new questions away early. A person who gets a clear no can try again, and the servers do not start work that nobody waits for any more.',
    evidence: 'documented',
    source: mooncake,
  },
}
