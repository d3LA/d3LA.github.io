import { useState } from 'react'
import { EvidencePanel } from '../../components/EvidencePanel'
import { PlayRow } from '../../components/PlayRow'
import {
  FULL_CLOCK,
  HEALTHY,
  HEALTHY_POWER_TEXT,
  HEALTHY_TEMP_TEXT,
  HOT_GPU,
  NODE_READINGS,
  POWER_BRAKE,
  POWER_CAP,
  SITE_VALUES,
  THERMAL,
  UPSTREAM_GPU,
  powerText,
  shortMask,
  type NodeState,
} from '../../data/faults'
import { useOneStep } from '../../hooks/useOneStep'
import { PacketPath } from '../learn/topo/PacketPath'
import { MONO, ModeToggle, NoteFigure } from './noteVizShared'

const FAN_XS = [108, 268, 428, 588, 748, 1000]
const GPU_W = 243
const GPU_H = 100
const GPU_GAP_X = 12
const GPU_GAP_Y = 12
const GPU_ORIGIN_X = 36
const GPU_ORIGIN_Y = 184

const FANS_OK = [true, true, true, true, true, true]
const hot = THERMAL.reading
const cap = POWER_CAP.reading
const brake = POWER_BRAKE.reading

const MODES: Record<
  NodeState,
  {
    label: string
    mask: string
    path: string
    pathColor: string
    fansOk: boolean[]
    failedPsus: number[]
    fleetCap: boolean
    pwrBrk: boolean
    caption: string
  }
> = {
  healthy: {
    label: 'Healthy (P0)',
    mask: HEALTHY.readings[0].mask,
    // PSU 1, PDB, VRM and one of the GPUs.
    path: 'M 114 500 L 114 451 L 412 451 L 412 396',
    pathColor: 'var(--accent)',
    fansOk: FANS_OK,
    failedPsus: [],
    fleetCap: false,
    pwrBrk: false,
    caption: `Healthy P0: ${HEALTHY_TEMP_TEXT}, ${HEALTHY_POWER_TEXT} and ${FULL_CLOCK} MHz. Front fans pull cold-aisle air into the baseboard. Rear PSUs feed PDB, then VRM, then all eight GPUs.`,
  },
  thermal: {
    label: `14:28 Thermal (${shortMask(hot.mask)})`,
    mask: hot.mask,
    path: 'M 1000 148 L 1000 396',
    pathColor: 'var(--amber)',
    fansOk: [true, true, true, true, true, false],
    failedPsus: [],
    fleetCap: false,
    pwrBrk: false,
    caption: `14:28 thermal throttling: FAN 6 stalls and starves the right-hand lane. Upstream GPU 3 warms to ${SITE_VALUES.upstreamTempC} °C. Downstream GPU 7 breathes pre-heated exhaust and reaches ${hot.temperature_gpu_c} °C, ${powerText(hot)} and ${hot.clocks_sm_mhz} MHz. Mask ${shortMask(hot.mask)} is THERMAL_SLOWDOWN.`,
  },
  cap: {
    label: `14:48 SW Cap (${shortMask(cap.mask)})`,
    mask: cap.mask,
    path: 'M 796 451 L 796 408 L 667 408 L 667 396',
    pathColor: 'var(--accent-2)',
    fansOk: FANS_OK,
    failedPsus: [],
    fleetCap: true,
    pwrBrk: false,
    caption: `14:48 software cap: Fleet Power Manager holds ${cap.power_limit_w} W. All eight GPUs sit at ${cap.temperature_gpu_c} °C, ${powerText(cap)} and ${cap.clocks_sm_mhz} MHz.`,
  },
  brake: {
    label: `HW Brake (${shortMask(brake.mask)})`,
    mask: brake.mask,
    path: 'M 282 500 L 282 484 L 450 484 L 450 500 L 450 484 L 796 484 L 796 476',
    pathColor: 'var(--red)',
    fansOk: FANS_OK,
    failedPsus: [2, 3],
    fleetCap: false,
    pwrBrk: true,
    caption: `Hardware brake: PSU 2 and PSU 3 fail, the system asserts PWR_BRK# and all eight GPUs drop to ${brake.clocks_sm_mhz} MHz and ${powerText(brake)}.`,
  },
}

type GpuRole = 'hot' | 'warm' | undefined

function gpuRole(mode: NodeState, index: number): GpuRole {
  if (mode !== 'thermal') return undefined
  if (index === HOT_GPU) return 'hot'
  return index === UPSTREAM_GPU ? 'warm' : undefined
}

