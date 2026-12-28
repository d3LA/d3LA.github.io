export type StackLayerId = 'L0' | 'L1' | 'L2' | 'L3' | 'L4'

export type LayerStatus = 'NOMINAL' | 'FAULT ORIGIN' | 'IMPACTED' | 'SPRINT NEXT'

export type TraceScenarioId = 'healthy' | 'thermal' | 'cap' | 'sys' | 'brake'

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

export type ProofCommand = {
  command: string
  lookFor: string
}

export type NvlinkExplainer = {
  title: string
  paragraphs: string[]
}

export type StackLayer = {
  id: StackLayerId
  name: string
  shortName: string
  owns: string
  specs: LayerSpec[]
  links: StackLink[]
  sprint: SprintItem[]
  nvlinkExplainer?: NvlinkExplainer
}

export type TraceScenario = {
  id: TraceScenarioId
  label: string
  stepReadout: string
  verdict: string
  statuses: Record<StackLayerId, LayerStatus>
  telemetry: Record<StackLayerId, string>
  ripple: Record<StackLayerId, string>
  proof: Record<StackLayerId, ProofCommand>
}

const L0_PROOF: ProofCommand = {
  command: 'nvidia-smi nvlink -s',
  lookFor:
    'Confirm all 18 NVLink 4.0 lanes are active at 50 GB/s bidirectional per link.',
}

const L1_SMI_PROOF: ProofCommand = {
  command:
    'nvidia-smi --query-gpu=index,temperature.gpu,power.draw,power.limit,clocks.sm,clocks_throttle_reasons.active --format=csv',
  lookFor:
    'Compare temperature, power against the active limit, SM clock and the throttle mask on every GPU.',
}

const L2_PROOF: ProofCommand = {
  command: 'nvidia-smi topo -m',
  lookFor: 'Verify all-to-all NV18 and 1:1 PIX for GPU i ↔ NIC i.',
}

const L3_PROOF: ProofCommand = {
  command: 'all_reduce_perf -b 8M -e 2G -f 2 -g 8',
  lookFor:
    'Measure collective sync bandwidth and look for a single-rank straggler.',
}

const L4_PROOF: ProofCommand = {
  command: 'job logs / Prometheus: step-time p50/p99 and tokens/sec per rack kW',
  lookFor:
    'Track step-time p50/p99 and tokens/sec per rack kW across the job window.',
}

