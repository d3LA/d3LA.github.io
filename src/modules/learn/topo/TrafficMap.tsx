import { useMemo, useState } from 'react'
import { COLUMNS, CPU_X, FAR, VIEW, Y, leafOf, line, pointAt, routeFor, wireToCpu, type Fault, type Way } from './traffic'
import { useDrawingClock } from './useDrawingClock'

const WAYS: { id: Way; label: string }[] = [
  { id: 'nic3', label: 'Try NIC 3' },
  { id: 'cpu', label: 'NIC 2 through the CPU' },
  { id: 'nvlink', label: 'NIC 2 through NVLink' },
]
const WAY_COLOR: Record<Way, string> = { nic3: 'var(--accent)', cpu: 'var(--accent-2)', nvlink: 'var(--nv)' }
const DOTS = Array.from({ length: 24 }, (_, index) => index)

function Box({ x, y, w, h, text, lit, faded }: { x: number; y: number; w: number; h: number; text: string; lit?: string; faded?: boolean }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="8" fill="var(--svg-chip)" stroke={lit ?? 'var(--line-strong)'} strokeWidth={lit ? 3 : 1.4} strokeDasharray={faded ? '5 5' : undefined} />
      <text x={x} y={y + 6} textAnchor="middle" fill={faded ? 'var(--muted)' : 'var(--text)'} fontSize="18" fontFamily="IBM Plex Mono, monospace">
        {text}
      </text>
    </g>
  )
}

