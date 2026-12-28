import { GpuBypassDiagram } from './GpuBypassDiagram'
import { HgxNvswitchDiagram } from './HgxNvswitchDiagram'
import { HgxTrayThrottleSim } from './HgxTrayThrottleSim'
import { NcclTwoNodeDiagram } from './NcclTwoNodeDiagram'
import { NvlinkFailureDiagram } from './NvlinkFailureDiagram'
import { StragglerStepTimeline } from './StragglerStepTimeline'

export function NoteVisual({ id }: { id: string }) {
  switch (id) {
    case 'hgx-nvswitch-900gbps':
      return <HgxNvswitchDiagram />
    case 'gpu0-gpu7-bypass':
      return <GpuBypassDiagram />
    case 'nvlink-failure':
      return <NvlinkFailureDiagram />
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