export const STACK_LAYERS: StackLayer[] = [
  {
    id: 'L0',
    name: 'Silicon & Package',
    shortName: 'Silicon',
    owns:
      'The GPU die, SXM5 package pinout, SerDes lanes and switching power physics that set the hard ceiling on link bandwidth and thermal/power behavior.',
    specs: [
      { label: 'NVLink 4.0', value: '50 Gbaud PAM4 · 100 Gbps/pair' },
      { label: 'H100/H200 mesh', value: '18 links · 36 lanes/dir · 900 GB/s' },
      { label: 'NVSwitch split', value: '5+4+4+5 across 4 switches' },
      { label: 'Dynamic power', value: 'P = C · V² · f · P ∝ f³' },
      { label: 'GB200/GB300', value: '200 Gbps PAM4 · 1,800 GB/s' },
    ],
    links: [
      {
        label: 'Day 2 note',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'P = C · V² · f power physics and how clocks move with voltage.',
      },
    ],
    sprint: [],
    nvlinkExplainer: {
      title: 'Why 18 NVLinks?',
      paragraphs: [
        'A100 NVLink 3.0 used 4 differential pairs per direction at 50 Gbps NRZ. Twelve links filled 48 lanes per direction and delivered 600 GB/s.',
        'Hopper H100/H200 NVLink 4.0 uses 2 differential pairs per direction at 50 Gbaud PAM4, which is 100 Gbps per pair. That signaling change let NVIDIA pack 18 links into 36 lanes per direction, fewer pins than A100, for 900 GB/s.',
        'Those 18 links split 5 + 4 + 4 + 5 across the four 64-port NVSwitch chips, which gives 144 GPU-facing links. Package power still follows P = C · V² · f.',
      ],
    },
  },
  {
    id: 'L1',
    name: 'Node & Hardware',
    shortName: 'Node',
    owns:
      'The physical 8-GPU tray, including PSUs, PDB, VRMs, CPLD/BMC, fans or liquid cold plates and the nvidia-smi telemetry that reports their health.',
    specs: [
      { label: 'Healthy baseline', value: '62 °C · 685 / 700 W · 1980 MHz · mask 0x0' },
      { label: '0x60 thermal Snapshot A', value: '88 °C · 488 / 700 W · 1395 MHz · mask 0x60' },
      { label: 'GPU 3 worked drain', value: '86 °C · 492 / 700 W · DRAIN_THERMAL' },
      { label: '0x04 SW power cap Snapshot B', value: '55 °C · 498 / 500 W · 1605 MHz · mask 0x04' },
      { label: '0x80 hardware power brake', value: '58 °C · 210 / 700 W · 615 MHz · mask 0x80' },
      { label: 'PWR_BRK# timing', value: 'CPLD <100 µs vs ~15 ms PSU hold-up' },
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
    owns:
      'The NVSwitch mesh inside the tray and the PCIe Gen5 rails connecting each GPU to its matched 400 Gb/s InfiniBand or RoCE NIC for GPUDirect RDMA.',
    specs: [
      { label: 'NV18', value: '4x 64-port NVSwitch · 900 GB/s' },
      { label: 'Expected rail', value: 'PIX GPUDirect RDMA on GPU i ↔ NIC i' },
      { label: 'Normal NUMA', value: 'GPU 0 ↔ NIC 4 = SYS' },
      { label: 'Faulted rail', value: 'GPU 3 ↔ NIC 3 = SYS' },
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
        detail: 'Node topology visualizer and the two SYS readings on the same node.',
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
    owns:
      'Collective communication (All-Reduce, where every GPU exchanges and averages gradients before the next step starts), Slurm/Kubernetes job placement and automated node drain policies.',
    specs: [
      { label: 'Sync rule', value: 'All-Reduce waits on the slowest rank' },
      { label: 'Straggler tax', value: '1 throttled GPU stalls 1,000+ GPUs' },
      { label: 'Healthy step', value: '70 ms + 15 ms = 85 ms' },
      { label: 'Thermal straggler', value: '100 ms + 15 ms = 115 ms' },
      { label: 'Uniform power cap', value: '86 ms + 15 ms = 101 ms · 0 ms idle wait' },
      { label: 'Upcoming', value: 'Sprint Days 6–9 Slurm/K8s and auto-drain' },
    ],
    links: [
      {
        label: 'Day 2 straggler timeline',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'Preview of why one throttled GPU holds the All-Reduce barrier for the whole job.',
      },
    ],
    sprint: [
      {
        label: 'Sprint Days 6–9 · Slurm/K8s, job placement and auto-drain',
        detail: 'Upcoming sprint modules for job placement, drain policy and cluster recovery.',
      },
    ],
  },
  {
    id: 'L4',
    name: 'Inference & Tokens',
    shortName: 'Tokens',
    owns:
      'The workload-level health metrics engineers and users actually feel: training step time, tokens/sec per rack kW, TTFT and TPOT.',
    specs: [
      { label: 'Health metric', value: 'Training step time' },
      { label: '0x60 regression', value: '+35% step time under thermal throttling' },
      { label: '0x04 uniform cap', value: '101 ms · UNIFORM +19%' },
      { label: 'Inference path', value: 'TTFT / TPOT / KV-cache HBM bandwidth' },
      { label: 'Rack efficiency', value: 'tokens/sec per rack kW under uniform power caps' },
      { label: 'Upcoming', value: 'Sprint Days 10–14 inference and tokens' },
    ],
    links: [
      {
        label: 'Day 2 step-time section',
        to: '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk',
        detail: 'How a floor fault becomes a step-time regression at the training layer.',
      },
    ],
    sprint: [
      {
        label: 'Sprint Days 10–14 · vLLM, TTFT, TPOT, KV-cache and tokens/sec per rack kW',
        detail:
          'Upcoming sprint modules for TTFT, TPOT, KV-cache HBM bandwidth and tokens/sec per rack kW.',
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
      L1: '62 °C · 685 / 700 W · 1980 MHz · mask 0x0',
      L2: 'GPU 3 ↔ NIC 3 = PIX · NV18 all-to-all',
      L3: '70 ms compute + 15 ms All-Reduce = 85 ms',
      L4: '85 ms step · NOMINAL tokens path',
    },
    ripple: {
      L0: 'The GPU die and SXM5 package are holding NVLink 4.0 at 50 Gbaud PAM4. All 18 links stay up, so each GPU keeps 900 GB/s of mesh bandwidth. Package power stays inside the 700 W envelope, which lets SM clocks sit at 1980 MHz.',
      L1: 'The tray reports 62 °C, 685 / 700 W and 1980 MHz with mask 0x0. Fans or cold plates, PSUs and VRMs are holding the node in a healthy window. Later layers can treat this as a clean step.',
      L2: 'GPU-to-GPU traffic stays on the NV18 mesh. GPU i ↔ NIC i stays PIX, so GPUDirect RDMA uses the matched 400 Gb/s rail. Fabric delay stays inside the 15 ms All-Reduce budget.',
      L3: 'All eight GPUs finish compute in 70 ms and enter All-Reduce together. Every rank exchanges and averages gradients, then the 15 ms sync completes. The next training step starts at 85 ms.',
      L4: 'Training step time holds at 85 ms. Tokens/sec per rack kW stay on the healthy baseline because every rank arrives at the barrier together. Engineers and users see a stable tokens path.',
    },
    proof: {
      L0: L0_PROOF,
      L1: {
        ...L1_SMI_PROOF,
        lookFor:
          'Look for 62 °C, about 685 / 700 W, 1980 MHz and mask 0x0 on every GPU.',
      },
      L2: L2_PROOF,
      L3: {
        ...L3_PROOF,
        lookFor:
          'Look for balanced bus bandwidth across all 8 ranks and a sync window near 15 ms.',
      },
      L4: L4_PROOF,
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
      L0: 'P = C · V² · f · clocks back off with voltage',
      L1: '88 °C · 488 / 700 W · 1395 MHz · mask 0x60',
      L2: 'PIX rails intact · fabric stays healthy',
      L3: '100 ms + 15 ms = 115 ms · 7 GPUs wait on GPU 3',
      L4: '+35% step regression · 115 ms training step',
    },
    ripple: {
      L0: 'GPU 3 silicon is still electrically intact. The die reached 88 °C, so the package thermal path cuts SM clock from 1980 MHz to 1395 MHz. NVLink lanes stay up while the slower clock stretches compute on that GPU.',
      L1: 'Cooling or airflow degrades on GPU 3, pushing silicon temperature to 88 °C. The GPU cuts SM clock from 1980 MHz to 1395 MHz (0x60) and power falls to 488 / 700 W to protect the die.',
      L2: 'PIX rails and the NV18 mesh stay intact on this snapshot. The slowdown sits on GPU 3 compute. Fabric readings stay healthy, so the extra step time comes from the thermal clock cut.',
      L3: "GPU 3's compute phase stretches from 70 ms to 100 ms. Because All-Reduce is a blocking barrier, the other seven healthy GPUs finish at 70 ms and sit idle for 30 ms waiting on GPU 3.",
      L4: 'Training step time jumps from 85 ms to 115 ms (+35%), cutting throughput across every node synchronized to that job.',
    },
    proof: {
      L0: {
        ...L0_PROOF,
        lookFor:
          'Confirm the 18 NVLink lanes stay active while GPU 3 SM clock sits at 1395 MHz.',
      },
      L1: {
        ...L1_SMI_PROOF,
        lookFor:
          'Look for GPU 3 at 88 °C, 488 / 700 W, 1395 MHz and mask 0x60.',
      },
      L2: {
        ...L2_PROOF,
        lookFor:
          'Confirm NV18 and PIX are still intact on this thermal snapshot.',
      },
      L3: {
        ...L3_PROOF,
        lookFor:
          'Look for one slow rank stretching the collective while the other seven wait at the barrier.',
      },
      L4: {
        ...L4_PROOF,
        lookFor:
          'Look for step time moving from 85 ms to 115 ms and tokens/sec falling on the same job.',
      },
    },
  },
  {
    id: 'cap',
    label: 'SW Power Cap 0x04',
    stepReadout: '101 ms · UNIFORM +19%',
    verdict: 'CHECK FLEET POWER MANAGER / REDFISH PowerLimit / SLURM nvidia-smi -pl',
    statuses: {
      L0: 'NOMINAL',
      L1: 'FAULT ORIGIN',
      L2: 'NOMINAL',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: 'P = C · V² · f · P ∝ f³ · 700 W → 500 W trims clock ~19%',
      L1: '55 °C · 498 / 500 W · 1605 MHz · mask 0x04',
      L2: 'PIX rails intact · NV18 all-to-all',
      L3: '86 ms compute + 15 ms All-Reduce = 101 ms · 0 ms idle wait',
      L4: '101 ms step · UNIFORM +19%',
    },
    ripple: {
      L0: 'Dynamic switching power follows P = C · V² · f. Lower clock lets the VRM drop voltage, so power scales near P ∝ f³. Cutting the tray from 700 W to 500 W (~29%) only trims SM clock from 1980 MHz to 1605 MHz (~19%).',
      L1: 'Fleet Power Manager, Redfish PowerLimit or Slurm nvidia-smi -pl sets a 500 W cap on the tray. All eight GPUs sit at 55 °C, 498 / 500 W and 1605 MHz with mask 0x04. The cap lands evenly, so no single GPU becomes a straggler.',
      L2: 'NV18 and PIX rails stay at their healthy readings. The 500 W policy lives on the GPUs and the power path. Fabric hop counts stay the same while clocks trim together.',
      L3: 'All eight GPUs slow together, so compute stretches from 70 ms to 86 ms on every rank. All-Reduce still takes 15 ms and the step lands at 101 ms. Straggler idle wait stays at 0 ms because no rank finishes early.',
      L4: 'Training step time rises from 85 ms to 101 ms, a uniform +19%. Throughput drops with the shared clock trim. Tokens/sec per rack kW change because each GPU is now drawing against a 500 W limit.',
    },
    proof: {
      L0: {
        ...L0_PROOF,
        lookFor:
          'Confirm NVLink stays active while every GPU SM clock sits near 1605 MHz.',
      },
      L1: {
        ...L1_SMI_PROOF,
        lookFor:
          'Look for 55 °C, 498 / 500 W, 1605 MHz and mask 0x04 on all eight GPUs.',
      },
      L2: L2_PROOF,
      L3: {
        ...L3_PROOF,
        lookFor:
          'Look for all 8 ranks slowing together, with no single-rank straggler in the collective.',
      },
      L4: {
        ...L4_PROOF,
        lookFor:
          'Look for a uniform 101 ms step and tokens/sec per rack kW under the 500 W cap.',
      },
    },
  },
  {
    id: 'sys',
    label: 'SYS Rail Fault',
    stepReadout: '108 ms +27% SYNC',
    verdict: 'CHECK RISER / PCIe SWITCH / BIOS ACS on GPU 3 ↔ NIC 3',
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
      L2: 'GPU 3 ↔ NIC 3 = SYS · GPU 0 ↔ NIC 4 = SYS is normal',
      L3: 'All-Reduce sync stretched · +27% wait on the rail',
      L4: '108 ms step · +27% SYNC regression',
    },
    ripple: {
      L0: 'The NV18 mesh still delivers 900 GB/s GPU-to-GPU. Package clocks and thermals stay at the healthy baseline. The extra step time starts on the PCIe rail at L2.',
      L1: 'GPU 3 is present and nvidia-smi still shows healthy clocks and thermals. PSUs, VRMs and cooling stay inside the healthy window. The node hardware is up, so triage moves to the matched NIC rail.',
      L2: 'GPU 3 ↔ NIC 3 reads SYS where PIX is required. GPUDirect RDMA leaves the matched PCIe Gen5 rail and crosses the CPU interconnect. GPU 0 ↔ NIC 4 reading SYS is the normal NUMA path on this host.',
      L3: "Multi-node All-Reduce on GPU 3 waits longer because that rank's NIC path is slower. Sync stretches past the 15 ms healthy budget. The training step moves to 108 ms, a +27% sync regression.",
      L4: 'The 108 ms step shows up as a sync regression at the tokens layer. Step time and tokens/sec drop because the rank waits on the faulted rail. GPU clocks on this snapshot stay at the healthy baseline.',
    },
    proof: {
      L0: L0_PROOF,
      L1: {
        ...L1_SMI_PROOF,
        lookFor:
          'Look for healthy 62 °C, 685 / 700 W, 1980 MHz and mask 0x0 while the rail is under test.',
      },
      L2: {
        ...L2_PROOF,
        lookFor:
          'Look for GPU 3 ↔ NIC 3 = SYS. GPU 0 ↔ NIC 4 = SYS remains the normal NUMA reading.',
      },
      L3: {
        ...L3_PROOF,
        lookFor:
          'Look for stretched collective time on the rank whose GPU ↔ NIC rail left PIX.',
      },
      L4: {
        ...L4_PROOF,
        lookFor:
          'Look for a 108 ms step and a +27% sync regression with healthy GPU clocks.',
      },
    },
  },
  {
    id: 'brake',
    label: 'PWR_BRK# 0x80',
    stepReadout: '~615 MHz · TRAY SURVIVAL',
    verdict: 'TRACE PSU / PDB / VRM SUPPLY PATH',
    statuses: {
      L0: 'IMPACTED',
      L1: 'FAULT ORIGIN',
      L2: 'IMPACTED',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: 'CPLD slams clocks · silicon current cut in <100 µs',
      L1: '58 °C · 210 / 700 W · 615 MHz · mask 0x80',
      L2: 'Node survival event · GPUDirect path held while clocks drop',
      L3: 'All ranks slowed together · tray survival interrupt',
      L4: '~615 MHz · TRAY SURVIVAL · tokens stall until recovery',
    },
    ripple: {
      L0: 'The CPLD asserts PWR_BRK# to the GPUs in under 100 µs. Silicon current is cut and SM clocks drop to 615 MHz so the tray can survive a PSU dropout. This is a hardware emergency interrupt on the package pins.',
      L1: 'A PSU, PDB or VRM supply event trips the board. nvidia-smi shows 58 °C, 210 / 700 W, 615 MHz and mask 0x80. Check the BMC System Event Log for PSU dropout, OCP or rail droop.',
      L2: 'GPUDirect paths stay held while clocks drop. The node is in a survival event, so fabric traffic slows with the slammed clocks. Rail topology can still read intact after the tray recovers.',
      L3: 'All ranks on the tray slow together under the hardware brake. Collective progress stalls until the supply path is stable again. This event is a tray survival interrupt, outside normal 85 ms step accounting.',
      L4: 'Token production stalls while the tray sits in survival mode. The readout is ~615 MHz · TRAY SURVIVAL. Training step time resumes only after power and clocks recover.',
    },
    proof: {
      L0: {
        ...L0_PROOF,
        lookFor:
          'After recovery, confirm all 18 NVLink lanes return. During the brake, clocks sit near 615 MHz.',
      },
      L1: {
        command: 'ipmitool sel list | grep -iE "pwr|ocp|psu|volt"',
        lookFor: 'Check the BMC SEL for PSU dropout, OCP or rail droop.',
      },
      L2: {
        ...L2_PROOF,
        lookFor:
          'After the tray recovers, verify NV18 and PIX still match the healthy matrix.',
      },
      L3: {
        ...L3_PROOF,
        lookFor:
          'Run this after clocks recover. During 0x80 the tray is in survival mode.',
      },
      L4: {
        ...L4_PROOF,
        lookFor:
          'Look for a tokens stall during the brake, then confirm step time returns after recovery.',
      },
    },
  },
]

export function layerById(id: StackLayerId): StackLayer {
  return STACK_LAYERS.find((layer) => layer.id === id) ?? STACK_LAYERS[0]
}

export function scenarioById(id: TraceScenarioId): TraceScenario {
  return TRACE_SCENARIOS.find((scenario) => scenario.id === id) ?? TRACE_SCENARIOS[0]
}
