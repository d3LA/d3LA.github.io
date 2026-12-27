import { useState } from 'react'
import { learnModules } from '../modules/learn/registry'

export function Learn() {
  const [active, setActive] = useState(learnModules[0]?.id ?? '01')
  const current = learnModules.find((mod) => mod.id === active) ?? learnModules[0]

  return (
    <>
      <p className="kicker">Educational visualizers</p>
      <h1>Learn</h1>
      <p className="lede">
        Animated maps of the same faults the triage kit classifies: topology
        rails, thermal slowdown, rack power caps, and PWR_BRK#.
      </p>
      <div className="learn-nav">
        {learnModules.map((mod) => (
          <button
            key={mod.id}
            type="button"
            className={active === mod.id ? 'active' : undefined}
            onClick={() => setActive(mod.id)}
          >
            {mod.title}
          </button>
        ))}
      </div>
      {current ? <current.View /> : null}
    </>
  )
}
