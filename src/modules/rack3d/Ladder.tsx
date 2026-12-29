const LEFT = 8
const RIGHT = 292
const ROW = 40
const TOP = 6

export type LadderScale = {
  title: string
  /** The grid lines from left to right. */
  lines: { value: number; text: string }[]
  /** Each line is a fixed number of times larger than the last one. */
  isLog: boolean
  rungs: { id: string; name: string; value: number; text: string }[]
  foot: string
}

/** Values on one scale, one below the other. `now` stands out. */
export function Ladder({ scale: { title, lines, isLog, rungs, foot }, now }: { scale: LadderScale; now: string | null }) {
  const size = isLog ? Math.log10 : (value: number) => value
  const [low, high] = [size(lines[0].value), size(lines[lines.length - 1].value)]
  const place = (value: number) => LEFT + ((size(value) - low) / (high - low)) * (RIGHT - LEFT)
  const bottom = TOP + rungs.length * ROW
  return (
    <figure className="ladder">
      <figcaption>
        <h3>{title}</h3>
      </figcaption>
      <svg
        viewBox={`0 0 300 ${bottom + 20}`}
        role="img"
        aria-label={`${title}. ${rungs.map(({ name, text }) => `${name}: ${text}`).join('. ')}.`}
      >
        {lines.map(({ value, text }, i) => (
          <g key={text} className="grid">
            <line x1={place(value)} x2={place(value)} y1={TOP} y2={bottom} />
            <text
              x={place(value)}
              y={bottom + 15}
              textAnchor={i === 0 ? 'start' : i === lines.length - 1 ? 'end' : 'middle'}
            >
              {text}
            </text>
          </g>
        ))}
        {rungs.map(({ id, name, value, text }, i) => {
          const y = TOP + i * ROW
          return (
            <g key={id} className={id === now ? 'now' : undefined}>
              <text x={LEFT} y={y + 13}>
                {name}
              </text>
              <text x={RIGHT} y={y + 13} textAnchor="end" className="value">
                {text}
              </text>
              <line className="track" x1={LEFT} x2={RIGHT} y1={y + 26} y2={y + 26} />
              <circle cx={place(value)} cy={y + 26} r={id === now ? 6.5 : 4.5} />
            </g>
          )
        })}
      </svg>
      <p className="small">{foot}</p>
    </figure>
  )
}
