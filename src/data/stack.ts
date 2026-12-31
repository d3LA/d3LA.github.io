import {
  FACTS,
  FULL_CLOCK,
  HEALTHY,
  HEALTHY_POWER_TEXT,
  HEALTHY_TEMP_TEXT,
  HOT_GPU,
  NODE_READINGS,
  POWER_BRAKE,
  POWER_CAP,
  RAIL,
  RAIL_LINK,
  SITE_VALUES,
  SMI_COMMAND,
  THERMAL,
  cubeLawClock,
  powerText,
  readingText,
  shortMask,
  smiOutput,
  stepIncrease,
  timesSlower,
  type Evidence,
  type NodeState,
  type Step,
} from './faults'

export type StackLayerId = 'L0' | 'L1' | 'L2' | 'L3' | 'L4'

export type LayerStatus = 'NOMINAL' | 'FAULT ORIGIN' | 'IMPACTED' | 'SPRINT NEXT'

export type TraceScenarioId = 'healthy' | 'thermal' | 'cap' | 'rail' | 'brake'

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
  output: string
  lookFor: string
}

function nvlinkStatus(): string {
  const lines: string[] = []
  for (let gpu = 0; gpu < 8; gpu += 1) {
    lines.push(`GPU ${gpu}: NVIDIA H100 80GB HBM3 (UUID: GPU-8f3a1c2e-4b90-11ef-9c3d-0${gpu}a1b2c3d4e5)`)
    for (let link = 0; link < 18; link += 1) {
      lines.push(`\t Link ${link}: 26.562 GB/s`)
    }
  }
  return lines.join('\n')
}

// Table format from nccl-tests, src/util.cu:
// https://github.com/NVIDIA/nccl-tests/blob/master/src/util.cu
// The bandwidth figures are synthetic. The average is the plain mean of the busbw column.
function allReduceLog(): string {
  const rows = [
    [8388608, 104.4, 80.35, 140.62],
    [16777216, 164.73, 101.85, 178.23],
    [33554432, 273.62, 122.59, 214.53],
    [67108864, 485.4, 138.27, 241.97],
    [134217728, 915.13, 146.66, 256.66],
    [268435456, 1788.91, 150.05, 262.59],
    [536870912, 2354.67, 228.0, 399.0],
    [1073741824, 3929.18, 273.27, 478.22],
    [2147483648, 7803.41, 275.2, 481.6],
  ]
  const line = (cells: string[]) =>
    cells.map((cell, index) => cell.padStart([12, 12, 8, 6, 6, 7, 6, 6, 6, 7, 6, 6, 6][index])).join('  ')
  const header = (cells: string[]) => `#${line(cells).slice(1)}`
  const mean = rows.reduce((sum, row) => sum + row[3], 0) / rows.length
  return [
    '# nThread 1 nGpus 8 minBytes 8388608 maxBytes 2147483648 step: 2(factor) warmup iters: 1 iters: 20 agg iters: 1 validation: 1 graph: 0 unalign: 0',
    '#',
    `${header(['', '', '', '', ''])}           out-of-place                       in-place`,
    header(['size', 'count', 'type', 'redop', 'root', 'time', 'algbw', 'busbw', '#wrong', 'time', 'algbw', 'busbw', '#wrong']),
    header(['(B)', '(elements)', '', '', '', '(us)', '(GB/s)', '(GB/s)', '', '(us)', '(GB/s)', '(GB/s)', '']),
    ...rows.map(([size, time, algbw, busbw]) => {
      const result = [time.toFixed(2), algbw.toFixed(2), busbw.toFixed(2), '0']
      return line([String(size), String(size / 4), 'float', 'sum', '-1', ...result, ...result])
    }),
    '# Out of bounds values : 0 OK',
    `# Avg bus bandwidth    : ${Number(mean.toPrecision(6))} `,
    '#',
    '# Collective test concluded: all_reduce_perf',
  ].join('\n')
}

/** Example log from a training job: how long each rank computes and then waits. */
function rankLog(step: Step, slowRank?: number): string {
  return Array.from({ length: 8 }, (_, rank) => {
    const early = slowRank !== undefined && rank !== slowRank
    const compute = early ? HEALTHY.step.compute_ms : step.compute_ms
    const wait = early ? step.wait_ms : 0
    return `rank=${rank} compute_ms=${compute.toFixed(1)} wait_ms=${wait.toFixed(1)} allreduce_ms=${step.sync_ms.toFixed(1)}`
  }).join('\n')
}

