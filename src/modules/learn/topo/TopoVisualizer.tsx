import { useMemo, useState } from 'react'
import {
  GPU_IDS,
  NIC_IDS,
  NVSWITCH_Y,
  classifyLink,
  cpuPoint,
  gpuPoint,
  linkSummary,
  nicPoint,
  numaOf,
  pathFor,
  pointsToPath,
  type GpuId,
  type LinkClass,
  type NicId,
  type TargetKind,
} from './topology'

type Preset = {
  id: string
  label: string
  source: GpuId
  targetKind: TargetKind
  target: number
}

const PRESETS: Preset[] = [
  { id: 'NV18', label: 'NV18 GPU-to-GPU', source: 0, targetKind: 'gpu', target: 7 },
  { id: 'PIX', label: 'PIX rail-aligned', source: 3, targetKind: 'nic', target: 3 },
  { id: 'NODE', label: 'NODE same-socket', source: 0, targetKind: 'nic', target: 2 },
  { id: 'SYS', label: 'SYS cross-NUMA', source: 1, targetKind: 'nic', target: 6 },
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
  const [targetKind, setTargetKind] = useState<TargetKind>('gpu')
  const [target, setTarget] = useState(7)
  const [preset, setPreset] = useState('NV18')

  const link = classifyLink(source, targetKind, target)
  const path = useMemo(
    () => pathFor(source, targetKind, target),
    [source, targetKind, target],
  )
  const d = pointsToPath(path)
  const color = linkColor(link)

  function applyPreset(next: Preset) {
    setPreset(next.id)
    setSource(next.source)
    setTargetKind(next.targetKind)
    setTarget(next.target)
  }

  return (
    <section>
      <p className="kicker">Module 01</p>
      <h2>8-GPU H100/H200 intra-node communication</h2>
      <p className="muted">
        Interactive <span className="mono">nvidia-smi topo -m</span> map of an
        SXM5 host: NUMA 0 (GPUs 0–3, ConnectX-7 NIC0–NIC3), NUMA 1 (GPUs 4–7,
        NIC4–NIC7), 4x NVSwitch fabric, and the inter-socket CPU SMP link.
      </p>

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
            value={`${targetKind}-${target}`}
            onChange={(event) => {
              const [kind, raw] = event.target.value.split('-')
              setPreset('')
              setTargetKind(kind as TargetKind)
              setTarget(Number(raw))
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

      <p className="viz-hint">Swipe sideways to see NUMA 1, NIC4–NIC7, and GPU4–GPU7.</p>
      <div className="viz-wrap" style={{ marginTop: 12 }}>
        <svg
          viewBox="0 0 1040 620"
          role="img"
          aria-label="8-GPU H100 topology visualizer"
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <rect x="24" y="24" width="468" height="500" rx="16" fill="none" stroke="var(--accent)" opacity="0.45" />
          <rect x="548" y="24" width="468" height="500" rx="16" fill="none" stroke="var(--accent-2)" opacity="0.45" />
          <text x="40" y="48" fill="var(--accent)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
            NUMA 0 · CPU 0 · GPUs 0–3
          </text>
          <text x="564" y="48" fill="var(--accent-2)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
            NUMA 1 · CPU 1 · GPUs 4–7
          </text>

          {NIC_IDS.map((id) => {
            const p = nicPoint(id)
            const selected = targetKind === 'nic' && target === id
            return (
              <g
                key={`nic-${id}`}
                onClick={() => {
                  setPreset('')
                  setTargetKind('nic')
                  setTarget(id)
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={p.x - 36}
                  y={p.y - 22}
                  width="72"
                  height="44"
                  rx="8"
                  fill={selected ? 'color-mix(in srgb, var(--accent) 22%, var(--bg-card))' : 'var(--bg-card)'}
                  stroke={selected ? color : 'var(--line-strong)'}
                />
                <text x={p.x} y={p.y - 2} textAnchor="middle" fill="var(--text)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                  NIC{id}
                </text>
                <text x={p.x} y={p.y + 13} textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                  mlx5_{id}
                </text>
              </g>
            )
          })}

          {[0, 1].map((numa) => (
            <g key={`sw-${numa}`}>
              <rect
                x={numa === 0 ? 70 : 594}
                y="168"
                width="356"
                height="40"
                rx="8"
                fill="var(--bg-card)"
                stroke="var(--line-strong)"
              />
              <text
                x={numa === 0 ? 248 : 772}
                y="193"
                textAnchor="middle"
                fill="var(--muted)"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
              >
                PCIe Gen5 switches
              </text>
            </g>
          ))}

          {GPU_IDS.map((id) => {
            const p = gpuPoint(id)
            const isSource = source === id
            const isTarget = targetKind === 'gpu' && target === id
            return (
              <g
                key={`gpu-${id}`}
                onClick={() => {
                  setPreset('')
                  if (source === id) {
                    setTargetKind('gpu')
                    setTarget(id)
                  } else {
                    setSource(id)
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={p.x - 40}
                  y={p.y - 28}
                  width="80"
                  height="56"
                  rx="10"
                  fill={
                    isSource
                      ? 'color-mix(in srgb, var(--nv) 24%, var(--bg-card))'
                      : isTarget
                        ? 'color-mix(in srgb, var(--accent) 20%, var(--bg-card))'
                        : 'var(--bg-card)'
                  }
                  stroke={isSource || isTarget ? color : 'var(--line-strong)'}
                  strokeWidth={isSource ? 2.4 : 1.2}
                />
                <text x={p.x} y={p.y - 2} textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
                  GPU{id}
                </text>
                <text x={p.x} y={p.y + 14} textAnchor="middle" fill="var(--muted)" fontSize="10">
                  SXM5
                </text>
              </g>
            )
          })}

          <rect x="70" y={NVSWITCH_Y - 22} width="900" height="44" rx="10" fill="var(--bg-card)" stroke="var(--nv)" />
          <text x="520" y={NVSWITCH_Y + 16} textAnchor="middle" fill="var(--nv)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
            4x NVSwitch fabric · NVLink 900 GB/s
          </text>

          {[0, 1].map((numa) => {
            const cpu = cpuPoint(numa as 0 | 1)
            return (
              <g key={`cpu-${numa}`}>
                <rect x={cpu.x - 70} y={cpu.y - 24} width="140" height="48" rx="10" fill="var(--bg-card)" stroke="var(--line-strong)" />
                <text x={cpu.x} y={cpu.y + 5} textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
                  CPU {numa} · SMP
                </text>
              </g>
            )
          })}

          <line
            x1={cpuPoint(0).x + 70}
            y1={cpuPoint(0).y}
            x2={cpuPoint(1).x - 70}
            y2={cpuPoint(1).y}
            stroke={link === 'SYS' ? 'var(--amber)' : 'var(--line-strong)'}
            strokeWidth={link === 'SYS' ? 4 : 2}
          />
          <text x="520" y="540" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            inter-socket CPU interconnect (UPI)
          </text>

          {link !== 'X' ? (
            <>
              <path d={d} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
              <circle r="6" fill={color}>
                <animateMotion dur="1.8s" repeatCount="indefinite" path={d} />
              </circle>
            </>
          ) : null}
        </svg>
      </div>

      <div className="legend">
        <span>
          <i className="swatch" style={{ background: 'var(--nv)' }} />
          NV18
        </span>
        <span>
          <i className="swatch" style={{ background: 'var(--accent)' }} />
          PIX
        </span>
        <span>
          <i className="swatch" style={{ background: 'var(--accent-2)' }} />
          NODE
        </span>
        <span>
          <i className="swatch" style={{ background: 'var(--amber)' }} />
          SYS
        </span>
      </div>

      <article className="card" style={{ marginTop: 12 }}>
        <p className="module-tag">
          GPU{source} → {targetKind === 'gpu' ? `GPU${target}` : `NIC${target}`} · {link} · NUMA{' '}
          {numaOf(source)}
          {targetKind === 'nic' ? ` → NUMA ${numaOf(target as NicId)}` : ''}
        </p>
        <p>{linkSummary(link)}</p>
      </article>
    </section>
  )
}
