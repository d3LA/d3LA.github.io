import type { ComponentType } from 'react'
import { Day1Triage } from './topo/Day1Triage'
import { TopoVisualizer } from './topo/TopoVisualizer'
import { ThrottleSimulator } from './throttle/ThrottleSimulator'

export type LearnModule = {
  id: string
  slug: string
  title: string
  blurb: string
  View: ComponentType
}

function TopoModule() {
  return (
    <>
      <TopoVisualizer />
      <Day1Triage />
    </>
  )
}

// Register Day 3, Day 4, ... here after adding a visualizer under src/modules/learn/.
export const learnModules: LearnModule[] = [
  {
    id: '01',
    slug: 'topo',
    title: 'Module 01 · Intra-node topology',
    blurb: 'nvidia-smi topo -m visualizer for NV18, PIX, NODE, and SYS.',
    View: TopoModule,
  },
  {
    id: '02',
    slug: 'throttle',
    title: 'Module 02 · Power & thermal tray',
    blurb: 'HGX tray simulator, straggler timeline, cube-law calculator.',
    View: ThrottleSimulator,
  },
]
