import { Bars } from '../rack3d/Bars'
import { CHIPS, LINES, MLPERF, WAYS, budget, BLOCK_RATE, RUSH_SECONDS, conversations, modelGb, notesGb, readSeconds, seconds, serverGb, waitAfter, whole, writeSeconds, type Chip } from './numbers'
import type { State } from './state'
import { ANSWER, LENGTHS } from './systems'

const BOTH: Chip[] = ['h200', 'h100']

/** The time until the first word, with a front door near the person and without one. */
export function TripBars({ line, km, hasDoor }: Pick<State, 'line' | 'km' | 'hasDoor'>) {
  const most = budget({ line: '4g', km: WAYS[WAYS.length - 1].km, hasDoor: false }).first
  const rows = [true, false].map((near) => {
    const { hello, there, read, home, first } = budget({ line, km, hasDoor: near })
    return {
      name: near ? 'With a front door nearby' : 'Without one',
      isNow: near === hasDoor,
      text: `${whole(first)} ms`,
      parts: [{ value: hello, kind: 'hello' }, { value: there + home, kind: 'data' }, { value: read, kind: 'moved' }],
    }
  })
  return (
    <>
      <Bars title={`Until the first word: ${LINES[line].name}`} about={rows.map(({ name, text }) => `${name}: ${text}`).join('. ')} rows={rows} most={most} />
      <Key items={[['hello', 'Greeting'], ['data', 'On the way'], ['moved', 'GPUs read']]} />
    </>
  )
}

/** The memory of eight GPUs: the model first, then the notes. */
export function MemoryBars({ chip, bits, tokens }: Pick<State, 'chip' | 'bits' | 'tokens'>) {
  const rows = BOTH.map((id) => {
    const [size, model] = [serverGb(id), modelGb(bits)]
    const fits = model <= size
    const notes = conversations(id, bits, tokens) * notesGb(tokens)
    return {
      name: `Eight ${CHIPS[id].name}`,
      isNow: id === chip,
      text: fits ? `${whole(size)} GB` : `${whole(model)} of ${whole(size)} GB`,
      parts: fits
        ? [{ value: model, kind: 'data' }, { value: notes, kind: 'moved' }, { value: size - model - notes, kind: 'rest' }]
        : [{ value: size, kind: 'data' }, { value: model - size, kind: 'broken' }],
    }
  })
  return (
    <>
      <Bars title="Memory of one server" about={rows.map(({ name, text }) => `${name}: ${text}`).join('. ')} rows={rows} most={serverGb('h200')} />
      <Key items={[['data', 'Model'], ['moved', 'Notes'], ['rest', 'Free'], ...(modelGb(bits) > serverGb('h100') ? [['broken', 'Does not fit'] as [string, string]] : [])]} />
    </>
  )
}

/** The time for one answer on both chips. */
export function SpeedBars({ tokens }: Pick<State, 'tokens'>) {
  const longest = LENGTHS[LENGTHS.length - 1]
  const total = (id: Chip, length: number) => readSeconds(length) + ANSWER * writeSeconds(id, length)
  const rows = BOTH.map((id) => ({
    name: CHIPS[id].name,
    isNow: id === 'h200',
    text: seconds(total(id, tokens)),
    parts: [{ value: readSeconds(tokens), kind: 'data' }, { value: ANSWER * writeSeconds(id, tokens), kind: 'moved' }],
  }))
  return (
    <>
      <Bars title="Shortest time for one answer" about={rows.map(({ name, text }) => `${name}: ${text}`).join('. ')} rows={rows} most={total('h100', longest)} />
      <Key items={[['data', 'Reads the question'], ['moved', 'Writes the answer']]} />
    </>
  )
}

function Key({ items }: { items: [kind: string, name: string][] }) {
  return (
    <p className="swing-key value-key">
      {items.map(([kind, name]) => (
        <span key={kind}>
          <i className={kind} /> {name}
        </span>
      ))}
    </p>
  )
}

export const MOST_RATE = 200
const [WIDTH, HEIGHT, LEFT, TOP, BOTTOM] = [300, 150, 34, 8, 126]

/** How long a new question waits during one minute of a rush. */
export function RushChart({ rate }: Pick<State, 'rate'>) {
  const most = waitAfter(RUSH_SECONDS, MOST_RATE)
  const x = (time: number) => LEFT + (time / RUSH_SECONDS) * (WIDTH - LEFT - 8)
  const y = (wait: number) => BOTTOM - (wait / most) * (BOTTOM - TOP)
  const wait = waitAfter(RUSH_SECONDS, rate)
  return (
    <figure className="infer-chart">
      <figcaption>
        <h3>Wait of a new question</h3>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`During one minute with ${rate} questions per second the wait grows from 0 to ${wait ? seconds(wait) : '0 seconds'}. The block can answer ${whole(BLOCK_RATE)} per second. The MLPerf limit is ${MLPERF.first} seconds.`}
      >
        {[0, 20, 40, 60].map((value) => (
          <g key={value}>
            <line className="grid" x1={LEFT} x2={WIDTH - 8} y1={y(value)} y2={y(value)} />
            <text x={LEFT - 6} y={y(value) + 4} textAnchor="end">
              {value}
            </text>
          </g>
        ))}
        <line className="limit" x1={LEFT} x2={WIDTH - 8} y1={y(MLPERF.first)} y2={y(MLPERF.first)} />
        <line className={wait > MLPERF.first ? 'wait over' : 'wait'} x1={x(0)} y1={y(0)} x2={x(RUSH_SECONDS)} y2={y(wait)} />
        <text x={LEFT} y={HEIGHT - 6}>
          Start
        </text>
        <text x={WIDTH - 8} y={HEIGHT - 6} textAnchor="end">
          After 60 seconds
        </text>
      </svg>
      <p className="swing-key value-key">
        <span>
          <i className="wait" /> Seconds to wait
        </span>
        <span>
          <i className="limit" /> MLPerf limit, {MLPERF.first} seconds
        </span>
      </p>
    </figure>
  )
}
