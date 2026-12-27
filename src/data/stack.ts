export type StackLayerId = 'L0' | 'L1' | 'L2' | 'L3' | 'L4'

export type LayerStatus = 'NOMINAL' | 'FAULT ORIGIN' | 'IMPACTED' | 'SPRINT NEXT'

export type TraceScenarioId = 'healthy' | 'thermal' | 'sys' | 'brake'

export type StackLink = {
  label: string
  to: string
  detail: string
}

export type SprintItem = {
  label: string
  detail: string
}

export type LayerSpec = {
  label: string
  value: string
}

export type StackLayer = {
  id: StackLayerId
  name: string
  shortName: string
  specs: LayerSpec[]
  links: StackLink[]
  sprint: SprintItem[]
}

export type TraceScenario = {
  id: TraceScenarioId
  label: string
  stepReadout: string
  verdict: string
  statuses: Record<StackLayerId, LayerStatus>
  telemetry: Record<StackLayerId, string>
}

export const STACK_LAYERS: StackLayer[] = [
  {
    id: 'L0',
    name: 'Silicon & Package',
    shortName: 'Silicon',
    specs: [
      { label: 'NVLink 4.0', value: '50 Gbaud PAM4 · 100 Gbps/pair' },
      { label: 'H100/H200 mesh', value: '18 links · 36 lanes/dir · 900 GB/s' },
      { label: 'NVSwitch split', value: '5+4+4+5 across 4 switches' },
      { label: 'Dynamic power', value: 'P = C · V^2 · f cube-law scaling' },
      { label: 'GB200/GB300', value: '200 Gbps PAM4 · 1,800 GB/s' },
    ],
    links: [
      {
        label: 'Day 2 note',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'Cube-law power scaling and throttle telemetry from silicon to the training step.',
      },
      {
        label: 'Learn Module 02',
        to: '/learn?module=02',
        detail: 'HGX tray simulator and cube-law calculator for power shed versus clock retained.',
      },
    ],
    sprint: [],
  },
  {
    id: 'L1',
    name: 'Node & Hardware',
    shortName: 'Node',
    specs: [
      { label: '0x60 thermal throttle', value: '86 C · 492/700 W · 1395 MHz' },
      { label: '0x04 SW power cap', value: '64 C · 500/500 W · 1605 MHz' },
      { label: '0x80 hardware power brake', value: 'CPLD <100 us vs ~15 ms PSU hold-up' },
      { label: 'Air-cooled floor', value: 'H100/H200 fans, intake, TIM and heatsink seating' },
      { label: 'Liquid-cooled floor', value: 'GB200/GB300/VR200 CDU, cold plate and leak rope' },
    ],
    links: [
      {
        label: 'Day 2 note',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'Thermal slowdown, rack power cap and PWR_BRK# signatures on a bridge call.',
      },
      {
        label: 'Learn Module 02',
        to: '/learn?module=02',
        detail: 'Tray simulator, floor triage table and DRAIN_THERMAL versus DRAIN_RMA.',
      },
    ],
    sprint: [],
  },
  {
    id: 'L2',
    name: 'Fabric & Networking',
    shortName: 'Fabric',
    specs: [
      { label: 'NV18', value: '4x 64-port NVSwitch · 900 GB/s' },
      { label: 'Expected rail', value: 'PIX GPUDirect RDMA on GPU i <-> NIC i' },
      { label: 'Normal NUMA', value: 'GPU 0 <-> NIC 4 = SYS' },
      { label: 'Faulted rail', value: 'GPU 3 <-> NIC 3 = SYS' },
      { label: 'Upcoming', value: 'Day 3 InfiniBand and RoCE' },
    ],
    links: [
      {
        label: 'Day 1 note',
        to: '/notes/reading-nvidia-smi-topo-m',
        detail: 'How to read NV18, PIX, NODE and SYS on an 8-GPU H100/H200 host.',
      },
      {
        label: 'Learn Module 01',
        to: '/learn?module=01',
        detail: 'Intra-node topology visualizer and the two SYS readings on the same node.',
      },
    ],
    sprint: [
      {
        label: 'Day 3 · InfiniBand and RoCE',
        detail: 'Upcoming sprint module for multi-node fabric bring-up and GPUDirect RDMA.',
      },
    ],
  },
  {
    id: 'L3',
    name: 'Cluster & Orchestration',
    shortName: 'Cluster',
    specs: [
      { label: 'Sync rule', value: 'All-Reduce waits on the slowest rank' },
      { label: 'Straggler tax', value: '1 throttled GPU stalls 1,000+ GPUs' },
      { label: 'Healthy step', value: '70 ms + 15 ms = 85 ms' },
      { label: 'Thermal straggler', value: '100 ms + 15 ms = 115 ms' },
      { label: 'Upcoming', value: 'Days 6-9 Slurm/K8s and auto-drain' },
    ],
    links: [
      {
        label: 'Day 2 note',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'Why one throttled GPU holds the All-Reduce barrier for the whole job.',
      },
      {
        label: 'Learn Module 02',
        to: '/learn?module=02',
        detail: 'Synchronized All-Reduce straggler barrier on the HGX tray.',
      },
    ],
    sprint: [
      {
        label: 'Days 6-9 · Slurm/K8s and auto-drain',
        detail: 'Upcoming sprint modules for job placement, drain policy and cluster recovery.',
      },
    ],
  },
  {
    id: 'L4',
    name: 'Inference & Tokens',
    shortName: 'Tokens',
    specs: [
      { label: 'Health metric', value: 'Training step time' },
      { label: '0x60 regression', value: '+35% step time under thermal throttling' },
      { label: 'Inference path', value: 'TTFT / TPOT / KV-cache HBM bandwidth' },
      { label: 'Rack efficiency', value: 'tokens/sec per rack kW under uniform power caps' },
      { label: 'Upcoming', value: 'Days 10-14 inference and tokens' },
    ],
    links: [
      {
        label: 'Day 2 note',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'How a floor fault becomes a step-time regression at the training layer.',
      },
      {
        label: 'Learn Module 02',
        to: '/learn?module=02',
        detail: 'Healthy 85 ms step versus the 115 ms thermal straggler timeline.',
      },
    ],
    sprint: [
      {
        label: 'Days 10-14 · Inference and tokens',
        detail: 'Upcoming sprint modules for TTFT, TPOT, KV-cache bandwidth and tokens per rack kW.',
      },
    ],
  },
]

