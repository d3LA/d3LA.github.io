import type { ComponentType } from 'react'
import type { StackLayer } from '../../data/layers'
import { FieldScenarios } from './scenarios/FieldScenarios'
import { ThrottleSimulator } from './throttle/ThrottleSimulator'
import { TopoModule } from './topo/TopoModule'

export type LearnModule = {
  id: string
  slug: string
  title: string
  blurb: string
  layers: StackLayer[]
  View: ComponentType
}

// Register Day 3, Day 4, ... here after adding a visualizer under src/modules/learn/.
export const learnModules: LearnModule[] = [
  {
    id: '01',
    slug: 'topo',
    title: 'Module 01 · Node topology',
    blurb: 'nvidia-smi topo -m visualizer for NV18, PIX, NODE and SYS.',
    layers: ['Node & Hardware', 'Fabric & Networking'],
    View: TopoModule,
  },
  {
    id: '02',
    slug: 'throttle',
    title: 'Module 02 · Power & thermal tray',
    blurb: 'HGX tray simulator, straggler timeline, cube-law calculator.',
    layers: ['Silicon & Package', 'Node & Hardware'],
    View: ThrottleSimulator,
  },
  {
    id: 'scenarios',
    slug: 'scenarios',
    title: 'Field scenarios',
    blurb: 'Read what the tools show, make the call and see why.',
    layers: ['Node & Hardware', 'Fabric & Networking'],
    View: FieldScenarios,
  },
]
