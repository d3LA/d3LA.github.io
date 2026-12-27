import { Chip, MONO, NoteFigure } from './noteVizShared'

const GPU_X = [92, 196, 300, 404, 676, 780, 884, 988]
const SWITCH_X = [168, 372, 576, 780]

export function HgxNvswitchDiagram() {
  return (
    <NoteFigure
      kicker="Visual 01 · HGX fabric"
      title="H100/H200 HGX compute architecture and 900 GB/s math"
      caption="GPU 0–3 are on NUMA 0. GPU 4–7 are on NUMA 1. All eight GPUs share the 4× NVSwitch spine, so GPU-to-GPU stays on NVLink."
    >
      <svg
        viewBox="0 0 1080 640"
        role="img"
        aria-label="H100 and H200 HGX architecture with 4 NVSwitches and 900 GB/s NVLink math"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="28" y="24" width="500" height="360" rx="18" fill="none" stroke="var(--accent)" opacity="0.45" />
        <rect x="552" y="24" width="500" height="360" rx="18" fill="none" stroke="var(--accent-2)" opacity="0.45" />
        <text x="46" y="50" fill="var(--accent)" fontSize="13" fontFamily={MONO}>
          NUMA 0 · CPU Socket 0 · GPU 0–3
        </text>
        <text x="570" y="50" fill="var(--accent-2)" fontSize="13" fontFamily={MONO}>
          NUMA 1 · CPU Socket 1 · GPU 4–7
        </text>

        {GPU_X.map((x, id) => (
          <g key={`links-${id}`}>
            {[-8, -4, 0, 4, 8].map((offset) => (
              <line
                key={`trace-${id}-${offset}`}
                x1={x + offset}
                y1="148"
                x2={x + offset}
                y2="248"
                stroke="var(--nv)"
                strokeWidth="1.2"
                opacity="0.7"
              />
            ))}
            <text x={x + 28} y="168" fill="var(--nv)" fontSize="10" fontFamily={MONO}>
              18×
            </text>
          </g>
        ))}

        {GPU_X.map((x, id) => (
          <Chip
            key={`gpu-${id}`}
            x={x - 42}
            y={78}
            label={`GPU ${id}`}
            sub="SXM5"
            stroke={id < 4 ? 'var(--accent)' : 'var(--accent-2)'}
          />
        ))}

        <rect x="78" y="248" width="924" height="72" rx="14" fill="none" stroke="var(--nv)" />
        {SWITCH_X.map((x, chip) => (
          <g key={`nvs-${chip}`}>
            <rect
              x={x}
              y="264"
              width="132"
              height="40"
              rx="8"
              fill="color-mix(in srgb, var(--nv) 16%, var(--svg-chip))"
              stroke="var(--nv)"
            />
            <text x={x + 66} y="289" textAnchor="middle" fill="var(--text)" fontSize="12" fontFamily={MONO}>
              NVSwitch {chip}
            </text>
          </g>
        ))}
        <text x="540" y="344" textAnchor="middle" fill="var(--nv)" fontSize="13" fontFamily={MONO}>
          4× NVSwitch spine · HGX baseboard
        </text>

        <rect
          x="120"
          y="392"
          width="840"
          height="112"
          rx="16"
          fill="color-mix(in srgb, var(--nv) 10%, var(--svg-chip))"
          stroke="var(--nv)"
        />
        <text x="540" y="428" textAnchor="middle" fill="var(--nv)" fontSize="13" fontFamily={MONO}>
          NV18 bandwidth math
        </text>
        <text x="540" y="458" textAnchor="middle" fill="var(--text)" fontSize="18" fontFamily={MONO}>
          18 fourth-gen NVLinks × 50 GB/s bidirectional
        </text>
        <text x="540" y="486" textAnchor="middle" fill="var(--text)" fontSize="18" fontFamily={MONO}>
          = 900 GB/s per GPU
        </text>

        <text x="540" y="548" textAnchor="middle" fill="var(--muted)" fontSize="13">
          Fourth-generation NVLink on Hopper SXM5. The same NV18 matrix applies to H100 and H200 trays.
        </text>
        <text x="540" y="576" textAnchor="middle" fill="var(--muted)" fontSize="13">
          PCIe and the CPUs stay off this GPU-to-GPU path, including NUMA 0 ↔ NUMA 1.
        </text>
      </svg>
    </NoteFigure>
  )
}
