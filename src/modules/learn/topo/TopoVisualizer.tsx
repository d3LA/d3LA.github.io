import { useMemo, useState } from 'react'
import { TOPO_MATRIX } from '../../../data/notes'
import { PacketPath } from './PacketPath'
import {
  GPU_IDS,
  NIC_IDS,
  NVSWITCH_Y,
  classifyLink,
  cpuPoint,
  gpuPoint,
  hopsFor,
  linkSummary,
  linkTitle,
  matrixCell,
  nicPoint,
  numaOf,
  pathFor,
  pointsToPath,
  type GpuId,
  type LinkClass,
  type NicId,
  type TargetKind,
} from './topology'

type Endpoint = { kind: TargetKind; id: number }

type Preset = {
  id: string
  label: string
  source: GpuId
  target: Endpoint
}

const PRESETS: Preset[] = [
  { id: 'NV18', label: 'NV18 GPU-to-GPU', source: 0, target: { kind: 'gpu', id: 7 } },
  { id: 'PIX', label: 'PIX rail-aligned', source: 3, target: { kind: 'nic', id: 3 } },
  { id: 'NODE', label: 'NODE same-socket', source: 0, target: { kind: 'nic', id: 2 } },
  { id: 'SYS', label: 'SYS cross-NUMA', source: 1, target: { kind: 'nic', id: 6 } },
]

function linkColor(link: LinkClass): string {
  switch (link) {
    case 'NV18':
      return 'var(--nv)'
    case 'PIX':
      return 'var(--accent)'
    case 'NODE':
      return 'var(--accent-2)'
    case 'SYS':
      return 'var(--amber)'
    case 'X':
      return 'var(--muted)'
  }
}

