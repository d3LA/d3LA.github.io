// What keeps the hall running: power, liquid, air and the network that watches it all.
import type { Evidence } from '../rack3d/facts'
import { hallAt, toNearest, whole } from './numbers'
import { SOURCES, type Source } from './sources'
import type { Utility } from './state'

export type Fact = [name: string, value: string, evidence: Evidence, source?: Source]
type Utilities = Record<
  Utility,
  {
    name: string
    title: string
    text: string
    /** The path in order. */
    path: Fact[]
    now: (load: number) => Fact[]
    note: string
    evidence: Evidence
    source?: Source
  }
>

const { schneider, superPodNetwork, superPodSoftware, productPage, vertiv } = SOURCES

export const UTILITIES: Utilities = {
  power: {
    name: 'Power',
    title: 'Four feeds, any three are enough',
    text: 'Power reaches every row over four separate busways. Each one belongs to its own chain of transformer, generator and batteries. The light shows all four feeding the racks of row 6.',
    path: [
      ['Transformer', '3 MVA for each of the four chains, with a 3 MW generator behind it', 'documented', schneider],
      ['Batteries', 'Three 1,000 kW UPS units per chain, 5 minutes at full load', 'documented', schneider],
      ['Busways', 'Four above each row, 800 A at 400 V', 'documented', schneider],
      ['Tap-off boxes', 'Two 63 A feeds from every busway to each GPU rack, eight in all', 'documented', schneider],
      ['Power shelves', 'Eight of 33 kW in the rack turn it into 50 V DC', 'documented', schneider],
    ],
    now: (load) => {
      const now = hallAt(load)
      return [
        ['Computers', `${whole(now.it)} kW`, 'calculated', schneider],
        ['One GPU rack', `${whole(now.gpuRack)} kW`, 'calculated', schneider],
        ['Each chain', `${whole(now.powertrain)} kW of 3,000 kW`, 'calculated', schneider],
        ['Each busway', `about ${toNearest(now.busway, 5)} A of 800 A`, 'calculated', schneider],
      ]
    },
    note: 'Not every operator uses batteries for GPUs. Microsoft says its Fairwater sites have no UPS for the GPU racks.',
    evidence: 'documented',
    source: SOURCES.fairwater,
  },
  liquid: {
    name: 'Liquid',
    title: 'Liquid carries most of the heat',
    text: 'Coolant enters a GPU rack at 40 °C, runs over the chips and leaves at 50 °C. The coolant units pass the heat to a second loop that goes to the chillers. A heat exchanger keeps the two liquids apart.',
    path: [
      ['Rack loop', '40 °C in, 50 °C out', 'documented', schneider],
      ['Coolant units', 'Three for each pod, two are enough', 'documented', schneider],
      ['Loop to the chillers', '37 °C in, 47 °C out', 'documented', schneider],
      ['Share of heat', '87% of a GPU rack’s heat goes into the liquid', 'documented', schneider],
      ['Reserve', 'Water tanks for 5 minutes if the chillers stop', 'documented', schneider],
    ],
    now: (load) => {
      const now = hallAt(load)
      return [
        ['Heat in liquid', `${whole(now.liquid)} kW`, 'calculated', schneider],
        ['One GPU rack', `${whole(now.liquidPerRack)} kW`, 'calculated', schneider],
        ['Flow per rack', `about ${toNearest(now.flowPerRack, 5)} L/min`, 'calculated'],
        ['Each coolant unit', `${whole(now.coolantUnit)} kW`, 'calculated', schneider],
      ]
    },
    note: 'The flow is worked out for plain water and a 10 °C rise. Real coolant often has additives and needs a little more. Vertiv’s design for the same racks sends 72% of the heat of the whole pod into liquid.',
    evidence: 'documented',
    source: vertiv,
  },
  air: {
    name: 'Air',
    title: 'Air takes care of the rest',
    text: 'Fan walls push 28 °C air into the cold aisles. It passes through the racks into the sealed hot aisles, rises into the ceiling and returns to the fan walls. Panels keep the hot air away from the cold air.',
    path: [
      ['Fan walls', 'Six, any five are enough', 'documented', schneider],
      ['Supply air', '28 °C', 'documented', schneider],
      ['Chilled water', '23 °C in, 33 °C out', 'documented', schneider],
      ['Share of heat', '13% of a GPU rack and all of a networking rack', 'documented', schneider],
    ],
    now: (load) => {
      const now = hallAt(load)
      return [
        ['Heat in air', `${whole(now.air)} kW`, 'calculated', schneider],
        ['Each fan wall', `${whole(now.fanWall)} kW`, 'calculated', schneider],
        ['Share of all heat', `${whole((now.air / now.it) * 100)}%`, 'calculated', schneider],
      ]
    },
    note: 'NVIDIA lists the same split of work in the rack: liquid for the big chips and air for drives, power shelves and small parts.',
    evidence: 'documented',
    source: SOURCES.userGuide,
  },
  network: {
    name: 'Monitoring',
    title: 'A small network watches everything',
    text: 'Every server, switch and power shelf has a small controller of its own. A separate 1 Gb/s network collects their readings, so operators can see and restart a machine even when it is down.',
    path: [
      ['Speed', '1 Gb/s to every controller', 'documented', superPodNetwork],
      ['Building', 'A link to the building management system, for power and cooling', 'documented', superPodNetwork],
      ['Software', 'Mission Control finds failures and restarts jobs', 'documented', superPodSoftware],
      ['Place in the hall', 'One rack in each row holds the switches', 'inferred'],
    ],
    now: () => [
      ['InfiniBand', 'GPU to GPU between racks, 400 Gb/s', 'documented', superPodNetwork],
      ['Ethernet', 'Storage and requests, 200 Gb/s ports', 'documented', superPodNetwork],
      ['Management', 'Readings and control, 1 Gb/s', 'documented', superPodNetwork],
      ['NVLink', 'GPU to GPU inside a rack, 900 GB/s each way', 'documented', productPage],
    ],
    note: 'Four networks run side by side in this hall. Keeping them apart means a busy or broken one leaves the others alone.',
    evidence: 'inferred',
  },
}
