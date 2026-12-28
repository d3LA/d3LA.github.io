import { useSearchParams } from 'react-router-dom'
import { LayerBadges } from '../components/StackLayerFilter'
import { learnModules } from '../modules/learn/registry'

export function Learn() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('module')
  const current =
    learnModules.find((mod) => mod.id === requested) ?? learnModules[0]

  return (
    <>
      <div className="learn-hero">
        <p className="kicker">Educational visualizers</p>
        <h1>Learn</h1>
        <p className="lede">
          Interactive maps of NVLink versus PCIe topology, then thermal
          slowdown, rack power caps and PWR_BRK#. The field scenarios let you make
          the call yourself.
        </p>
      </div>
      <div className="learn-nav">
        {learnModules.map((mod) => (
          <button
            key={mod.id}
            type="button"
            className={current?.id === mod.id ? 'active' : undefined}
            onClick={() => setParams({ module: mod.id })}
          >
            <strong>{mod.title}</strong>
            <LayerBadges layers={mod.layers} lead={false} />
            <span className="muted">{mod.blurb}</span>
          </button>
        ))}
      </div>
      {current ? <current.View /> : null}
    </>
  )
}