export const TRACE_SCENARIOS: TraceScenario[] = [
  {
    id: 'healthy',
    label: 'Healthy Baseline',
    stepReadout: '85 ms NOMINAL',
    verdict: 'ALL LAYERS NOMINAL',
    statuses: {
      L0: 'NOMINAL',
      L1: 'NOMINAL',
      L2: 'NOMINAL',
      L3: 'NOMINAL',
      L4: 'NOMINAL',
    },
    telemetry: {
      L0: 'NVLink 4.0 · 50 Gbaud PAM4 · 900 GB/s NV18',
      L1: '62 C · 685/700 W · 1980 MHz · mask 0x0',
      L2: 'GPU 3 <-> NIC 3 = PIX · NV18 all-to-all',
      L3: '70 ms compute + 15 ms All-Reduce = 85 ms',
      L4: '85 ms step · NOMINAL tokens path',
    },
  },
  {
    id: 'thermal',
    label: 'Thermal 0x60',
    stepReadout: '115 ms +35% STEP',
    verdict: 'DRAIN_THERMAL on GPU 3',
    statuses: {
      L0: 'NOMINAL',
      L1: 'FAULT ORIGIN',
      L2: 'NOMINAL',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: 'P = C · V^2 · f · clocks back off with voltage',
      L1: '86 C · 492/700 W · 1395 MHz · mask 0x60',
      L2: 'PIX rails intact · fabric is not the origin',
      L3: '100 ms + 15 ms = 115 ms · 7 GPUs wait on GPU 3',
      L4: '+35% step regression · 115 ms training step',
    },
  },
  {
    id: 'sys',
    label: 'SYS Rail Fault',
    stepReadout: '108 ms +27% SYNC',
    verdict: 'CHECK RISER / PCIe SWITCH / BIOS ACS on GPU 3 <-> NIC 3',
    statuses: {
      L0: 'NOMINAL',
      L1: 'NOMINAL',
      L2: 'FAULT ORIGIN',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: 'NV18 mesh intact · 900 GB/s GPU-to-GPU',
      L1: 'GPU 3 present · clocks and thermals nominal',
      L2: 'GPU 3 <-> NIC 3 = SYS · GPU 0 <-> NIC 4 = SYS is normal',
      L3: 'All-Reduce sync stretched · +27% wait on the rail',
      L4: '108 ms step · +27% SYNC regression',
    },
  },
  {
    id: 'brake',
    label: 'PWR_BRK# 0x80',
    stepReadout: '162 ms EMERGENCY',
    verdict: 'TRACE PSU / PDB / VRM SUPPLY PATH',
    statuses: {
      L0: 'IMPACTED',
      L1: 'FAULT ORIGIN',
      L2: 'IMPACTED',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: 'CPLD slams clocks · silicon current cut in <100 us',
      L1: 'PWR_BRK# 0x80 · CPLD <100 us vs ~15 ms PSU hold-up',
      L2: 'Node survival event · GPUDirect path held while clocks drop',
      L3: 'All ranks slowed together · 162 ms emergency step',
      L4: '162 ms EMERGENCY · tokens stall until the tray recovers',
    },
  },
]

export function layerById(id: StackLayerId): StackLayer {
  return STACK_LAYERS.find((layer) => layer.id === id) ?? STACK_LAYERS[0]
}

export function scenarioById(id: TraceScenarioId): TraceScenario {
  return TRACE_SCENARIOS.find((scenario) => scenario.id === id) ?? TRACE_SCENARIOS[0]
}