function gpuFill(mode: NodeState, role: GpuRole): string {
  if (role === 'hot') {
    return 'color-mix(in srgb, var(--amber) 32%, var(--svg-chip))'
  }
  if (role === 'warm') {
    return 'color-mix(in srgb, var(--amber) 14%, var(--svg-chip))'
  }
  if (mode === 'cap') {
    return 'color-mix(in srgb, var(--accent-2) 22%, var(--svg-chip))'
  }
  if (mode === 'brake') {
    return 'color-mix(in srgb, var(--red) 24%, var(--svg-chip))'
  }
  return 'var(--svg-chip)'
}

function gpuStroke(mode: NodeState, role: GpuRole): string {
  if (role === 'hot') return 'var(--amber)'
  if (role === 'warm') return 'color-mix(in srgb, var(--amber) 70%, var(--line-strong))'
  if (mode === 'cap') return 'var(--accent-2)'
  if (mode === 'brake') return 'var(--red)'
  return 'var(--line-strong)'
}

function gpuBox(index: number): { x: number; y: number } {
  const col = index % 4
  const row = Math.floor(index / 4)
  return {
    x: GPU_ORIGIN_X + col * (GPU_W + GPU_GAP_X),
    y: GPU_ORIGIN_Y + row * (GPU_H + GPU_GAP_Y),
  }
}

