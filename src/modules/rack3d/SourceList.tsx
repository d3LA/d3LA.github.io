import { SOURCES } from './facts'

export function SourceList() {
  return (
    <details>
      <summary>Sources and how to read this</summary>
      <ul>
        <li>
          <b>Documented</b>: a public source says it. <b>Calculated</b>: worked out from sourced numbers.{' '}
          <b>Inferred</b>: reasoned from the sources, open to correction.
        </li>
        <li>
          Tray, shelf and GPU numbers count from the bottom and from the left. They are this page’s own,
          because the public guides don’t map them to rack positions.
        </li>
        <li>Part positions follow NVIDIA’s pictures. Sizes are close, not exact.</li>
        {Object.values(SOURCES).map(({ title, url }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener">
              {title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}
