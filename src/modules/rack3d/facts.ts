// Every fact on the page with the public source behind it.
import { CATALINA_PARTS, CATALINA_STEPS, CATALINA_VIEWS } from './catalina/facts'
import type { FaultKind } from './faults'
import { LAYOUTS, capital, nameOf, rackAndNumber, type System } from './layout'
import type { State, View } from './state'

export type Evidence = 'documented' | 'calculated' | 'inferred'
export const EVIDENCE: Record<Evidence, string> = {
  documented: 'Documented',
  calculated: 'Calculated',
  inferred: 'Inferred',
}

export const SOURCES = {
  userGuide: {
    title: 'NVIDIA DGX GB Rack Scale Systems User Guide, Hardware',
    url: 'https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html',
  },
  superPod: {
    title: 'NVIDIA DGX SuperPOD GB200 Reference Architecture, Key Components',
    url: 'https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-gb200/latest/dgx-superpod-components.html',
  },
  partitionGuide: {
    title: 'NVIDIA GB200 NVL Partition User’s Guide v1.2, chapters 6 and 7',
    url: 'https://docs.nvidia.com/multi-node-nvlink-systems/partition-guide-v1-2.pdf',
  },
  releaseNotes: {
    title: 'NVIDIA DGX GB200 NVL72 2.0.0 Release Notes, October 2026',
    url: 'https://docs.nvidia.com/dgx/dgxgb200nvl72-2-release-notes/dgxgb200nvl72-2-release-notes.pdf',
  },
  leakDetection: {
    title: 'NVIDIA Mission Control 2.5.0, Leak Detection',
    url: 'https://docs.nvidia.com/mission-control/docs/systems-administration-guide/leak-detection',
  },
  productPage: {
    title: 'NVIDIA GB200 NVL72 product page',
    url: 'https://www.nvidia.com/en-us/data-center/gb200-nvl72/',
  },
  tuningGuide: {
    title: 'NVIDIA GB200 NVL Multi-Node Tuning Guide, Overview',
    url: 'https://docs.nvidia.com/multi-node-nvlink-systems/multi-node-tuning-guide/overview.html',
  },
  openCompute: {
    title: 'NVIDIA, GB200 NVL72 designs given to the Open Compute Project',
    url: 'https://developer.nvidia.com/blog/nvidia-contributes-nvidia-gb200-nvl72-designs-to-open-compute-project',
  },
  nvl72Blog: {
    title: 'NVIDIA, GB200 NVL72 for trillion-parameter models',
    url: 'https://developer.nvidia.com/blog/nvidia-gb200-nvl72-delivers-trillion-parameter-llm-training-and-real-time-inference/',
  },
  blackwellUltra: {
    title: 'NVIDIA, Inside Blackwell Ultra',
    url: 'https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/',
  },
  semiAnalysis: {
    title: 'SemiAnalysis, GB200 Hardware Architecture (free part)',
    url: 'https://newsletter.semianalysis.com/p/gb200-hardware-architecture-and-component',
  },
  catalinaSlides: {
    title: 'Meta, Catalina slides at Hot Chips 2025',
    url: 'https://hc2025.hotchips.org/assets/program/tutorials/HC2025.T1DCRacks.S6.Arnold_Bowman.pdf',
  },
  catalinaTray: {
    title: 'Meta, Catalina Compute Tray specification at the Open Compute Project',
    url: 'https://www.opencompute.org/documents/catalina-compute-tray-ocp-specification-v1d33-pdf-1/',
  },
  metaBlog: {
    title: 'Meta, How its infrastructure changed with AI',
    url: 'https://engineering.fb.com/2025/09/29/data-infrastructure/metas-infrastructure-evolution-and-the-advent-of-ai/',
  },
  twoRackGuide: {
    title: 'NVIDIA GB200 NVL Multi-Node Tuning Guide, 36x2 and 72x1 systems',
    url: 'https://docs.nvidia.com/multi-node-nvlink-systems/multi-node-tuning-guide/system.html',
  },
}
export type SourceId = keyof typeof SOURCES
/** What it is, the fact, how we know it and where it comes from. */
export type Fact = [name: string, value: string, evidence: Evidence, source: SourceId]

export type ViewText = { title: string; text: string; facts: Fact[] }

