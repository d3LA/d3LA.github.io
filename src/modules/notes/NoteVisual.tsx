import { GpuBypassDiagram } from './GpuBypassDiagram'
import { HgxNvswitchDiagram } from './HgxNvswitchDiagram'
import { HgxTrayThrottleSim } from './HgxTrayThrottleSim'
import { NcclTwoNodeDiagram } from './NcclTwoNodeDiagram'
import { Nv18FallbackDiagram } from './Nv18FallbackDiagram'
import { StragglerStepTimeline } from './StragglerStepTimeline'

export function NoteVisual({ id }: { id: string }) {
  switch (id) {
    case 'hgx-nvswitch-900gbps':
      return <HgxNvswitchDiagram />
    case 'gpu0-gpu7-bypass':
      return <GpuBypassDiagram />
    case 'nv18-vs-sys-fallback':
      return <Nv18FallbackDiagram />
    case 'nccl-two-node-rail':
      return <NcclTwoNodeDiagram />
    case 'straggler-step-timeline':
      return <StragglerStepTimeline />
    case 'hgx-tray-throttle-sim':
      return <HgxTrayThrottleSim />
    default:
      return null
  }
}