/** One transfer from Server 1 to Server 2, stop by stop. */
export function TrafficMap({ fault, title, text }: { fault: Fault; title: string; text: string }) {
  const [way, setWay] = useState<Way>('nic3')
  const [distance, setDistance] = useState(0)
  const [lastFault, setLastFault] = useState(fault)
  if (lastFault !== fault) {
    setLastFault(fault)
    setWay('nic3')
    setDistance(0)
  }

  const route = useMemo(() => routeFor(fault, way), [fault, way])
  const { watch, moving, still, play } = useDrawingClock((seconds) => {
    const pace = fault === 'slow' ? 60 : 150
    // The dots keep flowing for a while before the trip starts again.
    setDistance((old) => (old > route.length + 420 * (pace / 150) ? 0 : old + seconds * pace))
  })
  const shown = still ? route.length : distance
  const now = route.stops.reduce((found, stop, index) => (shown >= stop.at - 0.5 ? index : found), 0)
  const color = WAY_COLOR[way]

  function nextStop() {
    const next = route.stops.find((stop) => stop.at > shown + 1)
    play(false)
    setDistance(next ? next.at : 0)
  }

  const head = pointAt(route.points, Math.min(shown, route.length))
  const lit = (name: string) => (route.stops[now].name === name ? color : undefined)

  return (
    <div className="viz-stage">
      <div className="traffic-map">
        {fault === 'dead' ? (
          <div className="preset-row" role="group" aria-label="Way out for GPU 3">
            {WAYS.map((item) => (
              <button key={item.id} type="button" aria-pressed={way === item.id} className={way === item.id ? 'active' : undefined} onClick={() => { setWay(item.id); setDistance(0) }}>
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
        <svg ref={watch} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} role="img" aria-label={`${title}. ${route.stops.map((stop) => stop.name).join(', then ')}${route.blocked ? ', and the data stops there' : ''}.`}>
          <rect x="4" y="222" width="432" height="434" rx="14" fill="none" stroke="var(--line-strong)" />
          <text x="20" y="642" fill="var(--muted)" fontSize="16">Server 1</text>

          <g stroke="var(--line-strong)" strokeWidth="2" fill="none">
            {COLUMNS.map((x, column) => (
              <g key={x}>
                <path d={`M ${x} ${Y.spine} V ${Y.leaf}`} />
                <path d={`M ${x + FAR.port} ${Y.leaf} V ${Y.far}`} />
                <path d={`M ${x} ${Y.nic} V ${Y.gpu}`} />
                <path d={`M ${line(wireToCpu(column))}`} />
                <path d={`M ${x} ${Y.gpu} V ${Y.nvswitch}`} stroke="var(--nv)" />
                <path d={`M ${x} ${Y.nic} L ${COLUMNS[leafOf(column, fault)]} ${Y.leaf}`} stroke={leafOf(column, fault) === column ? undefined : 'var(--red)'} strokeWidth={leafOf(column, fault) === column ? 2 : 4} />
              </g>
            ))}
          </g>

          <path d={`M ${line(route.points)}`} fill="none" stroke={color} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${Math.max(0.1, Math.min(shown, route.length))} ${route.length + 50}`} />

          <g fill={color}>
            {DOTS.map((dot) => {
              const place = (route.blocked ? Math.min(shown, route.length) : shown) - (dot + 1) * 30
              if (place <= 0 || place >= route.length) return null
              const [x, y] = pointAt(route.points, place)
              return <circle key={dot} cx={x} cy={y} r="5" stroke="var(--svg-panel)" strokeWidth="1.5" />
            })}
          </g>
          <circle cx={head[0]} cy={head[1]} r="9" fill={color} stroke="var(--svg-panel)" strokeWidth="2" />

          <Box x={VIEW.width / 2} y={Y.spine} w={456} h={34} text="Spine switches" lit={lit('Spine switch')} />
          {COLUMNS.map((x, column) => (
            <g key={x}>
              <g textAnchor="middle" fontSize="16" fontFamily="IBM Plex Mono, monospace">
                <rect x={x + FAR.box - 41} y={Y.far - 23} width="82" height="46" rx="8" fill="var(--svg-chip)" stroke={lit(`Server 2, NIC ${column}`) ?? 'var(--line-strong)'} strokeWidth={lit(`Server 2, NIC ${column}`) ? 3 : 1.4} />
                <text x={x + FAR.box} y={Y.far - 4} fill="var(--muted)" fontFamily="IBM Plex Sans, sans-serif">Server 2</text>
                <text x={x + FAR.box} y={Y.far + 15} fill="var(--text)">NIC {column}</text>
              </g>
              <Box x={x} y={Y.leaf} w={92} h={36} text={`Leaf ${column}`} lit={lit(`Leaf switch ${column}`)} />
              <Box x={x} y={Y.nic} w={84} h={48} text={`NIC ${column}`} lit={lit(`NIC ${column}`)} faded={column === 3 && fault === 'dead'} />
              <Box x={x} y={Y.pcie} w={84} h={32} text={`PCIe ${column}`} lit={lit(`PCIe switch ${column}`)} />
              <Box x={x} y={Y.gpu} w={88} h={58} text={`GPU ${column}`} lit={lit(`GPU ${column}`)} />
            </g>
          ))}
          <Box x={CPU_X} y={Y.cpu} w={80} h={40} text="CPU 0" lit={lit('CPU 0')} />
          <Box x={CPU_X} y={Y.nvswitch} w={408} h={40} text="NVSwitch chips" lit={lit('NVSwitch')} />

          {fault === 'dead' ? (
            <g transform={`translate(${COLUMNS[3]} ${Y.pcie - 50})`}>
              <circle r="13" fill="var(--red)" />
              <path d="M-6 -6 l12 12 m0 -12 l-12 12" stroke="var(--svg-panel)" strokeWidth="3" />
            </g>
          ) : null}
          {COLUMNS.map((x, column) => {
            // The labels sit on the side without a CPU wire.
            const side = column < 2 ? -1 : 1
            const slow = column === 3 && fault === 'slow'
            const label = { x: x + side * 10, textAnchor: side < 0 ? 'end' : 'start', fontSize: 16, fontFamily: 'IBM Plex Mono, monospace' } as const
            return (
              <g key={x} fill="var(--green)">
                {column === 3 && fault === 'dead' ? null : (
                  <text {...label} y={Y.pcie - 36} fill={slow ? 'var(--red)' : undefined} fontWeight={slow ? 700 : undefined}>{slow ? 'x8' : 'x16'}</text>
                )}
                <text {...label} y={Y.gpu - 43}>x16</text>
              </g>
            )
          })}
        </svg>
        <p className="traffic-key muted">
          x16 is a PCIe link with all 16 lanes, the expected width. x8 is half of that. PCIe 0 to PCIe 3 are the
            PCIe switches, numbered like the GPUs. The number is not the PCIe generation.
        </p>
        <p className="traffic-now" aria-live={moving ? 'off' : 'polite'}>
          <strong>{route.stops[now].name}</strong>
          <br />
          {route.stops[now].say}
        </p>
        <div className="preset-row">
          <button type="button" aria-label={`${moving ? 'Pause' : 'Play'} the path`} onClick={() => play(!moving)}>{moving ? 'Pause' : 'Play'}</button>
          <button type="button" onClick={nextStop}>Next stop</button>
        </div>
      </div>

      <aside className="card">
        <h3 aria-live="polite">{title}</h3>
        <p className="muted">{text}</p>
        <ol className="hop-list">
          {route.stops.map((stop, index) => (
            <li key={stop.name} aria-current={index === now ? 'step' : undefined} className={index === now ? 'is-now' : undefined}>
              <span className="hop-index">{index + 1}</span>
              <span>{stop.name}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}
