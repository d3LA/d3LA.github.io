import { Bars } from '../rack3d/Bars'
import { ALL_STAGES, STAGES } from './layout'
import { BEST_MINUTES, count, hoursBetween, saveCost, tenth, whole } from './numbers'
import type { State } from './state'
import { SIZES } from './systems'

const [WIDTH, ROW] = [300, 9]
const LEFT = 26

/** When each server works during one pass: the free corners are the time in which it stands still. */
export function LineChart({ texts, rounds }: Pick<State, 'texts' | 'rounds'>) {
  const work = texts * rounds
  const unit = (WIDTH - LEFT) / (work + STAGES - 1)
  const height = STAGES * ROW
  return (
    <figure className="train-chart">
      <figcaption>
        <h3>When each server works</h3>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${height + 16}`}
        role="img"
        aria-label={`One row for each of ${STAGES} servers. Every server starts a little later than the one before it. The more work is on the line, the smaller the waiting at both ends.`}
      >
        {ALL_STAGES.map((stage, i) => (
          <g key={stage}>
            <rect className="idle" x={LEFT} y={i * ROW} width={WIDTH - LEFT} height={ROW - 2} />
            <rect className="busy" x={LEFT + i * unit} y={i * ROW} width={work * unit} height={ROW - 2} />
          </g>
        ))}
        {[1, STAGES].map((stage) => (
          <text key={stage} x={LEFT - 5} y={(stage - 1) * ROW + 7.5} textAnchor="end">
            {stage}
          </text>
        ))}
        <text x={LEFT} y={height + 12}>Start</text>
        <text x={WIDTH} y={height + 12} textAnchor="end">End</text>
      </svg>
      <p className="swing-key value-key">
        <span>
          <i className="busy" /> Works
        </span>
        <span>
          <i className="idle" /> Stands still
        </span>
      </p>
    </figure>
  )
}

export const MOST_MINUTES = 60
/** What saving and stopping cost together, for the chosen time and for the best one. */
export function SaveBars({ minutes }: Pick<State, 'minutes'>) {
  const most = Math.max(...[2, MOST_MINUTES].map((value) => saveCost(value).saving + saveCost(value).lost))
  const row = (name: string, value: number, isNow: boolean) => {
    const { saving, lost } = saveCost(value)
    return { name, isNow, text: `${tenth(saving + lost)}%`, parts: [{ value: saving, kind: 'data' }, { value: lost, kind: 'moved' }] }
  }
  const rows = [row(`Every ${minutes} minutes`, minutes, true), row(`Every ${whole(BEST_MINUTES)} minutes, the best point`, BEST_MINUTES, false)]
  return (
    <>
      <Bars title="Lost time" about={rows.map(({ name, text }) => `${name}: ${text}`).join('. ')} rows={rows} most={most} />
      <p className="swing-key value-key">
        <span>
          <i className="data" /> Saving
        </span>
        <span>
          <i className="moved" /> Work done twice after a stop
        </span>
      </p>
    </>
  )
}

/** One day for each size. Every mark is a stop, spread evenly. */
export function StopChart({ gpus }: Pick<State, 'gpus'>) {
  const rows = SIZES.map((size) => ({ ...size, stops: 24 / hoursBetween(size.gpus) }))
  return (
    <figure className="train-chart">
      <figcaption>
        <h3>Stops in one day</h3>
      </figcaption>
      <div role="img" aria-label={rows.map(({ name, stops }) => `${name}: ${count(stops)}`).join('. ')}>
        {rows.map(({ gpus: size, name, stops }) => (
          <div key={size} className={size === gpus ? 'day now' : 'day'}>
            <span>{name}</span>
            <b>{count(stops)}</b>
            <svg viewBox="0 0 288 12" preserveAspectRatio="none">
              <rect className="idle" width="288" height="12" />
              {Array.from({ length: Math.max(1, Math.round(stops)) }, (_, i, all = Math.max(1, Math.round(stops))) => (
                <rect key={i} className="stop" x={((i + 0.5) / all) * 288 - 0.5} width="1" height="12" />
              ))}
            </svg>
          </div>
        ))}
      </div>
      <p className="small">Each red mark is one stop. We spread them evenly over the day.</p>
    </figure>
  )
}
