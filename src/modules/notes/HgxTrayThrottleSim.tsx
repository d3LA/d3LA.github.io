import { useMemo, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { PacketPath } from '../learn/topo/PacketPath'
import { MONO, ModeToggle, NoteFigure } from './noteVizShared'

type Mode = 'healthy' | 'thermal' | 'cap' | 'brake'

type GpuReadout = {
  temp: number
  power: number
  limit: number
  clock: number
  hot?: boolean
}

const MODES: Record<
  Mode,
  {
    label: string
    mask: string
    path: string
    pathColor: string
    fansOk: boolean[]
    psuTrip: number | null
    fleetCap: boolean
    pwrBrk: boolean
    gpus: GpuReadout[]
    caption: string
  }
> = {
  healthy: {
    label: 'Healthy (P0)',
    mask: '0x000000000000',
    path: 'M 90 100 L 90 148 L 236 148 L 236 176 L 268 176 L 268 204 L 368 204 L 368 252 L 157 252 L 157 276',
    pathColor: 'var(--accent)',
    fansOk: [true, true, true, true, true, true],
    psuTrip: null,
    fleetCap: false,
    pwrBrk: false,
    gpus: Array.from({ length: 8 }, () => ({
      temp: 62,
      power: 685,
      limit: 700,
      clock: 1980,
    })),
    caption:
      'Healthy P0: 62 °C, 685 / 700 W and 1980 MHz. Power rides PSU to PDB to VRM into all eight GPUs.',
  },
  thermal: {
    label: '14:28 Thermal (0x60)',
    mask: '0x000000000060',
    path: 'M 834 144 L 834 252 L 931 252 L 931 276',
    pathColor: 'var(--amber)',
    fansOk: [true, false, true, true, true, true],
    psuTrip: null,
    fleetCap: false,
    pwrBrk: false,
    gpus: Array.from({ length: 8 }, (_, index) =>
      index === 3
        ? { temp: 88, power: 488, limit: 700, clock: 1395, hot: true }
        : { temp: 62, power: 685, limit: 700, clock: 1980 },
    ),
    caption:
      '14:28 thermal throttling: FAN 2 stalls, GPU 3 hits 88 °C, 488 / 700 W and 1395 MHz. Mask 0x60 is THERMAL_SLOWDOWN.',
  },
  cap: {
    label: '14:48 SW Cap (0x04)',
    mask: '0x000000000004',
    path: 'M 610 204 L 610 252 L 157 252 L 931 252 L 931 276',
    pathColor: 'var(--accent-2)',
    fansOk: [true, true, true, true, true, true],
    psuTrip: null,
    fleetCap: true,
    pwrBrk: false,
    gpus: Array.from({ length: 8 }, () => ({
      temp: 55,
      power: 498,
      limit: 500,
      clock: 1605,
    })),
    caption:
      '14:48 software cap: Fleet Power Manager holds 500 W. All eight GPUs sit at 55 °C, 498 / 500 W and 1605 MHz.',
  },
  brake: {
    label: 'HW Brake (0x80)',
    mask: '0x000000000080',
    path: 'M 208 100 L 208 148 L 236 148 L 236 220 L 610 220 L 610 204 L 610 252 L 931 252 L 931 276',
    pathColor: 'var(--red)',
    fansOk: [true, true, true, true, true, true],
    psuTrip: 2,
    fleetCap: false,
    pwrBrk: true,
    gpus: Array.from({ length: 8 }, () => ({
      temp: 58,
      power: 210,
      limit: 700,
      clock: 615,
    })),
    caption:
      'Hardware brake: PSU 2 trips, the CPLD asserts PWR_BRK# and all eight GPUs drop to 58 °C, 210 / 700 W and 615 MHz.',
  },
}

function gpuFill(mode: Mode, gpu: GpuReadout): string {
  if (mode === 'thermal' && gpu.hot) {
    return 'color-mix(in srgb, var(--amber) 32%, var(--svg-chip))'
  }
  if (mode === 'cap') {
    return 'color-mix(in srgb, var(--accent-2) 22%, var(--svg-chip))'
  }
  if (mode === 'brake') {
    return 'color-mix(in srgb, var(--red) 24%, var(--svg-chip))'
  }
  return 'var(--svg-chip)'
}

function gpuStroke(mode: Mode, gpu: GpuReadout): string {
  if (mode === 'thermal' && gpu.hot) return 'var(--amber)'
  if (mode === 'cap') return 'var(--accent-2)'
  if (mode === 'brake') return 'var(--red)'
  return 'var(--line-strong)'
}

export function HgxTrayThrottleSim() {
  const [mode, setMode] = useState<Mode>('healthy')
  const reduced = usePrefersReducedMotion()
  const scene = MODES[mode]
  const fanClass = useMemo(
    () => (reduced ? 'fan-rotor' : 'fan-rotor spin'),
    [reduced],
  )

  return (
    <NoteFigure
      kicker="Visual 02 · 8-GPU tray simulator"
      title="H100/H200 tray: PSU, PDB, VRM, CPLD / BMC, fans and GPU 0–7"
      hint="Swipe sideways to see the full tray, including the power shelf."
      controls={
        <ModeToggle
          value={mode}
          onChange={(id) => setMode(id as Mode)}
          options={[
            { id: 'healthy', label: 'Healthy (P0)' },
            { id: 'thermal', label: '14:28 Thermal (0x60)' },
            { id: 'cap', label: '14:48 SW Cap (0x04)' },
            { id: 'brake', label: 'HW Brake (0x80)' },
          ]}
        />
      }
      caption={scene.caption}
    >
      <svg
        viewBox="0 0 1080 660"
        role="img"
        aria-label={`HGX tray in ${scene.label} with mask ${scene.mask}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="16" y="16" width="1048" height="628" rx="18" fill="var(--svg-panel)" stroke="var(--line)" />
        <text x="36" y="44" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          REAR N+1 PSU SHELF
        </text>
        {[1, 2, 3, 4, 5, 6].map((psu) => {
          const tripped = scene.psuTrip === psu
          const x = 36 + (psu - 1) * 118
          return (
            <g key={`psu-${psu}`}>
              <rect
                x={x}
                y="56"
                width="108"
                height="44"
                rx="8"
                fill={tripped ? 'color-mix(in srgb, var(--red) 28%, var(--bg-inset))' : 'var(--bg-inset)'}
                stroke={tripped ? 'var(--red)' : 'var(--line-strong)'}
              />
              <text
                x={x + 54}
                y="83"
                textAnchor="middle"
                fill={tripped ? 'var(--red)' : 'var(--text)'}
                fontSize="12"
                fontFamily={MONO}
              >
                PSU {psu}
                {tripped ? ' TRIP' : ''}
              </text>
            </g>
          )
        })}

        <rect
          x="760"
          y="56"
          width="284"
          height="44"
          rx="8"
          fill="var(--bg-inset)"
          stroke={scene.fansOk.every(Boolean) ? 'var(--accent)' : 'var(--amber)'}
        />
        <text x="902" y="83" textAnchor="middle" fill="var(--text)" fontSize="12" fontFamily={MONO}>
          FRONT INTAKE FANS
        </text>

        {scene.fansOk.map((ok, index) => {
          const x = 792 + index * 42
          return (
            <g key={`fan-${index}`}>
              <circle cx={x} cy="128" r="16" fill="var(--bg-inset)" stroke={ok ? 'var(--accent)' : 'var(--red)'} />
              <g transform={`translate(${x} 128)`}>
                <g className={ok ? fanClass : 'fan-rotor'}>
                  <path d="M0 -10 L3.5 0 L0 10 L-3.5 0 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                  <path d="M-10 0 L0 3.5 L10 0 L0 -3.5 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                </g>
              </g>
            </g>
          )
        })}

        <rect
          x="36"
          y="148"
          width="200"
          height="56"
          rx="10"
          fill="var(--svg-chip)"
          stroke={mode === 'brake' ? 'var(--red)' : 'var(--line-strong)'}
        />
        <text x="136" y="172" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily={MONO}>
          PDB
        </text>
        <text x="136" y="190" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
          54V / 12V rails
        </text>

        <rect x="268" y="148" width="200" height="56" rx="10" fill="var(--svg-chip)" stroke="var(--line-strong)" />
        <text x="368" y="172" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily={MONO}>
          VRM
        </text>
        <text x="368" y="190" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
          GPU supply voltage
        </text>

        <rect
          x="500"
          y="148"
          width="220"
          height="56"
          rx="10"
          fill="var(--svg-chip)"
          stroke={scene.pwrBrk ? 'var(--red)' : scene.fleetCap ? 'var(--accent-2)' : 'var(--line-strong)'}
        />
        <text x="610" y="172" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily={MONO}>
          CPLD / BMC
        </text>
        <text
          x="610"
          y="190"
          textAnchor="middle"
          fill={scene.pwrBrk ? 'var(--red)' : scene.fleetCap ? 'var(--accent-2)' : 'var(--muted)'}
          fontSize="11"
          fontFamily={MONO}
        >
          {scene.pwrBrk ? 'PWR_BRK# LOW' : scene.fleetCap ? '500 W cap' : 'PWR_BRK# idle'}
        </text>

        <path
          d="M 90 100 L 90 128 L 136 128 L 136 148"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="1.6"
        />
        <path
          d="M 236 176 L 268 176"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="1.6"
        />
        <path
          d="M 468 176 L 500 176"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="1.6"
        />
        <path
          d="M 834 144 L 834 252 L 931 252"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.4"
        />
        <path
          d="M 157 252 L 931 252"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="1.6"
        />
        {[157, 415, 673, 931].map((x) => (
          <line
            key={`drop-${x}`}
            x1={x}
            y1="252"
            x2={x}
            y2="276"
            stroke="var(--line-strong)"
            strokeWidth="1.6"
          />
        ))}

        <text x="36" y="244" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          HGX SXM5 BASEBOARD · mask {scene.mask}
        </text>

        {scene.gpus.map((gpu, index) => {
          const col = index % 4
          const row = Math.floor(index / 4)
          const x = 36 + col * 258
          const y = 276 + row * 118
          return (
            <g key={`gpu-${index}`}>
              <rect
                x={x}
                y={y}
                width="242"
                height="104"
                rx="12"
                fill={gpuFill(mode, gpu)}
                stroke={gpuStroke(mode, gpu)}
                strokeWidth={mode === 'thermal' && gpu.hot ? 2.2 : 1.2}
              />
              <text x={x + 14} y={y + 24} fill="var(--text)" fontSize="13" fontFamily={MONO}>
                GPU {index}
              </text>
              <text x={x + 14} y={y + 48} fill="var(--muted)" fontSize="12" fontFamily={MONO}>
                {gpu.temp} °C · {gpu.power} / {gpu.limit} W
              </text>
              <text x={x + 14} y={y + 70} fill="var(--muted)" fontSize="12" fontFamily={MONO}>
                {gpu.clock} MHz
              </text>
              <text
                x={x + 14}
                y={y + 90}
                fill={gpu.hot ? 'var(--amber)' : 'var(--faint)'}
                fontSize="11"
                fontFamily={MONO}
              >
                {gpu.hot ? 'THERMAL_SLOWDOWN' : mode === 'brake' ? 'HW_POWER_BRAKE' : mode === 'cap' ? 'SW_POWER_CAP' : 'P0'}
              </text>
            </g>
          )
        })}

        <PacketPath d={scene.path} color={scene.pathColor} duration={mode === 'brake' ? 900 : 1800} />
      </svg>
    </NoteFigure>
  )
}
