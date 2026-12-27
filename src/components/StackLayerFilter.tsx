import type { StackLayer } from '../data/layers'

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
