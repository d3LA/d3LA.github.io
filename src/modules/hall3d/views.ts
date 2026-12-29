// The text for every view and every machine in Explore.
import { GPUS_PER_RACK, podOf, podOfCdu, rowAndRack, placeOf, type Machine, type SupportKind } from './layout'
import { hallAt, whole } from './numbers'
import { SOURCES } from './sources'
import type { View } from './state'
import type { Fact } from './utilities'

export type Page = { title: string; text: string; facts: Fact[] }
const { schneider, superPod, superPodNetwork, superPodStorage, superPodSoftware, userGuide, productPage } = SOURCES
const full = hallAt(1)

export const VIEWS: Record<View, Page & { button: string }> = {
  hall: {
    button: 'Hall',
    title: 'One hall with 3,456 GPUs',
    text: 'Three pods stand side by side. Each pod has two rows of racks with a sealed hot aisle between them. Power and fibers run above the racks, coolant runs in pipes above the hot aisles and fan walls at both ends move the air.',
    facts: [
      ['GPUs', '48 racks × 72 = 3,456', 'calculated', schneider],
      ['Clusters', 'Three of 1,152 GPUs, one in each pod', 'documented', schneider],
      ['Computer power', '7,392 kW: 48 racks of 132 kW and 48 of 22 kW', 'documented', schneider],
      ['Room for racks', '510 square meters', 'documented', schneider],
      ['Extra energy', '10% for cooling and losses in Paris, 15% in Singapore', 'documented', schneider],
      ['Distances', 'Read from the floor plan and scaled to the area', 'inferred', schneider],
    ],
  },
  plan: {
    button: 'Floor plan',
    title: 'The floor plan from above',
    text: 'Cables, pipes and busways are hidden here. The racks of a pod turn their backs to each other. Fronts face the cold aisles and rears face the hot aisle.',
    facts: [
      ['One row', '18 places: 4 networking racks, 1 empty, 8 GPU racks, 1 empty, 4 networking racks', 'documented', schneider],
      ['Hot aisle', '2 m wide and sealed', 'documented', schneider],
      ['Rack jobs', 'NVIDIA names storage, network and management racks beside the GPU racks. Which cabinet holds what is our reading.', 'inferred', superPod],
      ['Coolant units', 'In their own corridor outside the hall', 'documented', schneider],
    ],
  },
  cold: {
    button: 'Cold aisle',
    title: 'Standing in the cold aisle',
    text: 'You see the fronts of rows 4 and 5. All network cables plug in on this side. Busways and the fiber tray run over the racks. Drag to look around.',
    facts: [
      ['Air here', '28 °C from the fan walls', 'documented', schneider],
      ['Ports', 'ConnectX-7 and BlueField-3 ports face the cold aisle', 'documented', userGuide],
      ['Busways', 'Four per row, 800 A at 400 V', 'documented', schneider],
      ['Height of the room', '4.5 m in this model', 'inferred'],
    ],
  },
  hot: {
    button: 'Hot aisle',
    title: 'Standing in the hot aisle',
    text: 'You see the rears of rows 5 and 6. Two pipes run down the aisle and every GPU rack takes coolant through one hose and gives it back through the other. The warm air rises into the ceiling.',
    facts: [
      ['Coolant', '40 °C to the racks, 50 °C back', 'documented', schneider],
      ['Hoses', 'One pair for each GPU rack', 'inferred', schneider],
      ['Panels', 'Taken away here so you can see. They close the aisle at both ends.', 'documented', schneider],
      ['Return air', 'Through the ceiling space back to the fan walls', 'documented', schneider],
    ],
  },
  cooling: {
    button: 'Coolant units',
    title: 'The coolant units',
    text: 'Nine units stand in a corridor beside the hall, three for each pod. Each one has pumps and a heat exchanger. Heat from the racks moves into a second loop of water that runs to the chillers outside.',
    facts: [
      ['Reserve', 'Each pod needs two of its three units', 'documented', schneider],
      ['Loop to the chillers', '37 °C in, 47 °C out', 'documented', schneider],
      ['Heat per unit', `${whole(full.coolantUnit)} kW at full load with all nine running`, 'calculated', schneider],
      ['Backup power', 'Units and pumps run on batteries for 5 minutes', 'documented', schneider],
    ],
  },
}