export function HgxTrayThrottleSim() {
  const [mode, setMode] = useState<NodeState>('healthy')
  const step = useOneStep()
  const scene = MODES[mode]

  return (
    <NoteFigure
      kicker="Visual 02 · 8-GPU tray simulator"
      title="H100/H200 tray: front intake, GPU 0–7 baseboard and rear power shelf"
      hint="Swipe sideways to see the full tray from the cold aisle to the hot aisle."
      controls={
        <>
          <ModeToggle
            value={mode}
            onChange={(id) => {
              setMode(id as NodeState)
              step.reset()
            }}
            options={Object.entries(MODES).map(([id, { label }]) => ({ id, label }))}
          />
          <PlayRow step={step}>The working fans turn while it plays.</PlayRow>
        </>
      }
      caption={
        <>
          {scene.caption}
          <EvidencePanel state={mode} />
        </>
      }
    >
      <svg
        viewBox="0 0 1080 588"
        role="img"
        aria-label={`HGX tray in ${scene.label} with mask ${scene.mask}`}
        className={`one-step ${step.run}`}
        onAnimationEnd={step.onAnimationEnd}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="16" y="16" width="1048" height="556" rx="18" fill="var(--svg-panel)" stroke="var(--line)" />

        <text x="36" y="40" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          FRONT OF CHASSIS · COLD AISLE
        </text>
        <rect
          x="36"
          y="50"
          width="1008"
          height="92"
          rx="10"
          fill="var(--bg-inset)"
          stroke={scene.fansOk.every(Boolean) ? 'var(--accent)' : 'var(--amber)'}
        />
        <text x="52" y="70" fill="var(--text)" fontSize="12" fontFamily={MONO}>
          FRONT INTAKE FANS
        </text>
        {scene.fansOk.map((ok, index) => {
          const x = FAN_XS[index]
          const feedsLane6 = mode === 'thermal' && index === 5
          return (
            <g key={`fan-${index}`}>
              <circle
                cx={x}
                cy="96"
                r="18"
                fill="var(--svg-chip)"
                stroke={ok ? 'var(--accent)' : 'var(--red)'}
                strokeWidth={feedsLane6 ? 2.2 : 1.2}
              />
              <g transform={`translate(${x} 96)`}>
                <g className={ok ? 'fan-rotor spin' : 'fan-rotor'}>
                  <path d="M0 -11 L4 0 L0 11 L-4 0 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                  <path d="M-11 0 L0 4 L11 0 L0 -4 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                </g>
              </g>
              <text
                x={x}
                y="128"
                textAnchor="middle"
                fill={ok ? 'var(--muted)' : 'var(--red)'}
                fontSize="10"
                fontFamily={MONO}
              >
                FAN {index + 1}
                {ok ? '' : ' STALL'}
              </text>
              <path
                d={`M ${x} 146 L ${x} 156`}
                fill="none"
                stroke={ok ? 'var(--accent)' : 'var(--red)'}
                strokeWidth="1.6"
                markerEnd={ok ? 'url(#tray-air-ok)' : 'url(#tray-air-stall)'}
              />
            </g>
          )
        })}

        <defs>
          <marker id="tray-air-ok" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
            <path d="M0 0 L8 4 L0 8 Z" fill="var(--accent)" />
          </marker>
          <marker id="tray-air-stall" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
            <path d="M0 0 L8 4 L0 8 Z" fill="var(--red)" />
          </marker>
        </defs>

        <text x="36" y="180" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          HGX SXM5 BASEBOARD · GPU 0–7 · mask {scene.mask}
        </text>

        {NODE_READINGS[mode].map((reading, index) => {
          const { x, y } = gpuBox(index)
          const role = gpuRole(mode, index)
          return (
            <g key={`gpu-${index}`}>
              <rect
                x={x}
                y={y}
                width={GPU_W}
                height={GPU_H}
                rx="12"
                fill={gpuFill(mode, role)}
                stroke={gpuStroke(mode, role)}
                strokeWidth={role ? 2.2 : 1.2}
              />
              <text x={x + 14} y={y + 22} fill="var(--text)" fontSize="13" fontFamily={MONO}>
                GPU {index}
              </text>
              <text x={x + 14} y={y + 44} fill="var(--muted)" fontSize="12" fontFamily={MONO}>
                {reading.temperature_gpu_c} °C · {powerText(reading)}
              </text>
              <text x={x + 14} y={y + 66} fill="var(--muted)" fontSize="12" fontFamily={MONO}>
                {reading.clocks_sm_mhz} MHz
              </text>
              <text
                x={x + 14}
                y={y + 86}
                fill={role ? 'var(--amber)' : 'var(--faint)'}
                fontSize="11"
                fontFamily={MONO}
              >
                {role === 'hot'
                  ? 'THERMAL_SLOWDOWN'
                  : role === 'warm'
                    ? 'WARM · UPSTREAM'
                    : mode === 'brake'
                      ? 'HW_POWER_BRAKE'
                      : mode === 'cap'
                        ? 'SW_POWER_CAP'
                        : 'P0'}
              </text>
            </g>
          )
        })}

        <text x="36" y="416" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          REAR OF CHASSIS · HOT AISLE
        </text>

        <path d="M 276 451 L 292 451" fill="none" stroke="var(--line-strong)" strokeWidth="1.6" />
        <path d="M 532 451 L 548 451" fill="none" stroke="var(--line-strong)" strokeWidth="1.6" />
        <path d="M 114 500 L 114 476" fill="none" stroke="var(--line-strong)" strokeWidth="1.6" />
        <PacketPath key={mode} d={scene.path} color={scene.pathColor} ms={3000} />

        <rect
          x="36"
          y="426"
          width="240"
          height="50"
          rx="10"
          fill="var(--svg-chip)"
          stroke={mode === 'brake' ? 'var(--red)' : 'var(--line-strong)'}
        />
        <text x="156" y="446" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily={MONO}>
          PDB
        </text>
        <text x="156" y="464" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
          54V / 12V rails
        </text>

        <rect x="292" y="426" width="240" height="50" rx="10" fill="var(--svg-chip)" stroke="var(--line-strong)" />
        <text x="412" y="446" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily={MONO}>
          VRM
        </text>
        <text x="412" y="464" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
          GPU supply voltage
        </text>

        <rect
          x="548"
          y="426"
          width="496"
          height="50"
          rx="10"
          fill="var(--svg-chip)"
          stroke={scene.pwrBrk ? 'var(--red)' : scene.fleetCap ? 'var(--accent-2)' : 'var(--line-strong)'}
        />
        <text x="796" y="446" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily={MONO}>
          CPLD / BMC
        </text>
        <text
          x="796"
          y="464"
          textAnchor="middle"
          fill={scene.pwrBrk ? 'var(--red)' : scene.fleetCap ? 'var(--accent-2)' : 'var(--muted)'}
          fontSize="11"
          fontFamily={MONO}
        >
          {scene.pwrBrk ? 'PWR_BRK# LOW' : scene.fleetCap ? `${cap.power_limit_w} W cap` : 'PWR_BRK# idle'}
        </text>

        <text x="1044" y="492" textAnchor="end" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          REAR N+1 PSU SHELF
        </text>

        {[1, 2, 3, 4, 5, 6].map((psu) => {
          const failed = scene.failedPsus.includes(psu)
          const x = 36 + (psu - 1) * 168
          return (
            <g key={`psu-${psu}`}>
              <rect
                x={x}
                y="500"
                width="156"
                height="48"
                rx="8"
                fill={failed ? 'color-mix(in srgb, var(--red) 28%, var(--bg-inset))' : 'var(--bg-inset)'}
                stroke={failed ? 'var(--red)' : 'var(--line-strong)'}
              />
              <text
                x={x + 78}
                y="529"
                textAnchor="middle"
                fill={failed ? 'var(--red)' : 'var(--text)'}
                fontSize="12"
                fontFamily={MONO}
              >
                PSU {psu}
                {failed ? ' FAIL' : ''}
              </text>
            </g>
          )
        })}

      </svg>
    </NoteFigure>
  )
}
