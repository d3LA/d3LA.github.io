const BURN_IN = [
  { errors: 'None', call: 'Return to the pool and keep watching that link' },
  { errors: 'CRC, fewer than 100 per second', call: 'Longer test. Replace the part if they keep climbing' },
  { errors: 'CRC, 100 or more per second', call: 'Replace the part' },
  { errors: 'Any replay or recovery error', call: 'Replace the part' },
  { errors: 'The link goes inactive again', call: 'Replace the part' },
]

export function BurnInRange() {
  return (
    <table className="burn-in-range">
      <thead>
        <tr>
          <th scope="col">New errors in the burn-in</th>
          <th scope="col">Call</th>
        </tr>
      </thead>
      <tbody>
        {BURN_IN.map((row) => (
          <tr key={row.errors}>
            <td>{row.errors}</td>
            <td>{row.call}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

type Part = { name: string; swap: string; suspect?: boolean }

const PATHS: { system: string; parts: Part[] }[] = [
  {
    system: 'One 8-GPU H100 server',
    parts: [
      { name: 'GPU', swap: 'One server down' },
      { name: 'GPU baseboard with 4 NVSwitches', swap: 'One server down' },
    ],
  },
  {
    system: 'One GB300 NVL72 rack',
    parts: [
      { name: 'Compute tray with 4 GPUs', swap: 'One tray out' },
      { name: 'Cable cartridge', swap: 'Every tray out and all power disconnected', suspect: true },
      { name: 'Switch tray with NVSwitches', swap: 'One tray out and all NVLink partitions deleted' },
    ],
  },
]

export function NvlinkPaths() {
  return (
    <div className="nvlink-paths">
      {PATHS.map((path) => (
        <div key={path.system}>
          <h5>{path.system}</h5>
          <ol aria-label={`NVLink path in ${path.system}`}>
            {path.parts.map((part) => (
              <li key={part.name} className={part.suspect ? 'is-suspect' : undefined}>
                <strong>{part.name}</strong>
                <span>To swap it: {part.swap}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}
