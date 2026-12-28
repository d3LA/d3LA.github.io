import { useEffect, useMemo, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { DrainTriage } from './DrainTriage'
import { FloorTriageTable, PowerCalculator } from './PowerCalculator'
import { scenarios, type Scenario, type ScenarioId } from './scenarios'

function fullMask(mask: string): string {
  return `0x${Number.parseInt(mask, 16).toString(16).padStart(16, '0')}`
}

function gpuMask(state: Scenario['gpus'][number]['state']): string {
  if (state === 'slow') return fullMask('0x60')
  if (state === 'cap') return fullMask('0x04')
  if (state === 'brake') return fullMask('0x80')
  return fullMask('0x0')
}

function scenarioLog(scenario: Scenario): string {
  const rows = scenario.gpus.map(
    (gpu, index) =>
      `${index}, ${gpu.temp}, ${gpu.power.toFixed(2)} W, ${gpu.limit.toFixed(2)} W, ${gpu.clock} MHz, ${gpuMask(gpu.state)}`,
  )
  return [
    '$ nvidia-smi --query-gpu=index,temperature.gpu,power.draw,power.limit,clocks.current.sm,clocks_throttle_reasons.active --format=csv',
    'index, temperature.gpu, power.draw [W], power.limit [W], clocks.current.sm [MHz], clocks_throttle_reasons.active',
    ...rows,
  ].join('\n')
}

function gpuFill(state: string): string {
  switch (state) {
    case 'slow':
      return 'color-mix(in srgb, var(--amber) 32%, var(--svg-chip))'
    case 'warm':
      return 'color-mix(in srgb, var(--amber) 14%, var(--svg-chip))'
    case 'cap':
      return 'color-mix(in srgb, var(--accent-2) 26%, var(--svg-chip))'
    case 'brake':
      return 'color-mix(in srgb, var(--red) 28%, var(--svg-chip))'
    case 'wait':
      return 'color-mix(in srgb, var(--red) 14%, var(--svg-chip))'
    default:
      return 'var(--svg-chip)'
  }
}

export function ThrottleSimulator() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('healthy')
  const [playing, setPlaying] = useState(true)
  const [playMs, setPlayMs] = useState(0)
  const reduced = usePrefersReducedMotion()
  const scenario = scenarios.find((item) => item.id === scenarioId) ?? scenarios[0]
  const playRef = useRef(0)

  useEffect(() => {
    if (!playing || reduced) return
    let raf = 0
    let last = performance.now()
    const loopMs = scenario.stepMs + 16
    const tick = (now: number) => {
      const dt = now - last
      last = now
      const step = Math.max(0, dt) / 18
      playRef.current = (playRef.current + step) % loopMs
      setPlayMs(Math.max(0, playRef.current))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, reduced, scenario.stepMs])

  const maxCompute = Math.max(...scenario.computeMs)
  const sync = 18
  const windowMs = maxCompute + sync + 8
  const head = Math.min(playMs, windowMs)
  const atBarrier = head >= maxCompute

  const fanClass = useMemo(
    () => (playing && !reduced ? 'fan-rotor spin' : 'fan-rotor'),
    [playing, reduced],
  )

  return (
    <section>
      <p className="kicker">Module 02</p>
      <h2>8-GPU H100/H200 power and thermal throttling tray</h2>
      <p className="muted">
        HGX compute tray with six front intake fans, SXM5 baseboard, rear N+1
        PSU shelf, PDB → 54V/12V rails → VRM, BMC/CPLD, Fleet Power Manager and
        a synchronized All-Reduce straggler barrier.
      </p>

      <div className="toolbar">
        <button className="btn" type="button" onClick={() => setPlaying((value) => !value)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <span className="metric muted">
          t = {head.toFixed(0)} ms · {atBarrier ? 'All-Reduce barrier' : 'compute'}
        </span>
      </div>
      <div className="scenario-row">
        {scenarios.map((item) => (
          <button
            key={item.id}
            type="button"
            className={scenarioId === item.id ? 'active' : undefined}
            onClick={() => {
              setScenarioId(item.id)
              playRef.current = 0
              setPlayMs(0)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="viz-hint">Swipe sideways to see the full HGX tray from the cold aisle to the hot aisle.</p>
      <div className="viz-wrap">
        <svg
          viewBox="0 0 980 612"
          role="img"
          aria-label="HGX H100 compute tray simulator"
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <rect x="16" y="16" width="948" height="580" rx="18" fill="var(--svg-panel)" stroke="var(--line)" />
          <text x="32" y="40" fill="var(--muted)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            FRONT OF CHASSIS · COLD AISLE
          </text>
          <rect
            x="32"
            y="50"
            width="916"
            height="92"
            rx="10"
            fill="var(--bg-inset)"
            stroke={scenario.fans.every(Boolean) ? 'var(--accent)' : 'var(--amber)'}
          />
          <text x="48" y="70" fill="var(--text)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            FRONT INTAKE FANS
          </text>
          {scenario.fans.map((ok, index) => {
            const x = 92 + index * 148
            return (
              <g key={`fan-${index}`}>
                <circle cx={x} cy="96" r="18" fill="var(--svg-chip)" stroke={ok ? 'var(--accent)' : 'var(--red)'} />
                <g transform={`translate(${x} 96)`}>
                  <g className={ok ? fanClass : 'fan-rotor'}>
                    <path d="M0 -11 L4 0 L0 11 L-4 0 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                    <path d="M-11 0 L0 4 L11 0 L0 -4 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                  </g>
                </g>
                <text x={x} y="128" textAnchor="middle" fill={ok ? 'var(--muted)' : 'var(--red)'} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                  FAN {index + 1}
                  {ok ? '' : ' STALL'}
                </text>
                <path
                  d={`M ${x} 146 L ${x} 160`}
                  fill="none"
                  stroke={ok ? 'var(--accent)' : 'var(--red)'}
                  strokeWidth="1.6"
                />
                <path
                  d={`M ${x - 5} 154 L ${x} 162 L ${x + 5} 154`}
                  fill="none"
                  stroke={ok ? 'var(--accent)' : 'var(--red)'}
                  strokeWidth="1.6"
                />
              </g>
            )
          })}

          <text x="32" y="180" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            HGX SXM5 BASEBOARD · GPU 0–7 · mask {scenario.mask}
          </text>
          {scenario.gpus.map((gpu, index) => {
            const col = index % 4
            const row = Math.floor(index / 4)
            const x = 32 + col * 232
            const y = 190 + row * 86
            const compute = scenario.computeMs[index]
            const progress = Math.max(0, Math.min(1, compute > 0 ? head / compute : 0))
            const waiting = head > compute && head < maxCompute
            const syncing = head >= maxCompute
            return (
              <g key={`tray-gpu-${index}`}>
                <rect
                  x={x}
                  y={y}
                  width="220"
                  height="76"
                  rx="8"
                  fill={waiting ? gpuFill('wait') : gpuFill(gpu.state)}
                  stroke={waiting ? 'var(--red)' : 'var(--line-strong)'}
                />
                <text x={x + 10} y={y + 18} fill="var(--text)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                  GPU {index}
                </text>
                <text x={x + 10} y={y + 34} fill="var(--muted)" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                  {gpu.temp}°C · {gpu.power}/{gpu.limit}W
                </text>
                <text x={x + 10} y={y + 48} fill="var(--muted)" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                  {gpu.clock} MHz
                </text>
                <rect x={x + 10} y={y + 56} width="200" height="6" rx="3" fill="var(--chip)" />
                <rect
                  x={x + 10}
                  y={y + 56}
                  width={Math.max(0, 200 * (syncing ? 1 : progress))}
                  height="6"
                  rx="3"
                  fill={waiting ? 'var(--red)' : syncing ? 'var(--accent-2)' : 'var(--accent)'}
                />
              </g>
            )
          })}

          <text x="32" y="378" fill="var(--muted)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            REAR OF CHASSIS · HOT AISLE
          </text>
          <rect x="32" y="388" width="220" height="70" rx="10" fill="var(--svg-chip)" stroke={scenario.pwrBrk ? 'var(--red)' : 'var(--line-strong)'} />
          <text x="142" y="416" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
            PDB
          </text>
          <text x="142" y="436" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            54V / 12V rails
          </text>

          <rect x="264" y="388" width="220" height="70" rx="10" fill="var(--svg-chip)" stroke="var(--line-strong)" />
          <text x="374" y="416" textAnchor="middle" fill="var(--text)" fontSize="13" fontFamily="IBM Plex Mono, monospace">
            VRM
          </text>
          <text x="374" y="436" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            GPU supply voltage
          </text>
          <rect x="280" y="444" width="188" height="6" rx="3" fill="var(--chip)" />
          <rect
            x="280"
            y="444"
            width={scenario.pwrBrk ? 56 : scenario.fleetCap ? 134 : 180}
            height="6"
            rx="3"
            fill={scenario.pwrBrk ? 'var(--red)' : scenario.fleetCap ? 'var(--accent-2)' : 'var(--accent)'}
          />

          <rect
            x="496"
            y="388"
            width="452"
            height="70"
            rx="10"
            fill="var(--svg-chip)"
            stroke={scenario.pwrBrk ? 'var(--red)' : scenario.fleetCap ? 'var(--accent-2)' : 'var(--line-strong)'}
          />
          <text x="512" y="412" fill="var(--text)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            CPLD / BMC
          </text>
          <text x="512" y="430" fill={scenario.fleetCap ? 'var(--accent-2)' : 'var(--muted)'} fontSize="11">
            Fleet Power Manager {scenario.fleetCap ? '· 500 W cap' : '· idle'}
          </text>
          <text x="512" y="446" fill={scenario.pwrBrk ? 'var(--red)' : 'var(--muted)'} fontSize="11">
            {scenario.pwrBrk ? 'PWR_BRK# LOW' : 'PWR_BRK# idle'}
            {' · '}
            {atBarrier
              ? 'All-Reduce barrier closed'
              : maxCompute > Math.min(...scenario.computeMs)
                ? 'straggler still in compute'
                : 'ranks in compute'}
          </text>

          <text x="32" y="478" fill="var(--muted)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            REAR N+1 PSU SHELF
          </text>
          {[1, 2, 3, 4, 5, 6].map((psu) => {
            const tripped = scenario.psuTrip === psu
            const x = 32 + (psu - 1) * 154
            return (
              <g key={`psu-${psu}`}>
                <rect
                  x={x}
                  y="490"
                  width="144"
                  height="52"
                  rx="8"
                  fill={tripped ? 'color-mix(in srgb, var(--red) 28%, var(--bg-inset))' : 'var(--bg-inset)'}
                  stroke={tripped ? 'var(--red)' : 'var(--line-strong)'}
                />
                <text x={x + 72} y="521" textAnchor="middle" fill={tripped ? 'var(--red)' : 'var(--text)'} fontSize="13" fontFamily="IBM Plex Mono, monospace">
                  PSU {psu}
                  {tripped ? ' TRIP' : ''}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <pre className="learn-log">{scenarioLog(scenario)}</pre>

      <article className="card" style={{ marginTop: 12 }}>
        <p className="module-tag">{scenario.label}</p>
        <p>{scenario.summary}</p>
      </article>

      <section className="section">
        <h3>Synchronized All-Reduce straggler barrier</h3>
        <p className="muted">
          Compute then All-Reduce. Red is straggler wait. The amber line is the
          barrier: no rank enters All-Reduce until the slowest GPU finishes.
          Slowest compute on this tray: {maxCompute} ms.
        </p>
        <div className="timeline">
          {scenario.computeMs.map((compute, index) => {
            const wait = Math.max(0, maxCompute - compute)
            const scale = 100 / windowMs
            return (
              <div className="tl-row" key={`tl-${index}`}>
                <span className="mono">GPU {index}</span>
                <div className="tl-track">
                  <span className="tl-compute" style={{ left: 0, width: `${compute * scale}%` }} />
                  {wait > 0 ? (
                    <span
                      className="tl-wait"
                      style={{ left: `${compute * scale}%`, width: `${wait * scale}%` }}
                    />
                  ) : null}
                  <span
                    className="tl-sync"
                    style={{
                      left: `${(compute + wait) * scale}%`,
                      width: `${sync * scale}%`,
                    }}
                  />
                  <span className="tl-barrier" style={{ left: `${maxCompute * scale}%` }} />
                  <span className="tl-playhead" style={{ left: `${head * scale}%` }} />
                </div>
                <span className="metric muted">{compute} ms</span>
              </div>
            )
          })}
        </div>
        <div className="legend">
          <span><i className="swatch" style={{ background: 'var(--accent)' }} />compute</span>
          <span><i className="swatch" style={{ background: 'var(--red)' }} />straggler wait</span>
          <span><i className="swatch" style={{ background: 'var(--accent-2)' }} />All-Reduce</span>
          <span><i className="swatch" style={{ background: 'var(--amber)' }} />barrier</span>
        </div>
      </section>

      <PowerCalculator />
      <FloorTriageTable />
      <DrainTriage />
    </section>
  )
}
