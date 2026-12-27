import {
  STACK_LAYERS,
  type StackFilter,
  type StackLayer,
} from '../data/layers'

type Props = {
  value: StackFilter
  counts: Record<StackLayer, number>
  onChange: (next: StackFilter) => void
}

export function StackLayerFilter({ value, counts, onChange }: Props) {
  return (
    <div className="stack-filter" role="tablist" aria-label="Silicon to Tokens stack layer">
      <p className="stack-filter-label">Silicon → Tokens</p>
      <div className="stack-filter-pills">
        <button
          type="button"
          role="tab"
          aria-selected={value === 'All'}
          className={value === 'All' ? 'active' : undefined}
          onClick={() => onChange('All')}
        >
          All
        </button>
        {STACK_LAYERS.map((layer) => {
          const empty = counts[layer] === 0
          return (
            <button
              key={layer}
              type="button"
              role="tab"
              aria-selected={value === layer}
              className={[
                value === layer ? 'active' : undefined,
                empty ? 'is-empty' : undefined,
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onChange(layer)}
            >
              {layer}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function LayerBadges({ layers }: { layers: readonly StackLayer[] }) {
  return (
    <div className="layer-badges">
      {layers.map((layer) => (
        <span className="layer-badge" key={layer}>
          {layer}
        </span>
      ))}
    </div>
  )
}

export function StackEmptyState() {
  return (
    <article className="card stack-empty">
      <p className="muted">Upcoming sprint modules in this layer.</p>
    </article>
  )
}
