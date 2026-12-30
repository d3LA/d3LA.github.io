import { NodeReadings } from './NodeReadings'
import { TopoVisualizer } from './TopoVisualizer'
import { TrafficPaths } from './TrafficPaths'

export function TopoModule() {
  return (
    <>
      <TopoVisualizer />
      <TrafficPaths />
      <NodeReadings />
    </>
  )
}
