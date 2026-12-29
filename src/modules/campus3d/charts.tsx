import { ALL_SITES } from './layout'
import { CAMPUS_MW, SITE_MW, SWING, megawatts, whole } from './numbers'
import type { State } from './state'
import { supply } from './systems'

/** Who gives how much of the load. */
export function SupplyBar(props: Pick<State, 'load' | 'hasGas'>) {
  const { need, gas, grid } = supply(props)
  const share = (value: number) => `${(100 * value) / CAMPUS_MW}%`
  return (
    <figure className="supply">
      <figcaption>
        <h3>Power for the campus</h3>
      </figcaption>
      <div className="bar" role="img" aria-label={`The campus uses ${megawatts(need)}: ${megawatts(grid)} from the grid and ${megawatts(gas)} from the turbines.`}>
        <span className="grid" style={{ width: share(grid) }} />
        <span className="gas" style={{ width: share(gas) }} />
      </div>
      <p className="swing-key">
        <span>
          <i className="grid" /> Grid, {megawatts(grid)}
        </span>
        <span>
          <i className="gas" /> Turbines, {megawatts(gas)}
        </span>
      </p>
    </figure>
  )
}

const WIDTH = 300
const [LEFT, RIGHT, TOP, BOTTOM] = [38, 296, 10, 116]
const SECONDS = 24
/** How long all GPUs of a job calculate and how long they wait for each other in this example. */
const WORK = 3.2
const WAIT = 0.8
/** The power falls by this share while they wait. */
const DROP = (SWING[0] + SWING[1]) / 2
/** When each of the four separate jobs starts, in seconds. */
const STARTS = [0, 1.1, 2.3, 3.2]
const times = Array.from({ length: 241 }, (_, i) => i / 10)
const siteAt = (second: number) => SITE_MW * ((second + 40) % (WORK + WAIT) > WORK ? 1 - DROP : 1)
const curve = (isStaggered: boolean) =>
  times.map((second) => ALL_SITES.reduce((sum, _, i) => sum + siteAt(isStaggered ? second - STARTS[i] : second), 0))
const px = (second: number) => LEFT + (second / SECONDS) * (RIGHT - LEFT)
const py = (value: number) => BOTTOM - (value / 1200) * (BOTTOM - TOP)

/** An example of what the campus uses over 24 seconds. */
export function CampusSwing({ isStaggered }: { isStaggered: boolean }) {
  const values = curve(isStaggered)
  const swing = whole(Math.max(...values) - Math.min(...values))
  const about = isStaggered
    ? `Four separate jobs wait at different moments, so the campus swings by ${swing} MW.`
    : `One job makes the whole campus swing by ${swing} MW every four seconds.`
  return (
    <figure className="swing">
      <figcaption>
        <h3>Power over 24 seconds, an example</h3>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} 136`} role="img" aria-label={`Example. ${about}`}>
        {[0, 400, 800, 1200].map((value) => (
          <g key={value}>
            <line x1={LEFT} x2={RIGHT} y1={py(value)} y2={py(value)} />
            <text x={LEFT - 5} y={py(value) + 4} textAnchor="end">
              {whole(value)}
            </text>
          </g>
        ))}
        <text x={LEFT} y={131}>
          MW
        </text>
        <text x={RIGHT} y={131} textAnchor="end">
          24 seconds
        </text>
        <path className="site" d={values.map((value, i) => `${i ? 'L' : 'M'}${px(times[i]).toFixed(1)} ${py(value).toFixed(1)}`).join('')} />
      </svg>
      <p className="small">{about}</p>
    </figure>
  )
}