const NVL72_VIEWS: Partial<Record<View, ViewText>> = {
  rack: {
    title: 'One rack, 72 GPUs',
    text: 'Eighteen compute trays hold the GPUs. Nine NVLink switch trays sit in the middle and connect them, so all 72 GPUs can work on one job. Open any tray to go inside it.',
    facts: [
      ['Compute trays', '18, with 10 above the switches and 8 below', 'documented', 'userGuide'],
      ['NVLink switch trays', '9', 'documented', 'userGuide'],
      ['Power', '8 shelves of 33 kW for a rack that draws about 120 kW', 'documented', 'userGuide'],
      ['GPU memory', '13.4 TB of HBM3E in total', 'documented', 'productPage'],
      [
        'Cooling',
        'Liquid for GPUs, CPUs, ConnectX-7 and switch chips. Air for the rest.',
        'documented',
        'userGuide',
      ],
    ],
  },
  rear: {
    title: 'The rear carries NVLink, coolant and power',
    text: 'The rear bezel is off here. Four cable cartridges connect every GPU to every switch tray. A manifold on each side carries coolant and the bus bar in the center carries power.',
    facts: [
      ['Cable cartridges', '4, holding over 5,000 copper cables', 'documented', 'openCompute'],
      ['Exact cable count', '72 GPUs × 72 pairs = 5,184', 'documented', 'semiAnalysis'],
      ['Bus bar', 'Rated for 1,400 A at a nominal 50 to 51 V DC', 'documented', 'openCompute'],
      ['Coolant', 'One manifold in, one manifold out', 'documented', 'userGuide'],
      [
        'One GPU column per cartridge',
        'Each tray has four rear connectors in line with its four GPUs',
        'inferred',
        'superPod',
      ],
    ],
  },
  xray: {
    title: '72 GPUs around 18 switch chips',
    text: 'The metal is hidden so only the chips show. Green blocks are GPUs, blue blocks are Grace CPUs and teal blocks are NVLink switch chips.',
    facts: [
      ['GPU links', '72 GPUs × 18 links = 1,296', 'calculated', 'nvl72Blog'],
      ['Switch ports', '18 chips × 72 ports = 1,296', 'calculated', 'nvl72Blog'],
      [
        'Result',
        'Every link has a port, so any GPU reaches any other through one switch chip',
        'calculated',
        'semiAnalysis',
      ],
      ['Total NVLink bandwidth', '130 TB/s', 'documented', 'productPage'],
    ],
  },
  tray: {
    title: 'Compute tray',
    text: 'A compute tray is one server, also called a compute node. It holds two superchips, each with one Grace CPU and two Blackwell GPUs. Coolant and NVLink connect at the rear. Network ports face the front.',
    facts: [
      ['Chips', '2 Grace CPUs and 4 Blackwell GPUs', 'documented', 'userGuide'],
      ['Cluster network', '4 ConnectX-7 cards at 400 Gb/s', 'documented', 'userGuide'],
      ['Storage and management', '2 BlueField-3 cards', 'documented', 'userGuide'],
      [
        'Local storage',
        '4 × 3.84 TB data drives and one 1.92 TB boot drive',
        'documented',
        'userGuide',
      ],
      ['Power', 'About 6.3 kW at most, by SemiAnalysis’s estimate', 'documented', 'semiAnalysis'],
    ],
  },
  chip: {
    title: 'Grace Blackwell superchip',
    text: 'The cold plates are off. One Grace CPU sits in front of two Blackwell GPUs. The chip-to-chip link, NVLink-C2C, lets the three share memory.',
    facts: [
      ['CPU to GPU link', 'NVLink-C2C at 900 GB/s', 'documented', 'tuningGuide'],
      ['Grace CPU', '72 Arm Neoverse V2 cores', 'documented', 'productPage'],
      ['CPU memory', 'Up to 480 GB of LPDDR5X', 'documented', 'productPage'],
      ['GPU memory', '372 GB of HBM3E across the two GPUs', 'documented', 'productPage'],
    ],
  },
  package: {
    title: 'Blackwell GPU package',
    text: 'One GPU is two dies joined so closely that software sees a single chip. The memory stacks sit right beside the dies, which keeps the path to the model’s weights short.',
    facts: [
      ['Dies', '2, joined at 10 TB/s', 'documented', 'tuningGuide'],
      ['Transistors', '208 billion on TSMC 4NP', 'documented', 'tuningGuide'],
      [
        'Memory',
        '186 GB at 8 TB/s per GPU, half of the superchip’s 372 GB and 16 TB/s',
        'calculated',
        'productPage',
      ],
      ['NVLink', '18 links, 1.8 TB/s in total', 'documented', 'nvl72Blog'],
      [
        'Drawing',
        'Eight memory stacks and the block pattern follow NVIDIA’s Blackwell Ultra diagram',
        'inferred',
        'blackwellUltra',
      ],
    ],
  },
  switch: {
    title: 'NVLink switch tray',
    text: 'Each switch tray holds two NVLink switch chips. All 72 GPUs connect to both of them. The four rear connectors plug into the four cable cartridges.',
    facts: [
      ['Switch chips', '2 per tray with 72 ports each', 'documented', 'nvl72Blog'],
      ['Ports', '144 per tray at 100 GB/s each', 'documented', 'nvl72Blog'],
      ['From each GPU', '2 links, one to each chip', 'calculated', 'userGuide'],
      ['Rear connectors', '4 with 144 cable pairs each', 'documented', 'semiAnalysis'],
      ['Check', '18 trays × 8 pairs = 144, one full connector', 'calculated', 'semiAnalysis'],
    ],
  },
}