const SUPPORT: Record<SupportKind, Page> = {
  storage: {
    title: 'Storage rack',
    text: 'Servers full of flash drives. They hold the training data and the checkpoints, and send them over Ethernet.',
    facts: [
      ['Reading', '40 GB/s for each row at the standard level, 125 GB/s at the enhanced level', 'documented', superPodStorage],
      ['Writing', '20 GB/s at the standard level, 62 GB/s at the enhanced level', 'documented', superPodStorage],
      ['Power', '22 kW', 'documented', schneider],
    ],
  },
  ethernet: {
    title: 'Ethernet switches and storage',
    text: 'The switches in this rack join the GPU racks to storage and carry other traffic of the row. More storage servers fill the lower half.',
    facts: [
      ['Switch', 'Spectrum SN5600, 64 ports of 800 Gb/s', 'documented', superPodNetwork],
      ['In one row', '4 for the racks, 2 above them and 2 for storage and control', 'documented', superPodNetwork],
      ['Place', 'Our choice', 'inferred'],
    ],
  },
  spine: {
    title: 'InfiniBand spine switches',
    text: 'These switches join the leaf switches of the row. Every rail has six of them, so traffic between racks has six paths to choose from.',
    facts: [
      ['Switch', 'Quantum QM9700, 64 ports of 400 Gb/s', 'documented', superPodNetwork],
      ['In one row', '24 spine switches: 4 rails × 6', 'documented', superPodNetwork],
      ['Place', 'Rails 1 and 2 on this side, 3 and 4 on the other. Our choice.', 'inferred'],
    ],
  },
  leaf: {
    title: 'InfiniBand leaf switches',
    text: 'The first stop for data that leaves a GPU rack. Each GPU rack has four leaf switches, one for every rail.',
    facts: [
      ['Switch', 'Quantum QM9700, 64 ports of 400 Gb/s', 'documented', superPodNetwork],
      ['In one row', '32 leaf switches: 8 racks × 4 rails', 'documented', superPodNetwork],
      ['Ports in use', '18 down to the trays and 18 up to the spines', 'calculated', superPodNetwork],
      ['Place', 'Four racks’ worth of leaf switches on each side. Our choice.', 'inferred'],
    ],
  },
  core: {
    title: 'Spine and core switches',
    text: 'The upper switches are spines for rails 3 and 4. The lower ones are core switches, which join the two rows of the pod.',
    facts: [
      ['Core switches', '18 for the pod, 9 in each row', 'documented', superPodNetwork],
      ['Ports in use', '48 spines × 24 links ÷ 18 = 64, all of them', 'calculated', superPodNetwork],
      ['Place', 'Our choice', 'inferred'],
    ],
  },
  control: {
    title: 'Ethernet and management switches',
    text: 'The large switches carry requests and other traffic from outside. The small ones collect readings from every machine in the row.',
    facts: [
      ['Management', '1 Gb/s to every controller in the row', 'documented', superPodNetwork],
      ['To the outside', 'At least two 100 Gb/s links', 'documented', superPodNetwork],
      ['Place', 'Our choice', 'inferred'],
    ],
  },
  management: {
    title: 'Management servers',
    text: 'These servers run the software that installs the machines, hands out jobs and watches their health.',
    facts: [
      ['Software', 'Base Command Manager, Slurm, Kubernetes and Mission Control', 'documented', superPodSoftware],
      ['Network manager', 'Two UFM servers look after the InfiniBand network', 'documented', superPodNetwork],
      ['Power', '22 kW', 'documented', schneider],
    ],
  },
}

/** The page for one machine. */
export function machinePage(machine: Machine): Page {
  const { kind, n } = machine
  switch (kind) {
    case 'gpu': {
      const { row, rack } = rowAndRack(n)
      return {
        title: `GPU rack ${rack} in row ${row}`,
        text: 'An NVIDIA GB200 NVL72: 18 compute trays with four GPUs each and nine NVLink switch trays, all in one cabinet. The 3D rack page opens it up.',
        facts: [
          ['GPUs', `${GPUS_PER_RACK} Blackwell GPUs that share one NVLink network`, 'documented', productPage],
          ['Power', '132 kW over eight feeds', 'documented', schneider],
          ['Coolant', `${whole(full.liquidPerRack)} kW of heat goes into the liquid`, 'calculated', schneider],
          ['Network', '72 InfiniBand links of 400 Gb/s to four leaf switches', 'calculated', superPodNetwork],
          ['Cluster', `One of 16 GPU racks in pod ${podOf(row)}`, 'documented', schneider],
        ],
      }
    }
    case 'support': {
      const { support = 'storage', row } = placeOf('support', n)
      const page = SUPPORT[support]
      return { ...page, title: `${page.title}, row ${row}` }
    }
    case 'empty':
      return {
        title: 'An empty rack',
        text: 'The floor plan leaves one empty rack on each side of the GPU racks. It is spare room for one more rack if the row needs it.',
        facts: [
          ['In the hall', '12, two in each row', 'documented', schneider],
          ['Purpose', 'Extra rack space', 'documented', schneider],
          ['NVIDIA’s drawing', 'Shows nearly empty racks in the same places', 'documented', superPod],
        ],
      }
    case 'cdu':
      return {
        title: `Coolant unit ${((n - 1) % 3) + 1} of pod ${podOfCdu(n)}`,
        text: 'Pumps push the coolant to the racks and back. Inside, a heat exchanger passes the heat to the water that runs to the chillers.',
        facts: [
          ['To the racks', '40 °C out, 50 °C back', 'documented', schneider],
          ['To the chillers', '37 °C in, 47 °C out', 'documented', schneider],
          ['Heat', `${whole(full.coolantUnit)} kW at full load, ${whole(full.coolantUnitAlone)} kW if one of the three stops`, 'calculated', schneider],
        ],
      }
    case 'fan':
      return {
        title: `Fan wall ${n}`,
        text: 'Fans pull warm air down from the ceiling, over coils with chilled water and push it back into the hall.',
        facts: [
          ['Air', '28 °C into the hall', 'documented', schneider],
          ['Chilled water', '23 °C in, 33 °C out', 'documented', schneider],
          ['Heat', `${whole(full.fanWall)} kW at full load, ${whole(full.fanWallLess)} kW if one of the six stops`, 'calculated', schneider],
          ['Number of fans', '15 in this model. The design does not say.', 'inferred'],
        ],
      }
  }
}
