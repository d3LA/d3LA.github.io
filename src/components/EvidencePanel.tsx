import { EVIDENCE, KIT } from '../data/faults'

function sourceName(url: string): string {
  const target = url.replace(/^https:\/\/web\.archive\.org\/web\/\d+\//, '')
  return new URL(target).hostname.replace(/^www\./, '')
}

export function EvidencePanel({ state }: { state: keyof typeof EVIDENCE }) {
  const rows = EVIDENCE[state]
  return (
    <aside className="evidence" aria-label="Where these numbers come from">
      <p className="evidence-lead">
        Lab sample. These readings are not from a real compute node.
      </p>
      <ul className="evidence-chips">
        {rows.map((row) => (
          <li key={row.name}>
            {row.name} <span className={`evidence-label is-${row.evidence.label}`}>{row.evidence.label}</span>
          </li>
        ))}
      </ul>
      <details>
        <summary>See the source or reason for each number</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Evidence table">
          <table>
            <thead>
              <tr>
                <th>Number</th>
                <th>Value</th>
                <th>Label</th>
                <th>Source or reason</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ name, value, evidence }) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{value}</td>
                  <td>{evidence.label}</td>
                  <td>
                    {evidence.note ? <p>{evidence.note}</p> : null}
                    {evidence.calculation ? <p className="mono">{evidence.calculation}</p> : null}
                    {evidence.sources?.map((url) => (
                      <a key={url} href={url}>
                        {sourceName(url)}
                      </a>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          Fault numbers come from the <a href={KIT.url}>triage kit fault library</a> at commit{' '}
          <span className="mono">{KIT.commit}</span>.
        </p>
      </details>
    </aside>
  )
}
