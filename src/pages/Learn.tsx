import { useMemo, useState } from 'react'
import {
  LayerBadges,
  StackEmptyState,
  StackLayerFilter,
} from '../components/StackLayerFilter'
import { layerCounts, matchesLayer, type StackFilter } from '../data/layers'
import { learnModules } from '../modules/learn/registry'

export function Learn() {
  const [filter, setFilter] = useState<StackFilter>('All')
  const [active, setActive] = useState(learnModules[0]?.id ?? '01')
  const counts = useMemo(() => layerCounts(learnModules), [])
  const visible = learnModules.filter((mod) => matchesLayer(mod.layers, filter))
  const current = visible.find((mod) => mod.id === active) ?? visible[0]

  return (
    <>
      <div className="learn-hero">
        <p className="kicker">Educational visualizers</p>
        <h1>Learn</h1>
        <p className="lede">
          Interactive maps of NVLink versus PCIe topology, then thermal
          slowdown, rack power caps and PWR_BRK#.
        </p>
      </div>
      <StackLayerFilter value={filter} counts={counts} onChange={setFilter} />
      {visible.length === 0 ? (
        <div className="section">
          <StackEmptyState />
        </div>
      ) : (
        <>
          <div className="learn-nav">
            {visible.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className={current?.id === mod.id ? 'active' : undefined}
                onClick={() => setActive(mod.id)}
              >
                <strong>{mod.title}</strong>
                <LayerBadges layers={mod.layers} />
                <span className="muted">{mod.blurb}</span>
              </button>
            ))}
          </div>
          {current ? <current.View /> : null}
        </>
      )}
    </>
  )
}