export function viewText(system: System, view: View): ViewText {
  const own = system === 'nvl72' ? undefined : CATALINA_VIEWS[view]
  const found = own ?? NVL72_VIEWS[view]
  if (!found) throw new Error(`There is no text for ${view}`)
  return found
}

export function titleOf({ system, view, tray, gpu, switchTray }: State) {
  const layout = LAYOUTS[system]
  if (view === 'tray') return capital(nameOf(layout, 'compute', tray))
  if (view === 'switch') return `NVLink ${nameOf(layout, 'switch', switchTray)}`
  if (view === 'package') {
    const { rack, number } = rackAndNumber(layout, 'compute', tray)
    const place = layout.rackX.length > 1 ? `rack ${rack}, tray ${number}` : `tray ${number}`
    return `Blackwell GPU ${gpu}, ${place}`
  }
  return viewText(system, view).title
}

/** One line about each part. The first pattern that matches the part's name wins. */
const PART_TEXT: [RegExp, string][] = [
  [
    /^GPU \d|^Cold plate, GPU|^Compute dies|^HBM3E/,
    'A Blackwell GPU. The cold plate on top carries its heat into the coolant.',
  ],
  [/^Grace|^Cold plate, CPU/, 'The Grace CPU runs the operating system and feeds the two GPUs beside it.'],
  [/^LPDDR/, 'Main memory for the Grace CPU.'],
  [/^Superchip board/, 'The board that carries one CPU and two GPUs.'],
  [
    /^NVLink connector/,
    'The connector where one GPU’s NVLink cables leave the tray and enter a cartridge.',
  ],
  [/^ConnectX/, 'A 400 Gb/s network card for traffic to other racks.'],
  [/^BlueField/, 'Network card for storage and management traffic.'],
  [/^Manifold inside/, 'Splits the coolant between the two halves of the tray.'],
  [/^Fan/, 'Pushes air over the parts that have no cold plate.'],
  [/^Power distribution/, 'Steps the rack’s DC supply down for the boards in this tray.'],
  [/^BMC/, 'The management controller. It reports health even when the server is off.'],
  [/^E1\.S/, 'Local data drives. NVIDIA lists four; the front panel has eight bays.'],
  [/^M\.2/, 'The drive the operating system boots from.'],
  [/^HMC/, 'Small management parts at the tray’s edge.'],
  [/^Power cables/, 'Bring power from the rear connector to the power distribution board.'],
  [/^Network cables/, 'Connect the network cards to the ports at the front.'],
  [/^Cold water/, 'Cool water enters here. The blue ring is this drawing’s color code.'],
  [/^Hot water/, 'Warm water leaves here. The red ring is this drawing’s color code.'],
  [/^Coolant/, 'Carry coolant across the cold plates.'],
  [
    /^Cold plate, switch|^NVLink switch chip/,
    'An NVLink switch chip with 72 ports, one for every GPU in the rack.',
  ],
  [/^Switch board/, 'The board that carries both switch chips.'],
  [/^Management board/, 'Runs the switch operating system and the management ports.'],
  [/^SSD/, 'Storage for the switch operating system.'],
  [/^Battery/, 'Keeps the clock running.'],
  [/^Ribbon/, 'Join the switch board to the management board.'],
  [/^Front bezel/, 'The champagne-colored frame around the trays.'],
  [/^Front/, 'The front panel with the network ports and handles.'],
  [/^Lid/, 'The top cover of the tray.'],
  [/^Chassis/, 'The tray’s metal case.'],
  [/^Rear bezel/, 'The slatted rear cover.'],
  [/^Rear/, 'The rear wall with the NVLink connectors.'],
  [/^Power connector/, 'Slides onto the bus bar when the tray is pushed in.'],
  [/^Power shelf/, 'Six 5.5 kW power supplies that turn AC into about 50 V DC for the bus bar.'],
  [/^Management switch/, 'An Ethernet switch for managing the rack.'],
  [
    /^NVLink cable cartridge/,
    'A block of copper cables that joins one GPU column to all nine switch trays.',
  ],
  [/^Power bus bar/, 'A copper bar that every tray plugs into for power.'],
  [/manifold/, 'A vertical pipe with one quick connect for every tray.'],
  [/^Seismic/, 'Holds the rack to the floor.'],
  [/^Power cable entry/, 'Where the rack’s power cables come in.'],
]