export function TopoVisualizer() {
  const [source, setSource] = useState<GpuId>(0)
  const [target, setTarget] = useState<Endpoint>({ kind: 'gpu', id: 7 })
  const [hover, setHover] = useState<Endpoint | null>(null)
  const [preset, setPreset] = useState('NV18')

  const active = hover ?? target
  const link = classifyLink(source, active.kind, active.id)
  const path = useMemo(
    () => pathFor(source, active.kind, active.id),
    [source, active.kind, active.id],
  )
  const d = pointsToPath(path)
  const color = linkColor(link)
  const hops = hopsFor(source, active.kind, active.id)

  function applyPreset(next: Preset) {
    setPreset(next.id)
    setSource(next.source)
    setTarget(next.target)
    setHover(null)
  }

  function chooseGpu(id: GpuId) {
    setPreset('')
    setHover(null)
    if (id === source) return
    setTarget({ kind: 'gpu', id })
  }

  function chooseNic(id: NicId) {
    setPreset('')
    setHover(null)
    setTarget({ kind: 'nic', id })
  }

  return (
    <section>
      <p className="kicker">Module 01</p>
      <h2>8-GPU H100/H200 intra-node communication</h2>
      <p className="muted">
        Hover any GPU or NIC to preview the path from the source GPU. Click a
        GPU to trace GPU-to-GPU or click a NIC to trace GPU-to-NIC. Change the
        source in the selector. Live{' '}
        <span className="mono">nvidia-smi topo -m</span> map.
      </p>
      <pre className="learn-log">{TOPO_MATRIX}</pre>

      <div className="preset-row">
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={preset === item.id ? 'active' : undefined}
            onClick={() => applyPreset(item)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="controls-grid">
        <label className="field">
          Source GPU
          <select
            value={source}
            onChange={(event) => {
              setPreset('')
              setSource(Number(event.target.value) as GpuId)
            }}
          >
            {GPU_IDS.map((id) => (
              <option key={id} value={id}>
                GPU{id}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Target
          <select
            value={`${target.kind}-${target.id}`}
            onChange={(event) => {
              const [kind, raw] = event.target.value.split('-')
              setPreset('')
              setTarget({ kind: kind as TargetKind, id: Number(raw) })
            }}
          >
            {GPU_IDS.map((id) => (
              <option key={`gpu-${id}`} value={`gpu-${id}`}>
                GPU{id}
              </option>
            ))}
            {NIC_IDS.map((id) => (
              <option key={`nic-${id}`} value={`nic-${id}`}>
                NIC{id} (mlx5_{id})
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="viz-hint">Swipe sideways to see NUMA 1, NIC4–NIC7 and GPU4–GPU7.</p>
      <div className="viz-stage" style={{ marginTop: 12 }}>
        <div className="viz-wrap">
          <svg
            viewBox="0 0 1080 700"
            role="img"
            aria-label="8-GPU H100 topology visualizer"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            <rect x="28" y="24" width="500" height="540" rx="18" fill="none" stroke="var(--accent)" opacity="0.4" />
            <rect x="552" y="24" width="500" height="540" rx="18" fill="none" stroke="var(--accent-2)" opacity="0.4" />
            <text x="46" y="50" fill="var(--accent)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
              NUMA 0 · CPU 0 · GPUs 0–3
            </text>
            <text x="570" y="50" fill="var(--accent-2)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
              NUMA 1 · CPU 1 · GPUs 4–7
            </text>

            {GPU_IDS.map((id) => {
              const gpu = gpuPoint(id)
              const nic = nicPoint(id)
              return (
                <line
                  key={`rail-${id}`}
                  x1={gpu.x}
                  y1={gpu.y - 30}
                  x2={nic.x}
                  y2={nic.y + 24}
                  stroke="var(--line)"
                  strokeWidth="1.4"
                />
              )
            })}

            {NIC_IDS.map((id) => {
              const p = nicPoint(id)
              const selected = active.kind === 'nic' && active.id === id
              return (
                <g
                  key={`nic-${id}`}
                  onMouseEnter={() => setHover({ kind: 'nic', id })}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => chooseNic(id)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={p.x - 38}
                    y={p.y - 24}
                    width="76"
                    height="48"
                    rx="9"
                    fill={selected ? 'color-mix(in srgb, var(--accent) 20%, var(--svg-chip))' : 'var(--svg-chip)'}
                    stroke={selected ? color : 'var(--line-strong)'}
                  />
                  <text x={p.x} y={p.y - 2} textAnchor="middle" fill="var(--text)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                    NIC{id}
                  </text>
                  <text x={p.x} y={p.y + 14} textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    mlx5_{id}
                  </text>
                </g>
              )
            })}

            {[0, 1].map((numa) => (
              <g key={`sw-${numa}`}>
                <rect
                  x={numa === 0 ? 78 : 624}
                  y="176"
                  width="378"
                  height="44"
                  rx="9"
                  fill="var(--svg-chip)"
                  stroke="var(--line-strong)"
                />
                <text
                  x={numa === 0 ? 267 : 813}
                  y="168"
                  textAnchor="middle"
                  fill="var(--muted)"
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  PCIe Gen5
                </text>
              </g>
            ))}

            {GPU_IDS.map((id) => {
              const p = gpuPoint(id)
              const isSource = source === id
              const isTarget = active.kind === 'gpu' && active.id === id
              return (
                <g
                  key={`gpu-${id}`}
                  onMouseEnter={() => setHover({ kind: 'gpu', id })}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => chooseGpu(id)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={p.x - 42}
                    y={p.y - 30}
                    width="84"
                    height="60"
                    rx="11"
                    fill={
                      isSource
                        ? 'color-mix(in srgb, var(--nv) 22%, var(--svg-chip))'
                        : isTarget
                          ? 'color-mix(in srgb, var(--accent) 18%, var(--svg-chip))'
                          : 'var(--svg-chip)'
                    }
                    stroke={isSource || isTarget ? color : 'var(--line-strong)'}
                    strokeWidth={isSource ? 2.4 : 1.2}
                  />
                  <text x={p.x} y={p.y - 2} textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
                    GPU{id}
                  </text>
                  <text x={p.x} y={p.y + 15} textAnchor="middle" fill="var(--muted)" fontSize="10">
                    SXM5
                  </text>
                </g>
              )
            })}

            {[0, 1, 2, 3].map((chip) => (
              <rect
                key={`nvs-${chip}`}
                x={168 + chip * 196}
                y={NVSWITCH_Y - 16}
                width="120"
                height="28"
                rx="6"
                fill="var(--svg-chip)"
                stroke="var(--nv)"
                opacity="0.9"
              />
            ))}
            <rect x="78" y={NVSWITCH_Y - 26} width="924" height="52" rx="12" fill="none" stroke="var(--nv)" />
            <text x="540" y={NVSWITCH_Y + 42} textAnchor="middle" fill="var(--nv)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
              4x NVSwitch fabric · NVLink 900 GB/s
            </text>

            {[0, 1].map((numa) => {
              const cpu = cpuPoint(numa as 0 | 1)
              return (
                <g key={`cpu-${numa}`}>
                  <line
                    x1={cpu.x}
                    y1="220"
                    x2={cpu.x}
                    y2={cpu.y - 26}
                    stroke="var(--line)"
                    strokeWidth="1.4"
                  />
                  <rect x={cpu.x - 74} y={cpu.y - 26} width="148" height="52" rx="11" fill="var(--svg-chip)" stroke="var(--line-strong)" />
                  <text x={cpu.x} y={cpu.y + 5} textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
                    CPU {numa} · SMP
                  </text>
                </g>
              )
            })}

            <line
              x1={cpuPoint(0).x - 107}
              y1={cpuPoint(0).y + 40}
              x2={cpuPoint(1).x + 105}
              y2={cpuPoint(1).y + 40}
              stroke={link === 'SYS' ? 'var(--amber)' : 'var(--line-strong)'}
              strokeWidth={link === 'SYS' ? 4 : 2}
            />
            <text x="540" y={cpuPoint(0).y + 58} textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
              inter-socket CPU interconnect (UPI)
            </text>

            {link !== 'X' ? <PacketPath d={d} color={color} /> : null}
          </svg>
        </div>

        <aside className="card">
          <p className="module-tag">
            GPU{source} → {active.kind === 'gpu' ? `GPU${active.id}` : `NIC${active.id}`} · {link}
            {hover ? ' · preview' : ''}
          </p>
          <h3>{linkTitle(link)}</h3>
          <p className="muted">{linkSummary(link)}</p>
          <ol className="hop-list" style={{ marginTop: 14 }}>
            {hops.map((hop, index) => (
              <li key={`${hop.label}-${index}`}>
                <span className="hop-index">{index + 1}</span>
                <span>
                  <strong>{hop.label}</strong>
                  <br />
                  <span className="muted">{hop.detail}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="muted" style={{ marginTop: 12 }}>
            NUMA {numaOf(source)}
            {active.kind === 'nic' ? ` → NUMA ${numaOf(active.id as NicId)}` : ''}
          </p>
        </aside>
      </div>

      <div className="legend">
        <span><i className="swatch" style={{ background: 'var(--nv)' }} />NV18</span>
        <span><i className="swatch" style={{ background: 'var(--accent)' }} />PIX</span>
        <span><i className="swatch" style={{ background: 'var(--accent-2)' }} />NODE</span>
        <span><i className="swatch" style={{ background: 'var(--amber)' }} />SYS</span>
      </div>

      <article className="card" style={{ marginTop: 14, overflowX: 'auto' }}>
        <p className="module-tag">topo -m slice from GPU{source}</p>
        <table className="matrix">
          <thead>
            <tr>
              <th></th>
              {GPU_IDS.map((id) => (
                <th key={`h-g-${id}`}>G{id}</th>
              ))}
              {NIC_IDS.map((id) => (
                <th key={`h-n-${id}`}>N{id}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>GPU{source}</th>
              {GPU_IDS.map((id) => (
                <td
                  key={`c-g-${id}`}
                  className={active.kind === 'gpu' && active.id === id ? 'active' : undefined}
                >
                  {matrixCell(source, 'gpu', id)}
                </td>
              ))}
              {NIC_IDS.map((id) => (
                <td
                  key={`c-n-${id}`}
                  className={active.kind === 'nic' && active.id === id ? 'active' : undefined}
                >
                  {matrixCell(source, 'nic', id)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </article>
    </section>
  )
}
