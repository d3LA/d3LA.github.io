// The two ways data moves through the hall, step by step from the chip outward.
import type { Evidence } from '../rack3d/facts'
import { SOURCES, type Source } from './sources'
import type { Journey } from './state'

/** The speeds on the ladder: gigabytes per second for one GPU, one way. */
export type Level = 'memory' | 'nvlink' | 'infiniband' | 'storage'
export const SPEEDS: { level: Level; name: string; gigabytes: number; text: string }[] = [
  { level: 'memory', name: 'GPU memory', gigabytes: 8000, text: '8,000 GB/s' },
  { level: 'nvlink', name: 'NVLink, inside the rack', gigabytes: 900, text: '900 GB/s' },
  { level: 'infiniband', name: 'InfiniBand, between racks', gigabytes: 50, text: '50 GB/s' },
  { level: 'storage', name: 'Ethernet, to storage', gigabytes: 12.5, text: '12.5 GB/s' },
]

export type SceneName =
  | 'memory' | 'nvlink' | 'tray out' | 'leaves' | 'row' | 'pod' | 'share' | 'storage'
  | 'enter' | 'to tray' | 'tray in' | 'second rack' | 'leave'
export type Step = {
  scene: SceneName
  title: string
  text: string
  note: string
  evidence: Evidence
  source?: Source
  level: Level | null
  /** The number on the drawing, which goes up while the light spreads. */
  count?: { from: number; to: number; what: string }
}

