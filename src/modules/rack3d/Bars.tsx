import './bars.css'

export type Row = { name: string; parts: { value: number; kind: string }[]; text: string; isNow?: boolean }
/** Bars on one scale, with the name above each bar and the value at its right end. */
export function Bars({ title, about, rows, most }: { title: string; about: string; rows: Row[]; most: number }) {
  return (
    <figure className="value-bars">
      <figcaption>
        <h3>{title}</h3>
      </figcaption>
      <div role="img" aria-label={about}>
        {rows.map(({ name, parts, text, isNow }) => (
          <div key={name} className={isNow ? 'way now' : 'way'}>
            <span>{name}</span>
            <b>{text}</b>
            <div className="value-rail">
              {parts.map(({ value, kind }) => (
                <i key={kind} className={kind} style={{ width: `${(100 * value) / most}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </figure>
  )
}
