import { FULL, OWN_LOAD, STEP_SECONDS, share, tenth, whole, type LinkSpeed, type Method } from './numbers'
import type { State } from './state'
import { LINKS, METHODS } from './systems'

type Row = { name: string; parts: { value: number; kind: string }[]; text: string; isNow?: boolean }
/** Bars on one scale, with the name above each bar and the value at its right end. */
function Bars({ title, about, rows, most }: { title: string; about: string; rows: Row[]; most: number }) {
  return (
    <figure className="region-bars">
      <figcaption>
        <h3>{title}</h3>
      </figcaption>
      <div role="img" aria-label={about}>
        {rows.map(({ name, parts, text, isNow }) => (
          <div key={name} className={isNow ? 'way now' : 'way'}>
            <span>{name}</span>
            <b>{text}</b>
            <div className="region-rail">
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

/** Seconds for one training step with each way of sharing. */
export function StepBars({ method, link }: { method: Method; link: LinkSpeed }) {
  const ways = Object.keys(METHODS) as Method[]
  const rows = ways.map((way) => {
    const value = STEP_SECONDS[link][way]
    return { name: METHODS[way], parts: [{ value, kind: 'data' }], text: link === 'open' ? 'under 6 s' : `${tenth(value)} s`, isNow: way === method }
  })
  return (
    <Bars
      title={link === 'open' ? 'One training step at full speed' : `One training step at ${LINKS[link]}`}
      about={rows.map(({ name, text }) => `${name}: ${text}`).join('. ')}
      rows={rows}
      most={STEP_SECONDS[10].every}
    />
  )
}

/** How busy each campus is, with the questions that came from the east. */
export function LoadBars({ crowd }: Pick<State, 'crowd'>) {
  const { east, moved } = share(crowd)
  const rows: Row[] = [
    { name: 'Campus East', parts: [{ value: east, kind: 'data' }], text: `${whole(east)}%` },
    ...(Object.keys(OWN_LOAD) as (keyof typeof OWN_LOAD)[]).map((name) => ({
      name: `Campus ${name}`,
      parts: [{ value: OWN_LOAD[name], kind: 'data' }, { value: moved[name], kind: 'moved' }],
      text: `${whole(OWN_LOAD[name] + moved[name])}%`,
    })),
  ]
  return (
    <>
      <Bars title="How busy each campus is, an example" about={rows.map(({ name, text }) => `${name}: ${text}`).join('. ')} rows={rows} most={100} />
      <p className="swing-key">
        <span>
          <i className="data" /> Own region
        </span>
        <span>
          <i className="moved" /> From the east
        </span>
      </p>
      <p className="small">The others stop taking more at {FULL} percent.</p>
    </>
  )
}