export const JOURNEYS: Record<Journey, { name: string; intro: string; steps: Step[] }> = {
  training: {
    name: 'One training step',
    intro: 'A model learns across many racks. After every step, all GPUs agree on the same update.',
    steps: [
      {
        scene: 'memory',
        title: 'One GPU does its share',
        text: 'Each GPU holds a part of the work in its own memory. The memory feeds the two dies at up to 8 TB/s, the fastest of the four speeds below. At the end of the step the GPU has a list of changes for the model, called gradients.',
        note: 'NVIDIA lists 8 TB/s for each Blackwell GPU in this system.',
        evidence: 'documented',
        source: SOURCES.productPage,
        level: 'memory',
        count: { from: 1, to: 1, what: 'GPUs at work' },
      },
      {
        scene: 'nvlink',
        title: '72 GPUs add up over NVLink',
        text: 'The GPUs in one rack add their results together first. Every GPU sends 900 GB/s over 18 links to the nine switch trays, so the rack acts like one large computer.',
        note: 'NCCL finds the NVLink domain by itself. Adding up inside the rack before the network is how it usually works.',
        evidence: 'inferred',
        source: SOURCES.nccl,
        level: 'nvlink',
        count: { from: 1, to: 72, what: 'GPUs in the sum' },
      },
      {
        scene: 'tray out',
        title: 'The sum leaves through ConnectX-7',
        text: 'Each compute tray has four ConnectX-7 cards, one for every GPU. Each card sends 400 Gb/s, which is 50 GB/s. That is 18 times less than NVLink, so software sends as little as it can between racks.',
        note: '900 ÷ 50 = 18. The drawing pulls the tray out so you can see inside. A working tray stays in the rack. The way past the Grace CPU is our reading of the board.',
        evidence: 'calculated',
        level: 'infiniband',
        count: { from: 72, to: 72, what: 'GPUs in the sum' },
      },
      {
        scene: 'leaves',
        title: 'Four fibers climb to four leaf switches',
        text: 'The four cards of a tray go to four separate networks, called rails. GPU 0 of every tray uses rail 1, GPU 1 uses rail 2 and so on. Each rack has one leaf switch per rail.',
        note: 'NVIDIA’s drawing shows 32 leaf switches for a row of eight racks: 8 racks × 4 rails.',
        evidence: 'documented',
        source: SOURCES.superPodNetwork,
        level: 'infiniband',
        count: { from: 72, to: 72, what: 'GPUs in the sum' },
      },
      {
        scene: 'row',
        title: 'Spine switches join the racks of a row',
        text: 'A leaf switch sends its traffic up to six spine switches of the same rail. They pass it to the leaf switch of another rack. One row holds eight racks with 576 GPUs, which NVIDIA calls a scalable unit.',
        note: 'Each leaf has 18 ports down to the trays and 18 up to the spines, so no speed is lost on the way.',
        evidence: 'calculated',
        source: SOURCES.superPodNetwork,
        level: 'infiniband',
        count: { from: 72, to: 576, what: 'GPUs in the sum' },
      },
      {
        scene: 'pod',
        title: 'Core switches join the two rows',
        text: 'Two rows share 18 core switches, which makes one cluster of 1,152 GPUs. This hall holds three of these clusters side by side.',
        note: 'Schneider Electric describes three clusters of 1,152 GPUs. No link between them is mentioned.',
        evidence: 'documented',
        source: SOURCES.schneider,
        level: 'infiniband',
        count: { from: 576, to: 1152, what: 'GPUs in the sum' },
      },
      {
        scene: 'share',
        title: 'Every GPU gets the same answer',
        text: 'The total comes back down through the leaf switches, and NVLink spreads it to all 72 GPUs in each rack. Every GPU now updates its copy of the model and the next step begins.',
        note: 'All GPUs wait for the slowest one. A single slow link can hold back all 1,152.',
        evidence: 'inferred',
        level: 'infiniband',
        count: { from: 0, to: 1152, what: 'GPUs with the answer' },
      },
      {
        scene: 'storage',
        title: 'A checkpoint goes to storage',
        text: 'From time to time the job saves the whole model, so a failure only costs the work done since then. BlueField-3 cards send it over a separate Ethernet network to the storage racks at the end of the row.',
        note: 'NVIDIA advises at least 20 GB/s of writes for each row at the standard level and 62 GB/s at the enhanced level.',
        evidence: 'documented',
        source: SOURCES.superPodStorage,
        level: 'storage',
        count: { from: 1152, to: 1152, what: 'GPUs in this checkpoint' },
      },
    ],
  },
  request: {
    name: 'One request',
    intro: 'Somebody asks a model a question. The answer comes from GPUs in this hall, one token at a time.',
    steps: [
      {
        scene: 'enter',
        title: 'A question enters the hall',
        text: 'The request arrives from outside on fiber and reaches the Ethernet switches of a row. This network is separate from the InfiniBand network that joins the GPUs.',
        note: 'NVIDIA asks for at least two 100 Gb/s links to the customer’s network. Their route through this room is our choice.',
        evidence: 'documented',
        source: SOURCES.superPodNetwork,
        level: null,
      },
      {
        scene: 'to tray',
        title: 'Ethernet carries it to a tray',
        text: 'Software picks a rack that is free or that already remembers this conversation. The request travels along the fiber tray and down to one compute tray.',
        note: 'NVIDIA Dynamo is open-source software that sends requests to the GPUs that already hold the matching memory.',
        evidence: 'documented',
        source: SOURCES.dynamo,
        level: null,
      },
      {
        scene: 'tray in',
        title: 'BlueField-3 hands it to the Grace CPU',
        text: 'The network card in the tray passes the text to the Grace CPU. The CPU turns words into numbers, called tokens, and gives them to its GPUs.',
        note: 'NVIDIA assigns BlueField-3 to storage and management traffic. Using it for requests is our reading.',
        evidence: 'inferred',
        level: null,
      },
      {
        scene: 'nvlink',
        title: '72 GPUs write the answer',
        text: 'A large model is spread over many GPUs in the rack. For every token they trade partial results over NVLink and then write the next one.',
        note: 'The rack page follows one token through this rack in seven steps.',
        evidence: 'documented',
        source: SOURCES.productPage,
        level: 'nvlink',
      },
      {
        scene: 'second rack',
        title: 'Two groups of GPUs can share the work',
        text: 'Reading a long question and writing the answer are different jobs. Large services can give them to different GPUs. The first group then sends its notes, called the KV cache, to the second.',
        note: 'NVIDIA documents the split. Placing the second group in another rack is our example.',
        evidence: 'documented',
        source: SOURCES.dynamo,
        level: 'infiniband',
      },
      {
        scene: 'leave',
        title: 'Tokens stream back out',
        text: 'Every new token goes back the way the question came: tray, fiber tray, Ethernet switch and out of the building to the person who asked.',
        note: 'One token is only a few bytes, so this path is almost empty.',
        evidence: 'inferred',
        level: null,
      },
    ],
  },
}
