import type { ReactNode } from 'react'

export const MONO = 'IBM Plex Mono, ui-monospace, monospace'

type ChipProps = {
  x: number
  y: number
  w?: number
  h?: number
  label: string
  sub?: string
  fill?: string
  stroke?: string
  dim?: boolean
  labelFill?: string
}

export function Chip({
  x,
  y,
  w = 84,
  h = 52,
  label,
  sub,
  fill = 'var(--svg-chip)',
  stroke = 'var(--line-strong)',
  dim = false,
  labelFill = 'var(--text)',
}: ChipProps) {
  return (
    <g opacity={dim ? 0.34 : 1}>
      <rect x={x} y={y} width={w} height={h} rx="10" fill={fill} stroke={stroke} />
      <text
        x={x + w / 2}
        y={sub ? y + h / 2 - 4 : y + h / 2 + 4}
        textAnchor="middle"
        fill={labelFill}
        fontSize="12"
        fontFamily={MONO}
      >
        {label}
      </text>
      {sub ? (
        <text
          x={x + w / 2}
          y={y + h / 2 + 13}
          textAnchor="middle"
          fill="var(--muted)"
          fontSize="10"
          fontFamily={MONO}
        >
          {sub}
        </text>
      ) : null}
    </g>
  )
}

type FigureProps = {
  kicker: string
  title: string
  hint?: string
  children: ReactNode
  controls?: ReactNode
  caption?: ReactNode
}

export function NoteFigure({
  kicker,
  title,
  hint = 'Swipe sideways to see the full diagram.',
  children,
  controls,
  caption,
}: FigureProps) {
  return (
    <figure className="note-visual">
      <p className="kicker">{kicker}</p>
      <h3>{title}</h3>
      {controls}
      <p className="viz-hint">{hint}</p>
      <div className="viz-wrap">{children}</div>
      {caption ? <figcaption className="muted">{caption}</figcaption> : null}
    </figure>
  )
}

export function ModeToggle({
  value,
  options,
  onChange,
}: {
  value: string
  options: { id: string; label: string }[]
  onChange: (id: string) => void
}) {
  return (
    <div className="scenario-row" role="tablist" aria-label="Diagram mode">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={value === option.id}
          className={value === option.id ? 'active' : undefined}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
