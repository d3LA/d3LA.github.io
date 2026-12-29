import { EVIDENCE, SOURCES, type Evidence, type Fact, type SourceId } from './facts'

const NAMES = /(ConnectX-7|BlueField-3|NVLink-C2C)/

/** Keeps a number with its unit and a product name in one piece at the end of a line. */
export function Text({ children }: { children: string }) {
  const joined = children.replace(/(\d) (TB\/s|GB\/s|Gb\/s|GB|TB|kW|GPUs|V DC|A at|°C|L\/min|MVA|MW)/g, '$1\u00a0$2')
  return joined.split(NAMES).map((piece, i) =>
    NAMES.test(piece) ? (
      <span key={i} className="nw">
        {piece}
      </span>
    ) : (
      piece
    ),
  )
}

/** A document, or the name of one from the rack's own list. */
type Source = SourceId | { title: string; url: string }

/** Says how we know something, with a link when one source holds the fact. */
export function EvidenceTag({ evidence, source }: { evidence: Evidence; source?: Source }) {
  const className = `ev ${evidence}`
  if (!source) return <span className={className}>{EVIDENCE[evidence]}</span>
  const { title, url } = typeof source === 'string' ? SOURCES[source] : source
  return (
    <a className={className} href={url} target="_blank" rel="noopener" title={title}>
      {EVIDENCE[evidence]}
    </a>
  )
}

type Row = Fact | [name: string, value: string, evidence: Evidence, source?: Source]

export function FactList({ facts }: { facts: Row[] }) {
  return (
    <dl className="facts">
      {facts.map(([name, value, evidence, source]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            <Text>{value}</Text> <EvidenceTag evidence={evidence} source={source} />
          </dd>
        </div>
      ))}
    </dl>
  )
}
