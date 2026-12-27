import { useEffect, useMemo, useState } from 'react'
import { FloorTriageTable, PowerCalculator } from './PowerCalculator'
import { scenarios, type ScenarioId } from './scenarios'

function gpuFill(state: string): string {
  switch (state) {
    case 'slow':
      return 'color-mix(in srgb, var(--amber) 35%, var(--bg-card))'
    case 'cap':
      return 'color-mix(in srgb, var(--accent-2) 28%, var(--bg-card))'
    case 'brake':
      return 'color-mix(in srgb, var(--red) 30%, var(--bg-card))'
    case 'wait':
      return 'color-mix(in srgb, var(--red) 16%, var(--bg-card))'
    default:
      return 'var(--bg-card)'
  }
}

export function ThrottleSimulator() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('healthy')
  const [playing, setPlaying] = useState(true)
  const [t, setT] = useState(0)
  const scenario = scenarios.find((item) => item.id === scenarioId) ?? scenarios[0]

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      setT((current) => (current + 1) % (scenario.stepMs + 8))
    }, 40)
    return () => window.clearInterval(id)
  }, [playing, scenario.stepMs])

  const playMs = Math.min(t, scenario.stepMs)
  const maxCompute = Math.max(...scenario.computeMs)

  const fanSpin = useMemo(
    () => scenario.fans.map((ok) => (ok ? '2.4s' : '0s')),
    [scenario],
  )

  return (
    <section>
      <p className="kicker">Module 02</p>
      <h2>8-GPU H100/H200 power and thermal throttling tray</h2>
      <p className="muted">
        HGX compute tray: 6 front intake fans, SXM5 baseboard, rear N+1 PSU
        shelf, PDB → 54V/12V rails → VRM, BMC/CPLD, Fleet Power Manager, and a
        live 8-GPU training-step timeline with the straggler sync barrier.
      </p>

      <div className="toolbar">
        <button className="btn" type="button" onClick={() => setPlaying((value) => !value)}>
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>
      <div className="scenario-row">
        {scenarios.map((item) => (
          <button
            key={item.id}
            type="button"
            className={scenarioId === item.id ? 'active' : undefined}
            onClick={() => {
              setScenarioId(item.id)
              setT(0)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="viz-hint">Swipe sideways to see the full HGX tray, including the power shelf.</p>
      <div className="viz-wrap">
        <svg
          viewBox="0 0 980 430"
          role="img"
          aria-label="HGX H100 compute tray simulator"
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <rect x="16" y="16" width="948" height="398" rx="16" fill="var(--bg-card)" stroke="var(--line)" />
          <text x="32" y="40" fill="var(--muted)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            FRONT INTAKE
          </text>
          {scenario.fans.map((ok, index) => {
            const x = 70 + index * 70
            return (
              <g key={`fan-${index}`}>
                <circle cx={x} cy="78" r="22" fill="var(--bg-inset)" stroke={ok ? 'var(--accent)' : 'var(--red)'} />
                <g transform={`translate(${x} 78)`}>
                  <g>
                    {ok && playing ? (
                      <animateTransform
                        attributeName="transform"
                        type="rotate"
                        from="0"
                        to="360"
                        dur={fanSpin[index]}
                        repeatCount="indefinite"
                      />
                    ) : null}
                    <path d="M0 -14 L4 0 L0 14 L-4 0 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                    <path d="M-14 0 L0 4 L14 0 L0 -4 Z" fill={ok ? 'var(--accent)' : 'var(--red)'} />
                  </g>
                </g>
                <text x={x} y="114" textAnchor="middle" fill={ok ? 'var(--muted)' : 'var(--red)'} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                  FAN {index + 1}
                  {ok ? '' : ' STALL'}
                </text>
              </g>
            )
          })}

          <rect x="40" y="132" width="620" height="168" rx="12" fill="var(--bg-inset)" stroke="var(--line-strong)" />
          <text x="52" y="152" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            HGX SXM5 BASEBOARD
          </text>
          {scenario.gpus.map((gpu, index) => {
            const col = index % 4
            const row = Math.floor(index / 4)
            const x = 58 + col * 148
            const y = 164 + row * 64
            return (
              <g key={`tray-gpu-${index}`}>
                <rect x={x} y={y} width="136" height="54" rx="8" fill={gpuFill(gpu.state)} stroke="var(--line-strong)" />
                <text x={x + 8} y={y + 18} fill="var(--text)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                  GPU {index}
                </text>
                <text x={x + 8} y={y + 36} fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
                  {gpu.temp}°C · {gpu.power}/{gpu.limit}W
                </text>
                <text x={x + 8} y={y + 50} fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
                  {gpu.clock} MHz
                </text>
              </g>
            )
          })}

          <rect x="676" y="132" width="268" height="168" rx="12" fill="var(--bg-inset)" stroke="var(--line-strong)" />
          <text x="690" y="152" fill="var(--muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            POWER / MGMT
          </text>
          <text x="690" y="176" fill="var(--text)" fontSize="12">
            PDB → 54V / 12V → VRM
          </text>
          <text x="690" y="198" fill={scenario.fleetCap ? 'var(--accent-2)' : 'var(--muted)'} fontSize="12">
            Fleet Power Manager {scenario.fleetCap ? '· 500 W cap' : '· idle'}
          </text>
          <text x="690" y="220" fill={scenario.pwrBrk ? 'var(--red)' : 'var(--muted)'} fontSize="12">
            BMC / CPLD {scenario.pwrBrk ? '· PWR_BRK# LOW' : '· PWR_BRK# idle'}
          </text>
          <text x="690" y="248" fill="var(--nv)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            4x NVSwitch
          </text>
          <text x="690" y="276" fill="var(--muted)" fontSize="12">
            mask {scenario.mask}
          </text>

          <text x="32" y="324" fill="var(--muted)" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            REAR N+1 PSU SHELF
          </text>
          {[1, 2, 3, 4, 5, 6].map((psu) => {
            const tripped = scenario.psuTrip === psu
            const x = 40 + (psu - 1) * 150
            return (
              <g key={`psu-${psu}`}>
                <rect
                  x={x}
                  y="338"
                  width="136"
                  height="52"
                  rx="8"
                  fill={tripped ? 'color-mix(in srgb, var(--red) 28%, var(--bg-inset))' : 'var(--bg-inset)'}
                  stroke={tripped ? 'var(--red)' : 'var(--line-strong)'}
                />
                <text x={x + 68} y="368" textAnchor="middle" fill={tripped ? 'var(--red)' : 'var(--text)'} fontSize="13" fontFamily="IBM Plex Mono, monospace">
                  PSU {psu}
                  {tripped ? ' TRIP' : ''}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <article className="card" style={{ marginTop: 12 }}>
        <p className="module-tag">{scenario.label}</p>
        <p>{scenario.summary}</p>
      </article>

      <section className="section">
        <h3>8-GPU training step timeline</h3>
        <p className="muted">
          Compute then All-Reduce. Red is straggler wait. Playhead is {playMs} ms
          of a {scenario.stepMs} ms window. Slowest compute on this tray:{' '}
          {maxCompute} ms.
        </p>
        <div className="timeline">
          {scenario.computeMs.map((compute, index) => {
            const wait = Math.max(0, maxCompute - compute)
            const sync = 18
            const scale = 100 / (maxCompute + sync + 8)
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
                  <span className="tl-playhead" style={{ left: `${playMs * scale}%` }} />
                </div>
                <span className="metric muted">{compute} ms</span>
              </div>
            )
          })}
        </div>
        <div className="legend">
          <span>
            <i className="swatch" style={{ background: 'var(--accent)' }} />
            compute
          </span>
          <span>
            <i className="swatch" style={{ background: 'var(--red)' }} />
            straggler wait
          </span>
          <span>
            <i className="swatch" style={{ background: 'var(--accent-2)' }} />
            All-Reduce
          </span>
        </div>
      </section>

      <PowerCalculator />
      <FloorTriageTable />
    </section>
  )
}