export function partText(system: System, name: string) {
  const texts = system === 'nvl72' ? PART_TEXT : [...CATALINA_PARTS, ...PART_TEXT]
  return texts.find(([pattern]) => pattern.test(name))?.[1] ?? ''
}

export type Step = {
  title: string
  text: string
  note: string
  evidence: Evidence
  source: SourceId
  view: View
  /** The part that this step relies on. */
  breaks: Extract<FaultKind, 'tray' | 'gpu' | 'link' | 'switch' | 'trunk'> | null
}

/** The path of one token through the rack. */
const NVL72_STEPS: Step[] = [
  {
    title: 'A prompt arrives',
    text: 'A question reaches a compute tray over the network, through a BlueField-3 card at the front.',
    note: 'NVIDIA assigns BlueField-3 to storage and management traffic. Using it for prompts is our reading.',
    evidence: 'inferred',
    source: 'userGuide',
    view: 'tray',
    breaks: null,
  },
  {
    title: 'Grace turns words into numbers',
    text: 'The Grace CPU splits the text into tokens, turns each one into a number and passes them to a GPU over NVLink-C2C at 900 GB/s.',
    note: 'The link speed is documented. The CPU’s role is the usual setup for serving a model.',
    evidence: 'inferred',
    source: 'tuningGuide',
    view: 'chip',
    breaks: 'tray',
  },
  {
    title: 'The model waits in memory',
    text: 'The model’s weights sit in the memory stacks beside the dies. One trillion weights at 4 bits each take 500 GB. One GPU holds 186 GB, so a model that size needs at least 3 GPUs.',
    note: '1,000 billion × 0.5 bytes = 500 GB. 500 ÷ 186 = 2.7.',
    evidence: 'calculated',
    source: 'productPage',
    view: 'package',
    breaks: 'gpu',
  },
  {
    title: 'The dies do the math',
    text: 'For each new token, the dies read weights from memory and multiply. At 8 TB/s, a GPU can read its full 186 GB about 43 times a second. That sets a ceiling on speed before any math is counted.',
    note: '8,000 ÷ 186 = 43. Models that read only part of their weights per token can go faster.',
    evidence: 'calculated',
    source: 'productPage',
    view: 'package',
    breaks: 'gpu',
  },
  {
    title: 'GPUs trade partial answers',
    text: 'Each GPU holds one slice of the model, so none can finish alone. They swap results over NVLink at 1.8 TB/s each, through the cartridges at the rear.',
    note: 'The speed is documented. How often GPUs swap depends on how the model is split.',
    evidence: 'documented',
    source: 'nvl72Blog',
    view: 'xray',
    breaks: 'link',
  },
  {
    title: 'One switch chip in between',
    text: 'Results cross exactly one NVLink switch chip. Any GPU is the same distance from the other 71, which lets the rack act like one large GPU.',
    note: 'SemiAnalysis describes the same one-hop design.',
    evidence: 'documented',
    source: 'semiAnalysis',
    view: 'switch',
    breaks: 'switch',
  },
  {
    title: 'A token goes out',
    text: 'The model picks the next token. Grace turns it back into text and sends it to the reader. Then the loop runs again for the token after that.',
    note: 'Every token repeats steps 2 to 7, so a fault anywhere on the path shows up as slow or missing words.',
    evidence: 'inferred',
    source: 'nvl72Blog',
    view: 'tray',
    breaks: 'tray',
  },
]

export const STEPS: Record<System, Step[]> = { nvl72: NVL72_STEPS, catalina: CATALINA_STEPS }
