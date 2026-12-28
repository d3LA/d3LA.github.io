import type { StackLayer } from '../data/layers'

export function LayerBadges({
  layers,
  lead = true,
}: {
  layers: readonly StackLayer[]
  lead?: boolean
}) {
  const text = layers.join(' · ')
  return <span className="layer-meta">{lead ? ` · ${text}` : text}</span>
}
