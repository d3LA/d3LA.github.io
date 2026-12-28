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
    blurb:
      'Read nvidia-smi topo -m on an 8-GPU server. See what NV18, PIX, NODE and SYS mean and which path the data takes.',
    layers: ['Node & Hardware', 'Fabric & Networking'],
    View: TopoModule,
  },
  {
    id: '02',
    slug: 'throttle',
    title: 'Module 02 · Power & thermal tray',
    blurb:
      'Heat, cap or brake an 8-GPU HGX tray and watch the clocks drop. See how one slow GPU holds back the whole training step.',
    layers: ['Silicon & Package', 'Node & Hardware'],
    View: ThrottleSimulator,
  },
  {
    id: 'scenarios',
    slug: 'scenarios',
    title: 'Field scenarios',
    blurb:
      'Practice on common GPU server problems. Read what the tools show, make the call and see why each trap is wrong.',
    layers: ['Node & Hardware', 'Fabric & Networking'],
    View: FieldScenarios,
  },
]
