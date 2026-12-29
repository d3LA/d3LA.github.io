// What happens in the hall when something breaks. Only effects: no repair steps.
import type { Evidence } from '../rack3d/facts'
import { hallAt, shelfPowerLeft, toNearest, whole } from './numbers'
import { SOURCES } from './sources'
import type { FaultKind } from './state'
import type { Fact } from './utilities'

export type Report = {
  headline: string
  summary: string
  evidence: Evidence
  facts: Fact[]
  note: string
}
type Fault = {
  id: FaultKind
  name: string
  group: 'Cooling' | 'Power' | 'Network'
  /** The places a visitor can pick, and what they are called together. */
  choice: { name: string; options: string[] } | null
  report: (target: number) => Report
}

const { schneider, superPodNetwork, superPodStorage, selfHealing, leakDetection } = SOURCES
const full = hallAt(1)
const RAILS = { name: 'Rail', options: ['1', '2', '3', '4'] }

export const FAULTS: Fault[] = [
  {
    id: 'cdu',
    name: 'Coolant unit',
    group: 'Cooling',
    choice: { name: 'Pod', options: ['1', '2', '3'] },
    report: (pod) => ({
      headline: `All 1,152 GPUs of pod ${pod + 1} keep running`,
      summary: 'Each pod has three coolant units and needs two. The other two pump harder and take over the heat.',
      evidence: 'documented',
      facts: [
        ['Units left', '2 of 3 in this pod', 'documented', schneider],
        ['Heat per unit', `${whole(full.coolantUnit)} kW before, ${whole(full.coolantUnitAlone)} kW now`, 'calculated', schneider],
        ['Other pods', 'No change. Each pod has a loop of its own.', 'inferred'],
        ['A second failure', 'One unit would face the heat of 16 racks, so the pod would have to slow down or stop.', 'inferred'],
      ],
      note: 'The design does not give the highest load of one unit.',
    }),
  },
  {
    id: 'fan',
    name: 'Fan wall',
    group: 'Cooling',
    choice: { name: 'Fan wall', options: ['1', '2', '3', '4', '5', '6'] },
    report: () => ({
      headline: 'Every rack still gets cool air',
      summary: 'The hall has six fan walls and needs five. The other five blow harder into the same cold aisles.',
      evidence: 'documented',
      facts: [
        ['Fan walls left', '5 of 6', 'documented', schneider],
        ['Heat per wall', `${whole(full.fanWall)} kW before, ${whole(full.fanWallLess)} kW now`, 'calculated', schneider],
        ['GPUs', 'No change. Liquid takes 87% of the heat of their racks.', 'inferred'],
        ['Watch', 'Drives, power shelves and network switches depend on this air.', 'inferred'],
      ],
      note: 'Air near the stopped wall can get a little warmer. How much depends on the room.',
    }),
  },
  {
    id: 'busway',
    name: 'Busway',
    group: 'Power',
    choice: { name: 'Busway', options: ['A', 'B', 'C', 'D'] },
    report: (busway) => ({
      headline: 'All 576 GPUs of the row keep running',
      summary: `Busway ${'ABCD'[busway]} feeds two of the eight power shelves in each GPU rack. The other six shelves are enough.`,
      evidence: 'calculated',
      facts: [
        ['Power left', `6 × 33 kW = ${shelfPowerLeft} kW for a 132 kW rack`, 'calculated', schneider],
        ['Networking racks', 'Each one has two busways. Four racks of the row now run on one.', 'calculated', schneider],
        ['Other busways', `about ${toNearest(full.busway, 5)} A before, about ${toNearest(full.buswayLess, 5)} A now, limit 800 A`, 'calculated', schneider],
        ['A second failure', 'Four shelves give 132 kW, exactly what the rack needs at full load.', 'calculated', schneider],
      ],
      note: 'The design says each networking rack uses two of the four busways. Which two is our choice.',
    }),
  },
  {
    id: 'utility',
    name: 'Utility power',
    group: 'Power',
    choice: null,
    report: () => ({
      headline: 'The hall keeps running on batteries, then on generators',
      summary: 'Batteries take over at once and hold the full load for 5 minutes. The generators have to be running before that.',
      evidence: 'documented',
      facts: [
        ['Batteries', '5 minutes for the computers, the coolant units and the pumps', 'documented', schneider],
        ['Generators', 'Four of 3 MW. Any three can carry the hall.', 'documented', schneider],
        ['Chillers', 'They stop and start again on generator power.', 'inferred'],
        ['Cold water', 'Tanks hold enough for 5 minutes in between.', 'documented', schneider],
        ['Per chain', `${whole(full.powertrain)} kW with four, ${whole(full.powertrainLess)} kW with three`, 'calculated', schneider],
      ],
      note: 'Pumps stay on batteries because GPUs under load overheat quickly when the coolant stops moving. That reason is our reading.',
    }),
  },
  {
    id: 'leaf',
    name: 'Leaf switch',
    group: 'Network',
    choice: RAILS,
    report: (rail) => ({
      headline: '18 GPUs lose their InfiniBand link',
      summary: `This switch serves rail ${rail + 1} of one rack: one GPU in each of the 18 trays. No other leaf switch can reach those cards.`,
      evidence: 'calculated',
      facts: [
        ['Inside the rack', 'NVLink still joins all 72 GPUs.', 'inferred'],
        ['Training job', 'A job that spans racks stops and starts again from its last checkpoint on other racks.', 'inferred'],
        ['Serving', 'A model that fits in this rack can keep answering.', 'inferred'],
        ['Other racks', 'Seven racks of the row keep all their links.', 'calculated', superPodNetwork],
      ],
      note: 'Some software can use the other three cards instead and run slower. The documents do not say if this hall does.',
    }),
  },
  {
    id: 'spine',
    name: 'Spine switch',
    group: 'Network',
    choice: RAILS,
    report: (rail) => ({
      headline: 'No GPU loses its link',
      summary: 'Every leaf switch has six spine switches above it. The other five take over the traffic.',
      evidence: 'calculated',
      facts: [
        ['Links left', `15 of 18 on the 8 leaf switches of rail ${rail + 1}`, 'calculated', superPodNetwork],
        ['Top speed', '83% between racks on this rail, for 144 GPUs', 'calculated', superPodNetwork],
        ['Recovery', 'The switches pick another path without waiting for the network manager.', 'documented', selfHealing],
        ['Training', 'Steps can take a little longer while the network is busy.', 'inferred'],
      ],
      note: 'All GPUs wait for the slowest rail, so one weak rail can slow the whole job.',
    }),
  },
  {
    id: 'ethernet',
    name: 'Storage switch',
    group: 'Network',
    choice: null,
    report: () => ({
      headline: 'Storage gets slower for four racks',
      summary: 'Two Ethernet switches serve every four racks. One of them is left with half of the links.',
      evidence: 'calculated',
      facts: [
        ['Speed left', 'Half, for 288 GPUs', 'calculated', superPodNetwork],
        ['Training', 'Steps keep their pace. Checkpoints take longer to save.', 'inferred'],
        ['Drives in the trays', 'They keep copies of the data, which softens the effect.', 'documented', superPodStorage],
        ['InfiniBand', 'No change. It is a separate network.', 'documented', superPodNetwork],
      ],
      note: 'If saving slows down too much, a job has to wait for storage. That is why this network has its own switches.',
    }),
  },
  {
    id: 'leak',
    name: 'Rack leak',
    group: 'Cooling',
    choice: null,
    report: () => ({
      headline: 'Up to 72 of 3,456 GPUs stop',
      summary: 'A sensor finds the liquid. The response can be to stop one tray or to cut the power of the whole rack at its tap-off boxes, as shown here.',
      evidence: 'inferred',
      facts: [
        ['Sensors', 'NVIDIA’s software watches leak sensors in the trays and the rack.', 'documented', leakDetection],
        ['Power', 'Tap-off boxes can come with a trip that opens on a leak signal.', 'documented', schneider],
        ['Other racks', '47 GPU racks keep their power and coolant.', 'inferred'],
        ['Training job', 'A job that used this rack stops and starts again from its last checkpoint.', 'inferred'],
      ],
      note: 'The trip is an option in the design. When it is used is a choice of the operator.',
    }),
  },
]

export function faultOf(id: FaultKind) {
  const fault = FAULTS.find((candidate) => candidate.id === id)
  if (!fault) throw new Error(`There is no fault called ${id}`)
  return fault
}