/** Example log from a training job. Tokens and rack power are synthetic. */
function trainLog(time: string, firstStep: number, step: Step, state: NodeState): string {
  const tokens = (SITE_VALUES.tokensPerSec * HEALTHY.step.total_ms) / step.total_ms
  const gpuWatts = NODE_READINGS[state].reduce((sum, reading) => sum + reading.power_draw_w, 0)
  const rackKw = (gpuWatts / 1000 + SITE_VALUES.otherNodeKw).toFixed(1)
  return [0, -0.0005, -0.0015, 0.0003]
    .map((drift, index) => {
      const tps = Math.round((tokens * (1 + drift)) / 10) * 10
      return `2026-12-27T${time}:0${index}Z step=${firstStep + index} step_ms=${Math.round(step.total_ms)} tokens_per_sec=${tps} rack_kw=${rackKw}`
    })
    .join('\n')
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
  layerEvidence?: Record<StackLayerId, { effect: string; evidence: Evidence }>
}

const L0_PROOF: ProofCommand = {
  command: 'nvidia-smi nvlink -s',
  output: nvlinkStatus(),
  lookFor:
    'Confirm all 18 NVLink 4.0 lanes are active at 26.562 GB/s signaling per link.',
}

const L1_SMI_PROOF: ProofCommand = {
  command: SMI_COMMAND,
  output: smiOutput(NODE_READINGS.healthy),
  lookFor:
    'Compare temperature, power against the active limit, SM clock and the slowdown flags on every GPU.',
}

const L2_PROOF: ProofCommand = {
  command: 'nvidia-smi topo -m',
  output: HEALTHY.topology,
  lookFor: 'Verify all-to-all NV18 and at least one PIX or PXB NIC for every GPU.',
}

const L3_PROOF: ProofCommand = {
  command: 'all_reduce_perf -b 8M -e 2G -f 2 -g 8',
  output: allReduceLog(),
  lookFor: 'Compare the bus bandwidth with the last known-good run on the same compute node.',
}

const L3_RANK_COMMAND = "grep 'compute_ms' /var/log/train/job-1842.ranks | tail -n 8"

const L4_PROOF: ProofCommand = {
  command: "grep -E 'step_ms|tokens_per_sec' /var/log/train/job-1842.metrics | tail -n 4",
  output: trainLog('14:10', 1204, HEALTHY.step, 'healthy'),
  lookFor: 'Track step-time p50/p99 and tokens/sec per rack kW across the job window.',
}

function stepSum(step: Step): string {
  return `${step.compute_ms} ms + ${step.sync_ms} ms = ${step.total_ms} ms`
}

