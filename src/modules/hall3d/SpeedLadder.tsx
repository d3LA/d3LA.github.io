import { SPEEDS, type Level } from './journeys'

// The scale runs from 10 to 10,000 GB/s. Every line is ten times the one before.
const LINES = [10, 100, 1000, 10000]
const LEFT = 8
const RIGHT = 292
const ROW = 40
const TOP = 6
const place = (gigabytes: number) => LEFT + ((Math.log10(gigabytes) - 1) / 3) * (RIGHT - LEFT)

/** How fast one GPU can send at each level, on a scale where each line is ten times the last. */
export function SpeedLadder({ level }: { level: Level | null }) {
  const bottom = TOP + SPEEDS.length * ROW
  return (
    <figure className="ladder">
      <figcaption>
        <h3>Speed for one GPU, one way</h3>
      </figcaption>
      <svg viewBox={`0 0 300 ${bottom + 20}`} role="img" aria-label={description()}>
        {LINES.map((line) => (
          <g key={line} className="grid">
            <line x1={place(line)} x2={place(line)} y1={TOP} y2={bottom} />
            <text x={place(line)} y={bottom + 15} textAnchor={line === 10 ? 'start' : line === 10000 ? 'end' : 'middle'}>
              {line === 10000 ? '10,000 GB/s' : line.toLocaleString('en-US')}
            </text>
          </g>
        ))}
        {SPEEDS.map(({ level: name, name: title, gigabytes, text }, i) => {
          const y = TOP + i * ROW
          return (
            <g key={name} className={name === level ? 'now' : undefined}>
              <text x={LEFT} y={y + 13}>
                {title}
              </text>
              <text x={RIGHT} y={y + 13} textAnchor="end" className="value">
                {text}
              </text>
              <line className="track" x1={LEFT} x2={RIGHT} y1={y + 26} y2={y + 26} />
              <circle cx={place(gigabytes)} cy={y + 26} r={name === level ? 6.5 : 4.5} />
            </g>
          )
        })}
      </svg>
      <p className="small">Each line on the scale is ten times faster than the one before it.</p>
    </figure>
  )
}

const description = () => `Speed for one GPU, one way. ${SPEEDS.map(({ name, text }) => `${name}: ${text}`).join('. ')}.`
