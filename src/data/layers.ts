export const STACK_LAYERS = [
  'Silicon & Package',
  'Node & Hardware',
  'Fabric & Networking',
  'Cluster & Orchestration',
  'Inference & Tokens',
] as const

export type StackLayer = (typeof STACK_LAYERS)[number]
