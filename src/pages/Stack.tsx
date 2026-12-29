import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EvidencePanel } from '../components/EvidencePanel'
import {
  STACK_LAYERS,
  TRACE_SCENARIOS,
  layerById,
  scenarioById,
  type StackLayerId,
  type TraceScenarioId,
} from '../data/stack'

function statusClass(status: string): string {
  if (status === 'FAULT ORIGIN') return 'is-fault'
  if (status === 'IMPACTED') return 'is-impacted'
  if (status === 'SPRINT NEXT') return 'is-sprint'
  return 'is-nominal'
}

export function Stack() {
  const [scenarioId, setScenarioId] = useState<TraceScenarioId>('healthy')
  const [layerId, setLayerId] = useState<StackLayerId>('L1')
  const scenario = scenarioById(scenarioId)
  const layer = layerById(layerId)
  const proof = scenario.proof[layer.id]
  const effectLabel = scenario.layerEvidence?.[layer.id].evidence.label

  return (
    <div className="rack">
      <header className="rack-hero">
        <p className="kicker">Rack Command</p>
        <h1>Silicon → Tokens</h1>
        <p className="lede">
          Trace a floor event from the package through the node, fabric and
          cluster until it shows up as step time or tokens. Pick a scenario,
          then walk L0 through L4 to read the cause-and-effect chain.
        </p>
        <p>
          <Link to="/systems">See the rack, the hall and the data center in 3D</Link>
        </p>
      </header>

      <section className="rack-trace" aria-label="Trace scenarios">
        <div className="rack-trace-head">
          <p className="rack-kicker">Trace scenario</p>
          <p className="rack-step mono">{scenario.stepReadout}</p>
        </div>
        <div className="rack-scenarios" role="tablist" aria-label="Trace scenario">
          {TRACE_SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={scenarioId === item.id}
              className={scenarioId === item.id ? 'active' : undefined}
              onClick={() => {
                setScenarioId(item.id)
                const origin = STACK_LAYERS.find(
                  (layerItem) => item.statuses[layerItem.id] === 'FAULT ORIGIN',
                )
                if (origin) setLayerId(origin.id)
              }}
            >
              <strong>{item.label}</strong>
              <span className="mono">{item.stepReadout}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="rack-body">
        <nav className="rack-spine" aria-label="Stack layers">
          {STACK_LAYERS.map((item) => {
            const status = scenario.statuses[item.id]
            return (
              <button
                key={item.id}
                type="button"
                className={layerId === item.id ? 'active' : undefined}
                aria-pressed={layerId === item.id}
                onClick={() => setLayerId(item.id)}
              >
                <span className="rack-layer-id mono">{item.id}</span>
                <span className="rack-layer-name">{item.name}</span>
                <span className={`rack-status ${statusClass(status)}`}>{status}</span>
              </button>
            )
          })}
        </nav>

        <div className="rack-main">
          <section className="rack-path" aria-label="Causal signal path">
            <p className="rack-kicker">End-to-end causal signal path</p>
            <div className="rack-path-nodes">
              {STACK_LAYERS.map((item, index) => (
                <div className="rack-path-item" key={item.id}>
                  {index > 0 ? <span className="rack-path-arrow" aria-hidden="true">→</span> : null}
                  <button
                    type="button"
                    className={layerId === item.id ? 'active' : undefined}
                    onClick={() => setLayerId(item.id)}
                  >
                    <span className="mono">{item.id}</span>
                    <span>{scenario.telemetry[item.id]}</span>
                  </button>
                </div>
              ))}
            </div>
            <p className="rack-readout mono">
              [{layer.id} TELEMETRY] {scenario.telemetry[layer.id]}
            </p>
          </section>

          <section className="rack-ripple" aria-label="Why it ripples up">
            <p className="rack-kicker">
              Why it ripples up · {layer.id} · {scenario.statuses[layer.id]}
              {effectLabel ? ` · ${effectLabel}` : ''}
            </p>
            <h2>
              {layer.id} · {layer.name}
            </h2>
            <p>{scenario.ripple[layer.id]}</p>
          </section>

          <EvidencePanel state={scenario.id} />

          <section className="rack-owns" aria-label="What this layer owns">
            <p className="rack-kicker">What this layer owns</p>
            <p>{layer.owns}</p>
          </section>

          <section className="rack-proof" aria-label="What command proves it?">
            <p className="rack-kicker">What command proves it?</p>
            <pre className="rack-command mono">{`$ ${proof.command}\n${proof.output}`}</pre>
            <p>{proof.lookFor}</p>
          </section>

          {layer.nvlinkExplainer ? (
            <section className="rack-nvlink" aria-label={layer.nvlinkExplainer.title}>
              <p className="rack-kicker">L0 silicon micro-explainer</p>
              <h2>{layer.nvlinkExplainer.title}</h2>
              {layer.nvlinkExplainer.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <p>
                <Link to="/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk">
                  Day 2 note
                </Link>
                {' · '}
                P = C · V² · f power physics
              </p>
            </section>
          ) : null}

          <section className="rack-grid">
            <article className="rack-panel">
              <p className="rack-kicker">
                {layer.id} · {layer.name}
              </p>
              <h2>Key telemetry and floor specs</h2>
              <dl className="rack-specs">
                {layer.specs.map((spec) => (
                  <div key={spec.label}>
                    <dt>{spec.label}</dt>
                    <dd className="mono">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </article>

            <article className="rack-panel">
              <p className="rack-kicker">Linked notes and visualizers</p>
              <h2>Open the matching floor material</h2>
              {layer.links.length > 0 ? (
                <ul className="rack-links">
                  {layer.links.map((link) => (
                    <li key={`${link.to}-${link.label}`}>
                      <Link to={link.to}>{link.label}</Link>
                      <span>{link.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {layer.sprint.length > 0 ? (
                <ul className="rack-sprint">
                  {layer.sprint.map((item) => (
                    <li key={item.label}>
                      <span className="rack-status is-sprint">SPRINT NEXT</span>
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          </section>
        </div>
      </div>

      <footer className="rack-verdict">
        <p className="rack-kicker">Floor triage verdict</p>
        <p className="mono">{scenario.verdict}</p>
      </footer>
    </div>
  )
}