const healthyStep = `${HEALTHY.step.total_ms} ms`
const hot = THERMAL.reading
const cap = POWER_CAP.reading
const brake = POWER_BRAKE.reading
const limitW = FACTS.max_power_limit_w.value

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
      {
        label: 'Healthy baseline',
        value: `${HEALTHY_TEMP_TEXT} · ${HEALTHY_POWER_TEXT} · ${FULL_CLOCK} MHz · mask 0x0`,
      },
      { label: `${shortMask(hot.mask)} thermal Snapshot A`, value: readingText(hot) },
      {
        label: `GPU ${HOT_GPU} worked drain`,
        value: `${hot.temperature_gpu_c} °C · ${powerText(hot)} · DRAIN_THERMAL`,
      },
      { label: `${shortMask(cap.mask)} SW power cap Snapshot B`, value: readingText(cap) },
      { label: `${shortMask(brake.mask)} hardware power brake`, value: readingText(brake) },
      { label: 'Power brake timing', value: 'PCIe card limit 10 µs · one PSU holds up 10 ms' },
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
        to: '/learn/throttle',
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
      { label: 'Expected rail', value: 'At least one NIC at PIX or PXB for every GPU' },
      { label: 'Normal NUMA', value: 'GPU 0 ↔ NIC 4 = SYS' },
      { label: 'Faulted rail', value: `GPU 3 ↔ NIC 3 = ${RAIL_LINK}` },
      { label: 'Upcoming', value: 'Day 3 InfiniBand and RoCE' },
    ],
    links: [
      {
        label: 'Day 1 note',
        to: '/notes/reading-nvidia-smi-topo-m',
        detail: 'How to read NV18, PIX, PXB, NODE and SYS on an 8-GPU H100/H200 host.',
      },
      {
        label: 'Learn Module 01',
        to: '/learn/topo',
        detail: 'Node topology visualizer and two NODE readings on the same compute node.',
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
      { label: 'Healthy step', value: stepSum(HEALTHY.step) },
      { label: 'Thermal straggler', value: stepSum(THERMAL.step) },
      {
        label: 'Uniform power cap',
        value: `${stepSum(POWER_CAP.step)} · ${POWER_CAP.step.wait_ms} ms idle wait`,
      },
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
      {
        label: `${shortMask(hot.mask)} regression`,
        value: `${stepIncrease(THERMAL.step)} step time under thermal throttling`,
      },
      {
        label: `${shortMask(cap.mask)} uniform cap`,
        value: `${POWER_CAP.step.total_ms} ms · UNIFORM ${stepIncrease(POWER_CAP.step)}`,
      },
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
    stepReadout: `${healthyStep} NOMINAL`,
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
      L1: `${HEALTHY_TEMP_TEXT} · ${HEALTHY_POWER_TEXT} · ${FULL_CLOCK} MHz · mask 0x0`,
      L2: 'GPU 3 ↔ NIC 3 = PIX · NV18 all-to-all',
      L3: `${HEALTHY.step.compute_ms} ms compute + ${HEALTHY.step.sync_ms} ms All-Reduce = ${healthyStep}`,
      L4: `${healthyStep} step · NOMINAL tokens path`,
    },
    ripple: {
      L0: `The GPU die and SXM5 package are holding NVLink 4.0 at 50 Gbaud PAM4. All 18 links stay up, so each GPU keeps 900 GB/s of mesh bandwidth. Package power stays inside the ${limitW} W envelope, which lets SM clocks sit at ${FULL_CLOCK} MHz.`,
      L1: `The tray reports ${HEALTHY_TEMP_TEXT}, ${HEALTHY_POWER_TEXT} and ${FULL_CLOCK} MHz with mask 0x0. Fans or cold plates, PSUs and VRMs are holding the compute node in a healthy window. Later layers can treat this as a clean step.`,
      L2: `GPU-to-GPU traffic stays on the NV18 mesh. GPU i ↔ NIC i stays PIX in this lab server, so GPUDirect RDMA uses the matched 400 Gb/s rail. Fabric delay stays inside the ${HEALTHY.step.sync_ms} ms All-Reduce budget.`,
      L3: `All eight GPUs finish compute in ${HEALTHY.step.compute_ms} ms and enter All-Reduce together. Every rank exchanges and averages gradients, then the ${HEALTHY.step.sync_ms} ms sync completes. The next training step starts at ${healthyStep}.`,
      L4: `Training step time holds at ${healthyStep}. Tokens/sec per rack kW stay on the healthy baseline because every rank arrives at the barrier together. Engineers and users see a stable tokens path.`,
    },
    proof: {
      L0: L0_PROOF,
      L1: {
        ...L1_SMI_PROOF,
        lookFor: `Look for ${HEALTHY_TEMP_TEXT}, ${HEALTHY_POWER_TEXT}, ${FULL_CLOCK} MHz and mask 0x0 on every GPU.`,
      },
      L2: L2_PROOF,
      L3: L3_PROOF,
      L4: L4_PROOF,
    },
  },
  {
    id: 'thermal',
    label: `Thermal ${shortMask(hot.mask)}`,
    stepReadout: `${THERMAL.step.total_ms} ms ${stepIncrease(THERMAL.step)} STEP`,
    verdict: `DRAIN_THERMAL on GPU ${HOT_GPU}`,
    statuses: {
      L0: 'NOMINAL',
      L1: 'FAULT ORIGIN',
      L2: 'NOMINAL',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: 'P = C · V² · f · clocks back off with voltage',
      L1: `GPU ${HOT_GPU} ${readingText(hot)}`,
      L2: 'PIX rails intact · fabric stays healthy',
      L3: `${stepSum(THERMAL.step)} · 7 GPUs wait on GPU ${HOT_GPU}`,
      L4: `${stepIncrease(THERMAL.step)} step regression · ${THERMAL.step.total_ms} ms training step`,
    },
    ripple: {
      L0: `GPU ${HOT_GPU} silicon is still electrically intact. The die reached ${hot.temperature_gpu_c} °C, above its ${FACTS.max_operating_temp_c.value} °C maximum operating temperature, so software lowers the SM clock from ${FULL_CLOCK} MHz to ${hot.clocks_sm_mhz} MHz. NVLink lanes stay up while the slower clock stretches compute on that GPU.`,
      L1: `FAN 6 stalls on the front-right intake wall and starves the GPU 3 to GPU 7 lane. GPU 3 runs warm at ${SITE_VALUES.upstreamTempC} °C. GPU 7 reaches ${hot.temperature_gpu_c} °C, drops to ${hot.clocks_sm_mhz} MHz with flag ${shortMask(hot.mask)} and falls to ${powerText(hot)}.`,
      L2: `PIX rails and the NV18 mesh stay intact on this snapshot. The slowdown sits on GPU ${HOT_GPU} compute. Fabric readings stay healthy, so the extra step time comes from the thermal clock cut.`,
      L3: `GPU ${HOT_GPU} stretches its compute phase from ${HEALTHY.step.compute_ms} ms to ${THERMAL.step.compute_ms} ms. Because All-Reduce is a blocking barrier, the other seven GPUs finish at ${HEALTHY.step.compute_ms} ms and sit idle for ${THERMAL.step.wait_ms} ms waiting on GPU ${HOT_GPU}.`,
      L4: `Training step time rises from ${healthyStep} to ${THERMAL.step.total_ms} ms (${stepIncrease(THERMAL.step)}), cutting throughput on every compute node synchronized to that job.`,
    },
    proof: {
      L0: {
        ...L0_PROOF,
        lookFor: `Confirm the 18 NVLink lanes stay active while GPU ${HOT_GPU} SM clock sits at ${hot.clocks_sm_mhz} MHz.`,
      },
      L1: {
        ...L1_SMI_PROOF,
        output: smiOutput(NODE_READINGS.thermal),
        lookFor: `Look for GPU ${HOT_GPU} at ${readingText(hot)}. GPU 3 should sit warm at ${SITE_VALUES.upstreamTempC} °C.`,
      },
      L2: {
        ...L2_PROOF,
        lookFor: 'Confirm NV18 and PIX are still intact on this thermal snapshot.',
      },
      L3: {
        command: L3_RANK_COMMAND,
        output: rankLog(THERMAL.step, HOT_GPU),
        lookFor: `Example job log. Look for one rank with a long compute time and the other seven waiting on it. All-Reduce itself still takes ${THERMAL.step.sync_ms} ms.`,
      },
      L4: {
        ...L4_PROOF,
        output: trainLog('14:28', 1884, THERMAL.step, 'thermal'),
        lookFor: `Look for step time moving from ${healthyStep} to ${THERMAL.step.total_ms} ms and tokens/sec falling on the same job.`,
      },
    },
    layerEvidence: THERMAL.layers,
  },
  {
    id: 'cap',
    label: `SW Power Cap ${shortMask(cap.mask)}`,
    stepReadout: `${POWER_CAP.step.total_ms} ms · UNIFORM ${stepIncrease(POWER_CAP.step)}`,
    verdict: 'CHECK FLEET POWER MANAGER / REDFISH PowerLimit / SLURM nvidia-smi -pl',
    statuses: {
      L0: 'NOMINAL',
      L1: 'FAULT ORIGIN',
      L2: 'NOMINAL',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: `P ∝ f³ estimates ${cubeLawClock(cap.power_limit_w)} MHz at ${cap.power_limit_w} W`,
      L1: readingText(cap),
      L2: 'PIX rails intact · NV18 all-to-all',
      L3: `${stepSum(POWER_CAP.step)} · ${POWER_CAP.step.wait_ms} ms idle wait`,
      L4: `${POWER_CAP.step.total_ms} ms step · UNIFORM ${stepIncrease(POWER_CAP.step)}`,
    },
    ripple: {
      L0: `Dynamic switching power follows P = C · V² · f. A lower clock lets the VRM drop voltage, so power scales near P ∝ f³. For a cut from ${limitW} W to ${cap.power_limit_w} W that rule estimates about ${cubeLawClock(cap.power_limit_w)} MHz. This lab sample sits lower, at ${cap.clocks_sm_mhz} MHz. The rule is a best case, because memory and leakage power do not fall with the clock.`,
      L1: `Fleet Power Manager, Redfish PowerLimit or Slurm nvidia-smi -pl sets a ${cap.power_limit_w} W cap on the tray. All eight GPUs sit at ${cap.temperature_gpu_c} °C, ${powerText(cap)} and ${cap.clocks_sm_mhz} MHz with mask ${shortMask(cap.mask)}. The cap lands evenly, so no single GPU becomes a straggler.`,
      L2: `NV18 and PIX rails stay at their healthy readings. The ${cap.power_limit_w} W policy lives on the GPUs and the power path. Fabric hop counts stay the same while clocks trim together.`,
      L3: `All eight GPUs slow together, so compute stretches from ${HEALTHY.step.compute_ms} ms to ${POWER_CAP.step.compute_ms} ms on every rank. All-Reduce still takes ${POWER_CAP.step.sync_ms} ms and the step lands at ${POWER_CAP.step.total_ms} ms. Straggler idle wait stays at ${POWER_CAP.step.wait_ms} ms because no rank finishes early.`,
      L4: `Training step time rises from ${healthyStep} to ${POWER_CAP.step.total_ms} ms, a uniform ${stepIncrease(POWER_CAP.step)}. Throughput drops with the shared clock trim. Tokens/sec per rack kW change because each GPU now draws against a ${cap.power_limit_w} W limit.`,
    },
    proof: {
      L0: {
        ...L0_PROOF,
        lookFor: `Confirm NVLink stays active while every GPU SM clock sits near ${cap.clocks_sm_mhz} MHz.`,
      },
      L1: {
        ...L1_SMI_PROOF,
        output: smiOutput(NODE_READINGS.cap),
        lookFor: `Look for ${readingText(cap)} on all eight GPUs.`,
      },
      L2: L2_PROOF,
      L3: {
        command: L3_RANK_COMMAND,
        output: rankLog(POWER_CAP.step),
        lookFor:
          'Example job log. Look for all 8 ranks slowing by the same amount with no wait time.',
      },
      L4: {
        ...L4_PROOF,
        output: trainLog('14:48', 2102, POWER_CAP.step, 'cap'),
        lookFor: `Look for a uniform ${POWER_CAP.step.total_ms} ms step and tokens/sec per rack kW under the ${cap.power_limit_w} W cap.`,
      },
    },
    layerEvidence: POWER_CAP.layers,
  },
  {
    id: 'rail',
    label: 'NIC in Wrong Slot',
    stepReadout: `${RAIL.step.total_ms} ms ${stepIncrease(RAIL.step)} STEP`,
    verdict: 'DRAIN / CHECK NIC 3 AGAINST THE SLOT MAP',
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
      L2: `GPU 3 ↔ NIC 3 = ${RAIL_LINK} · GPU 0 ↔ NIC 1 = NODE is normal`,
      L3: `${stepSum(RAIL.step)} · All-Reduce waits on the rail`,
      L4: `${RAIL.step.total_ms} ms step · ${stepIncrease(RAIL.step)} step regression`,
    },
    ripple: {
      L0: 'The NV18 mesh still delivers 900 GB/s GPU-to-GPU. Package clocks and thermals stay at the healthy baseline. The extra step time starts on the PCIe rail at L2.',
      L1: 'GPU 3 is present and nvidia-smi still shows healthy clocks and thermals. PSUs, VRMs and cooling stay inside the healthy window. The compute node hardware is up, so triage moves to the matched NIC rail.',
      L2: `GPU 3 ↔ NIC 3 reads ${RAIL_LINK} where this lab server should read PIX, in both directions of the matrix. The card for NIC 3 sits in a slot that does not share a PCIe switch with GPU 3, so GPUDirect RDMA goes through the PCIe host bridges of CPU 0. GPU 0 ↔ NIC 1 also reads NODE and is normal, because those two are not a matched pair.`,
      L3: `All-Reduce between compute nodes waits longer because the path from GPU 3 to its NIC is longer. Sync stretches from ${HEALTHY.step.sync_ms} ms to ${RAIL.step.sync_ms} ms. The training step moves to ${RAIL.step.total_ms} ms.`,
      L4: `The ${RAIL.step.total_ms} ms step is ${stepIncrease(RAIL.step)} over the healthy ${healthyStep}. Step time and tokens/sec drop because the rank waits on the faulted rail. GPU clocks on this snapshot stay at the healthy baseline.`,
    },
    proof: {
      L0: L0_PROOF,
      L1: {
        ...L1_SMI_PROOF,
        lookFor: `Look for healthy ${HEALTHY_TEMP_TEXT}, ${HEALTHY_POWER_TEXT}, ${FULL_CLOCK} MHz and mask 0x0 while the rail is under test.`,
      },
      L2: {
        ...L2_PROOF,
        output: RAIL.topology,
        lookFor:
          `Look for GPU 3 ↔ NIC 3 = ${RAIL_LINK} in both the GPU3 row and the NIC3 row. Every other matched pair in this lab server still reads PIX. ${RAIL.expected.next_action}`,
      },
      L3: {
        ...L3_PROOF,
        lookFor:
          'This test stays inside one compute node and uses NVLink, so it still looks healthy. That result only clears the NVLink path. The topology matrix in L2 is what points to the rail. Run the same test across two compute nodes to measure the rail itself.',
      },
      L4: {
        ...L4_PROOF,
        output: trainLog('15:02', 2410, RAIL.step, 'healthy'),
        lookFor: `Look for a ${RAIL.step.total_ms} ms step with healthy GPU clocks.`,
      },
    },
    layerEvidence: RAIL.layers,
  },
  {
    id: 'brake',
    label: `PWR_BRK# ${shortMask(brake.mask)}`,
    stepReadout: `${POWER_BRAKE.step.total_ms} ms ${stepIncrease(POWER_BRAKE.step)} STEP`,
    verdict: 'CHECK PSU REDUNDANCY / PDB / BMC SEL',
    statuses: {
      L0: 'IMPACTED',
      L1: 'FAULT ORIGIN',
      L2: 'NOMINAL',
      L3: 'IMPACTED',
      L4: 'IMPACTED',
    },
    telemetry: {
      L0: `Hardware cuts the core clock to ${brake.clocks_sm_mhz} MHz`,
      L1: readingText(brake),
      L2: 'No link change expected',
      L3: `${stepSum(POWER_BRAKE.step)} · every rank slows together`,
      L4: `${POWER_BRAKE.step.total_ms} ms step · ${stepIncrease(POWER_BRAKE.step)} until the power path recovers`,
    },
    ripple: {
      L0: `PWR_BRK# is a signal from the system to the GPU. When it is asserted, the hardware cuts the core clock by a factor of 2 or more. In this sample the SM clock drops from ${FULL_CLOCK} MHz to ${brake.clocks_sm_mhz} MHz, which lowers the power the tray draws.`,
      L1: `Two or more failed PSUs or a facility feed event can assert the brake. nvidia-smi shows ${readingText(brake)}. The mask holds two flags: HW Slowdown (0x08) and HW Power Brake (0x80), which NVIDIA documents as active together. Check the BMC System Event Log for PSU dropout, OCP or rail droop.`,
      L2: 'The brake acts on GPU clocks, so NV18 and PIX should keep their healthy readings. If a link also changes, treat it as a second fault.',
      L3: `Every GPU on the tray slows together. Compute stretches from ${HEALTHY.step.compute_ms} ms to ${POWER_BRAKE.step.compute_ms} ms on each rank, and any other compute node in the job waits at the All-Reduce barrier.`,
      L4: `The training step grows from ${healthyStep} to ${POWER_BRAKE.step.total_ms} ms. The job keeps running, with each step taking ${timesSlower(POWER_BRAKE.step)} as long, until the power path recovers and the brake releases.`,
    },
    proof: {
      L0: {
        ...L0_PROOF,
        lookFor: `Confirm all 18 NVLink lanes stay active while SM clocks sit near ${brake.clocks_sm_mhz} MHz.`,
      },
      L1: {
        ...L1_SMI_PROOF,
        output: smiOutput(NODE_READINGS.brake),
        lookFor: `Look for mask ${shortMask(brake.mask)} on all eight GPUs. Then run ipmitool sel list and check for PSU dropout, OCP or rail droop at the same time.`,
      },
      L2: {
        ...L2_PROOF,
        lookFor: 'Verify NV18 and PIX still match the healthy matrix.',
      },
      L3: {
        command: L3_RANK_COMMAND,
        output: rankLog(POWER_BRAKE.step),
        lookFor:
          'Example job log. Look for every rank on the tray slowing by the same large amount.',
      },
      L4: {
        ...L4_PROOF,
        output: trainLog('14:52', 2550, POWER_BRAKE.step, 'brake'),
        lookFor: `Look for the step jumping to ${POWER_BRAKE.step.total_ms} ms, then returning to ${healthyStep} after recovery.`,
      },
    },
    layerEvidence: POWER_BRAKE.layers,
  },
]

export function layerById(id: StackLayerId): StackLayer {
  return STACK_LAYERS.find((layer) => layer.id === id) ?? STACK_LAYERS[0]
}

export function scenarioById(id: TraceScenarioId): TraceScenario {
  return TRACE_SCENARIOS.find((scenario) => scenario.id === id) ?? TRACE_SCENARIOS[0]
}
