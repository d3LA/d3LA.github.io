import { useState } from 'react'
import { PacketPath } from '../learn/topo/PacketPath'
import { Chip, MONO, ModeToggle, NoteFigure } from './noteVizShared'

const HEALTHY_PATH = 'M 168 308 L 168 468 L 912 468 L 912 308'
const FAULT_PATH =
  'M 168 248 L 168 220 L 56 220 L 56 106 L 242 106 L 838 106 L 1024 106 L 1024 220 L 912 220 L 912 248'
const BROKEN_NVLINK = 'M 168 308 L 168 372 L 912 372 L 912 308'

export function Nv18FallbackDiagram() {
  const [mode, setMode] = useState<'healthy' | 'fault'>('healthy')
  const healthy = mode === 'healthy'

  return (
    <NoteFigure
      kicker="Visual 03 · Healthy vs faulted GPU path"
      title="Animated NV18 vs NV18 → SYS fallback"
      controls={
        <ModeToggle
          value={mode}
          onChange={(id) => setMode(id as 'healthy' | 'fault')}
          options={[
            { id: 'healthy', label: 'Healthy: NV18' },
            { id: 'fault', label: 'Fault: NV18 → SYS' },
          ]}
        />
      }
      caption={
        healthy
          ? 'Packets cross NVSwitch at 900 GB/s. All-Reduce stays on NVLink.'
          : 'The NVLink path is down. Packets go PCIe to CPU 0 to UPI/xGMI to CPU 1 to PCIe to GPU 7 and All-Reduce slows down.'
      }
    >
      <svg
        viewBox="0 0 1080 600"
        role="img"
        aria-label={
          healthy
            ? 'Healthy NV18 path from GPU 0 to GPU 7 over NVSwitch'
            : 'Faulted NV18 path falling back to SYS through PCIe, CPUs and UPI or xGMI'
        }
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="28" y="24" width="500" height="548" rx="18" fill="none" stroke="var(--accent)" opacity="0.35" />
        <rect x="552" y="24" width="500" height="548" rx="18" fill="none" stroke="var(--accent-2)" opacity="0.35" />
        <text x="46" y="50" fill="var(--accent)" fontSize="13" fontFamily={MONO}>
          NUMA 0 · CPU Socket 0
        </text>
        <text x="570" y="50" fill="var(--accent-2)" fontSize="13" fontFamily={MONO}>
          NUMA 1 · CPU Socket 1
        </text>

        <Chip
          x={94}
          y={78}
          w={148}
          h={56}
          label="CPU 0"
          sub={healthy ? 'idle' : 'SYS hop'}
          dim={healthy}
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
        />
        <Chip
          x={838}
          y={78}
          w={148}
          h={56}
          label="CPU 1"
          sub={healthy ? 'idle' : 'SYS hop'}
          dim={healthy}
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
        />
        <line
          x1="242"
          y1="106"
          x2="838"
          y2="106"
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
          strokeWidth={healthy ? 2 : 3.2}
          opacity={healthy ? 0.35 : 1}
        />
        <text
          x="540"
          y="96"
          textAnchor="middle"
          fill={healthy ? 'var(--faint)' : 'var(--amber)'}
          fontSize="12"
          fontFamily={MONO}
        >
          {healthy ? 'UPI / xGMI · unused' : 'UPI / xGMI · SYS penalty'}
        </text>

        <Chip
          x={78}
          y={168}
          w={180}
          h={44}
          label="PCIe Gen5"
          sub={healthy ? 'unused' : 'fallback hop'}
          dim={healthy}
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
        />
        <Chip
          x={822}
          y={168}
          w={180}
          h={44}
          label="PCIe Gen5"
          sub={healthy ? 'unused' : 'fallback hop'}
          dim={healthy}
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
        />

        <Chip
          x={126}
          y={248}
          w={84}
          h={60}
          label="GPU 0"
          sub="NUMA 0"
          fill="color-mix(in srgb, var(--nv) 18%, var(--svg-chip))"
          stroke={healthy ? 'var(--nv)' : 'var(--amber)'}
        />
        <Chip
          x={870}
          y={248}
          w={84}
          h={60}
          label="GPU 7"
          sub="NUMA 1"
          fill="color-mix(in srgb, var(--nv) 18%, var(--svg-chip))"
          stroke={healthy ? 'var(--nv)' : 'var(--amber)'}
        />

        <rect
          x="250"
          y="392"
          width="580"
          height="56"
          rx="14"
          fill={
            healthy
              ? 'color-mix(in srgb, var(--nv) 12%, var(--svg-chip))'
              : 'color-mix(in srgb, var(--red) 12%, var(--svg-chip))'
          }
          stroke={healthy ? 'var(--nv)' : 'var(--red)'}
        />
        <text
          x="540"
          y="416"
          textAnchor="middle"
          fill={healthy ? 'var(--nv)' : 'var(--red)'}
          fontSize="13"
          fontFamily={MONO}
        >
          {healthy ? '4× NVSwitch fabric · 900 GB/s' : 'NVLink / NVSwitch fault'}
        </text>
        <text
          x="540"
          y="436"
          textAnchor="middle"
          fill={healthy ? 'var(--text)' : 'var(--red)'}
          fontSize="13"
          fontFamily={MONO}
        >
          {healthy ? 'NV18 · CPUs idle' : 'connection entry dropped from NV18'}
        </text>

        {healthy ? (
          <PacketPath d={HEALTHY_PATH} color="var(--nv)" duration={1400} />
        ) : (
          <>
            <path
              d={BROKEN_NVLINK}
              fill="none"
              stroke="var(--red)"
              strokeWidth="3"
              strokeDasharray="8 8"
              opacity="0.9"
            />
            <text x="540" y="364" textAnchor="middle" fill="var(--red)" fontSize="12" fontFamily={MONO}>
              broken NVLink path
            </text>
            <PacketPath d={FAULT_PATH} color="var(--amber)" duration={4200} />
          </>
        )}

        <rect
          x="250"
          y="512"
          width="580"
          height="36"
          rx="10"
          fill="var(--bg-inset)"
          stroke={healthy ? 'var(--nv)' : 'var(--amber)'}
        />
        <text
          x="540"
          y="535"
          textAnchor="middle"
          fill={healthy ? 'var(--nv)' : 'var(--amber)'}
          fontSize="12"
          fontFamily={MONO}
        >
          {healthy ? 'All-Reduce stays on NVSwitch' : 'All-Reduce falls back to SYS'}
        </text>
      </svg>
    </NoteFigure>
  )
}
