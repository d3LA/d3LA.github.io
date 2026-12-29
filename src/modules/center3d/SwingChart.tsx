import { COMPUTE_MW, CORE_MW, SITE_MW } from './numbers'

const WIDTH = 300
const [LEFT, RIGHT, TOP, BOTTOM] = [30, 296, 10, 116]
/** The curve shows this many seconds. */
const SECONDS = 24
const STEP = 0.1
/** How long all GPUs calculate and how long they wait for each other in this example. */
const WORK = 3.2
const WAIT = 0.8
/** How low the halls fall while the GPUs wait, as a share of their full load. */
const LOW = 0.35

const px = (second: number) => LEFT + (second / SECONDS) * (RIGHT - LEFT)
const py = (megawatts: number) => BOTTOM - (megawatts / 300) * (BOTTOM - TOP)
const times = Array.from({ length: SECONDS / STEP + 1 }, (_, i) => i * STEP)
/** The site: high while the GPUs work, low while they wait. */
const site = times.map((second) => {
  const isWaiting = second % (WORK + WAIT) > WORK
  return CORE_MW + COMPUTE_MW * (isWaiting ? LOW : 1)
})
const average = CORE_MW + COMPUTE_MW * ((WORK + WAIT * LOW) / (WORK + WAIT))
const line = (values: number[]) =>
  values.map((value, i) => `${i ? 'L' : 'M'}${px(times[i]).toFixed(1)} ${py(value).toFixed(1)}`).join('')

/** An example of the power over 24 seconds: what the site uses and what the grid has to give. */
export function SwingChart({ hasBattery }: { hasBattery: boolean }) {
  const drop = Math.round(COMPUTE_MW * (1 - LOW))
  const about = hasBattery
    ? `Example. The site swings by ${drop} MW every four seconds. With batteries the grid gives a steady ${Math.round(average)} MW.`
    : `Example. The site swings by ${drop} MW every four seconds and the grid has to follow.`
  return (
    <figure className="swing">
      <figcaption>
        <h3>Power over 24 seconds, an example</h3>
        <p className="swing-key">
          <span>
            <i className="site" /> The site uses
          </span>
          <span>
            <i className="grid" /> The grid gives
          </span>
        </p>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} 136`} role="img" aria-label={about}>
        {[0, 100, 200, 300].map((megawatts) => (
          <g key={megawatts}>
            <line x1={LEFT} x2={RIGHT} y1={py(megawatts)} y2={py(megawatts)} />
            <text x={LEFT - 5} y={py(megawatts) + 4} textAnchor="end">
              {megawatts}
            </text>
          </g>
        ))}
        <text x={LEFT} y={131}>
          MW
        </text>
        <text x={RIGHT} y={131} textAnchor="end">
          24 seconds
        </text>
        <path className="site" d={line(site)} />
        <path className="grid" d={hasBattery ? line(times.map(() => average)) : line(site)} />
      </svg>
      <p className="small">
        {hasBattery
          ? `The grid gives ${Math.round(average)} MW all the time. The batteries fill the gap to ${Math.round(SITE_MW)} MW and charge while the GPUs wait.`
          : `The grid has to drop and rise by ${drop} MW every four seconds.`}
      </p>
    </figure>
  )
}
