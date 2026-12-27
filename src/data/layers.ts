export const STACK_LAYERS = [
  'Silicon & Package',
  'Node & Hardware',
  'Fabric & Networking',
  'Cluster & Orchestration',
  'Inference & Tokens',
] as const

export type StackLayer = (typeof STACK_LAYERS)[number]
export type StackFilter = 'All' | StackLayer

export function matchesLayer(
  layers: readonly StackLayer[],
  filter: StackFilter,
): boolean {
  return filter === 'All' || layers.includes(filter)
}

export function layerCounts(
  items: readonly { layers: readonly StackLayer[] }[],
): Record<StackLayer, number> {
  const counts = Object.fromEntries(
    STACK_LAYERS.map((layer) => [layer, 0]),
  ) as Record<StackLayer, number>

  for (const item of items) {
    for (const layer of item.layers) {
      counts[layer] += 1
    }
  }

  return counts
}
