// The scale under the first journey.
import type { LadderScale } from '../rack3d/Ladder'
import { OPEN_STAGE, layersIn } from './layout'
import { TEXTS, whole } from './numbers'

const layers = layersIn(OPEN_STAGE)
/** How often one GPU in the middle of the line talks to each of its three groups in one step. */
export const TALKS = { team: 4 * layers * TEXTS, line: 2 * layers * TEXTS, copies: 1 }
const rung = (id: string, name: string, value: number) => ({ id, name, value, text: value === 1 ? 'Once' : `${whole(value)} times` })

export const TALK_SCALE: LadderScale = {
  title: 'How often one GPU talks in a step',
  isLog: true,
  lines: [1, 10, 100, 1000].map((value) => ({ value, text: whole(value) })),
  rungs: [
    rung('team', 'To its 7 partners in the server', TALKS.team),
    rung('line', 'To the servers before and after it', TALKS.line),
    rung('copies', 'To the other copies', TALKS.copies),
  ],
  foot: `Each line is ten times more. We calculated this for a server in the middle: ${layers} layers and ${TEXTS} texts, four talks in every layer, and one handover after each layer on the way there and on the way back.`,
}
