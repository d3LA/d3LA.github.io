import { useState } from 'react'
import { learnModules } from '../modules/learn/registry'

export function Learn() {
  const [active, setActive] = useState(learnModules[0]?.id ?? '01')
  const current = learnModules.find((mod) => mod.id === active) ?? learnModules[0]

  return (
    <>
      <div className="learn-hero">
        <p className="kicker">Educational visualizers</p>
        <h1>Learn</h1>
        <p className="lede">
          Interactive maps of NVLink versus PCIe topology, then thermal
          slowdown, rack power caps, and PWR_BRK#.
        </p>
      </div>
      <div className="learn-nav">
        {learnModules.map((mod) => (
          <button
            key={mod.id}
            type="button"
            className={active === mod.id ? 'active' : undefined}
            onClick={() => setActive(mod.id)}
          >
            <strong>{mod.title}</strong>
            <span className="muted">{mod.blurb}</span>
          </button>
        ))}
      </div>
      {current ? <current.View /> : null}
    </>
  )
}
