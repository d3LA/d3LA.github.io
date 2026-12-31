import {
  FACTS,
  FULL_CLOCK,
  HEALTHY,
  HOT_GPU,
  NODE_READINGS,
  POWER_BRAKE,
  POWER_CAP,
  RAIL_LINK,
  SITE_VALUES,
  THERMAL,
  clockDrop,
  cubeLawClock,
  powerText,
  shortMask,
  smiValues,
} from './faults'
import type { StackLayer } from './layers'

export type NoteCallout = {
  title: string
  body: string
  tone?: 'thermal' | 'rma'
}

export type NoteFormula = {
  title: string
  lines: string[]
}

export type NoteSection = {
  heading?: string
  paragraphs?: string[]
  bullets?: string[]
  steps?: string[]
  code?: string
  formula?: NoteFormula
  calloutTitle?: string
  callout?: NoteCallout[]
  visual?: string | string[]
}

export type Note = {
  slug: string
  day: string
  title: string
  summary: string
  layers: StackLayer[]
  sections: NoteSection[]
  footnote?: string
}

export const TOPO_MATRIX = `$ nvidia-smi topo -m\n${HEALTHY.topology.trimEnd()}`

const hot = THERMAL.reading
const cap = POWER_CAP.reading
const brake = POWER_BRAKE.reading
const healthyGpu = NODE_READINGS.healthy[HOT_GPU]
const limitW = FACTS.max_power_limit_w.value
const maxTemp = FACTS.max_operating_temp_c.value
const computeMs = HEALTHY.step.compute_ms

function powerCut(watts: number): string {
  return `${Math.round((1 - watts / limitW) * 100)}%`
}

// Append Day 3, Day 4, ... here. Keep slug stable once published.
export const notes: Note[] = [
  {
    slug: 'reading-nvidia-smi-topo-m',
    day: 'Day 1',
    title: 'Reading nvidia-smi topo -m Like a Data Center Engineer',
    summary:
      'How to read NV18, PIX, PXB, NODE and SYS on an 8-GPU H100/H200 host and find which network cards are close enough to each GPU for GPUDirect RDMA.',
    layers: ['Node & Hardware', 'Fabric & Networking'],
    footnote:
      '¹ UPI (Ultra Path Interconnect) and xGMI (External Global Memory Interconnect) are high-speed, point-to-point chip interconnects developed by Intel and AMD, respectively, to link processors together in multi-socket servers.',
    sections: [
      {
        paragraphs: [
          'nvidia-smi topo -m prints the full connection matrix between every GPU and NIC inside an 8-GPU H100/H200 SXM5 (Server PCI Express Module, 5th generation) host. It shows whether those devices communicate over NVLink or PCIe pathways.',
          'A connection entry is the box where a row and column meet, representing the physical signal path between those two devices. NV18 means that pair uses NVLink. PIX, NODE and SYS mean the pair uses PCIe with a different hop count.',
          'In this Day 1 lab server, a healthy tray shows GPU0 through GPU7 as NV18 to every other GPU and GPU i to NIC i as PIX. Same-socket GPU to a non-matching NIC is NODE. Cross-socket GPU to NIC is SYS.',
        ],
        code: TOPO_MATRIX,
        callout: [
          {
            title: 'Compute Node vs. NUMA Node',
            body: 'A compute node (host/server/tray) is one full physical 8-GPU server. A NUMA node is one CPU socket plus its local RAM and PCIe lanes inside that server. In this lab server, NUMA 0 is CPU Socket 0 for GPUs 0–3 and NICs 0–3, and NUMA 1 is CPU Socket 1 for GPUs 4–7 and NICs 4–7.',
          },
          {
            title: 'H100 SXM5 vs. H200 SXM5',
            body: 'H100 SXM5 and H200 SXM5 share the Hopper (GH100) compute die, 700 W TDP and 4× NVSwitch 900 GB/s (NV18) fabric, so H200 is a drop-in tray upgrade. H100 SXM5 has 80 GB HBM3 at 3.35 TB/s. H200 SXM5 has 141 GB HBM3e (+76% capacity) at 4.8 TB/s (+43% bandwidth), which helps memory-bandwidth-bound LLM inference without changing rack power or cooling.',
          },
        ],
      },
      {
        heading: 'NV18: The Fastest Path (GPU ↔ GPU via NVSwitch)',
        paragraphs: [
          'Inside a compute node, GPU-to-GPU traffic uses NVLinks wired into the 4× NVSwitches on the HGX baseboard. The math is 18 NVLinks × 50 GB/s bidirectional = 900 GB/s per GPU.',
          'GPU 0 sits on CPU Socket 0 / NUMA 0 and GPU 7 sits on CPU Socket 1 / NUMA 1. Traffic between them still rides the NVSwitch mesh at 900 GB/s without touching PCIe or either CPU.',
          'A failed NVLink does not turn one GPU pair into SYS. The NVIDIA Fabric Manager guide describes three cases on an HGX H100:',
        ],
        bullets: [
          'One NVLink fails: nvidia-smi nvlink -s shows that link as inactive. The guide does not say what nvidia-smi topo -m prints, so check the links directly.',
          'An NVSwitch is unavailable: the GPUs cannot join the NVLink fabric and new CUDA jobs fail to start.',
          'A fatal link error hits during a job: jobs on that GPU are aborted and the GPU might report Xid 74 and Xid 45. Reset the GPUs in that job. If the error comes back, reboot or power cycle the server.',
        ],
        visual: [
          'hgx-nvswitch-900gbps',
          'gpu0-gpu7-bypass',
          'nvlink-failure',
        ],
      },
      {
        heading: 'PIX, NODE and SYS: Intra-NUMA, Inter-NUMA and Why NCCL Cares',
        paragraphs: [
          'PIX is the intra-NUMA direct rail. In this lab server, GPU 0 and NIC 0 share a PCIe Gen5 switch, so GPUDirect RDMA can move data from HBM onto 400 Gb/s InfiniBand or RoCE without going through the CPU.',
          'PXB crosses more than one PCIe bridge but stays off the CPU. It is the normal reading for a GPU\'s own NIC on a DGX H100.',
          'NODE is an intra-NUMA misaligned pair. GPU 0 and NIC 1 sit on the same CPU socket on different rails, so traffic goes through the CPU PCIe host bridges. That is expected for non-matching pairs.',
          'SYS is the inter-NUMA cross-socket path. Traffic crosses from CPU Socket 0 to CPU Socket 1 over UPI or xGMI¹, which adds latency and costs bandwidth. GPU 0 to NIC 4 reading SYS is normal.',
          'In this lab server, GPU 3 to NIC 3 reading anything except PIX is a triage FAIL. On servers that connect GPUs and NICs through PCIe switches, such as the HGX H100 and DGX H100, a GPU passes when at least one NIC is PIX or PXB to it, whatever the NIC number. On the DGX H100 in NVIDIA\'s [DGX BasePOD guide](https://docs.nvidia.com/dgx-basepod/deployment-guide-dgx-basepod/latest/nvlink.html), GPU 3 is PXB to NIC 5 and NODE to NIC 3 (documented).',
          `NCCL moves tensors inside a compute node over NVLink and NVSwitch and across compute nodes over InfiniBand or RoCE NICs using GPUDirect RDMA. If the card for NIC 3 is plugged into another slot on the same CPU, away from the PCIe switch GPU 3 uses, the pair reads ${RAIL_LINK} and multi-node traffic for GPU 3 goes through the PCIe host bridges of CPU 0.`,
          'The label describes which switches and CPUs sit between two devices. It does not measure how well the link works. A slow link should still read PIX, and a dead link should remove the NIC from the matrix. Both are inferred from the NVIDIA label definitions. A changed label on a matched pair points to a card in another slot.',
        ],
        visual: 'nccl-two-node-rail',
      },
      {
        heading: 'Floor & Bridge-Call Triage',
        steps: [
          'Check nvidia-smi topo -m against the healthy baseline for that server model: all-to-all NV18 for GPUs and at least one PIX or PXB NIC for every GPU.',
          'Isolate the affected GPU/NIC pair and run targeted health queries (nvidia-smi -q, PCIe link width and speed and NIC link status). A slow link should keep its PIX label, so the matrix alone does not clear it.',
          'If a NIC is missing from the list, check whether lspci still sees the card. If it doesn\'t, or if every NIC is listed and a GPU has none at PIX or PXB, drain the compute node. Compare the matrix with a healthy copy from the same server, because a card can still be near the wrong GPU. Attach the matrix output to the ticket before changing NCCL config.',
        ],
      },
    ],
  },
  {
    slug: 'thermal-slowdown-vs-power-cap-vs-pwr-brk',
    day: 'Day 2',
    title:
      'Thermal Slowdown vs. Rack Power Cap vs. PWR_BRK#: Reading a Straggler Event From Silicon to Tokens',
    summary:
      'How a physical floor fault turns into a distributed training straggler and how nvidia-smi telemetry separates thermal throttling, software power caps and hardware power brakes before anyone RMAs a healthy GPU.',
    layers: ['Silicon & Package', 'Node & Hardware'],
    footnote:
      '¹ Acronyms: CPLD (Complex Programmable Logic Device), OCP (Over-Current Protection), VRM (Voltage Regulator Module), PDB (Power Distribution Board), TIM (Thermal Interface Material) and CDU (Coolant Distribution Unit).',
    sections: [
      {
        paragraphs: [
          'In distributed training, training step time is the primary health metric ML engineers watch. One training step covers the forward pass, gradient computation in the backward pass, gradient synchronization across all GPUs via All-Reduce (the collective communication step where every GPU exchanges and averages its computed gradients with all other GPUs so every rank updates to the same weights before starting the next step) and the weight update.',
          `Every rank has to reach the All-Reduce sync barrier before the next step starts. In this lab example, all eight GPUs on an H100/H200 compute node run healthy at ${FULL_CLOCK} MHz, compute finishes in ${computeMs} ms and All-Reduce sync takes ${HEALTHY.step.sync_ms} ms for an ${HEALTHY.step.total_ms} ms step. If one GPU throttles by ${clockDrop(hot)} to ${hot.clocks_sm_mhz} MHz, its compute stretches to ${THERMAL.step.compute_ms} ms, leaving the other seven healthy GPUs idle for ${THERMAL.step.wait_ms} ms at the barrier and pushing the whole step to ${THERMAL.step.total_ms} ms.`,
          'At cluster scale, one throttled GPU can stall 1,000+ healthy GPUs at that same sync barrier. A fan, thermal interface or PSU issue on the data center floor surfaces directly as a step-time regression at the training layer.',
        ],
        visual: 'straggler-step-timeline',
      },
      {
        heading: 'Reading nvidia-smi During a Straggler Event',
        paragraphs: [
          'When an ML engineer pages operations about a slow rank, nvidia-smi separates the three throttle states in a few seconds by comparing temperature, power draw against the active limit, SM clock and the throttle bitmask (clocks_throttle_reasons.active).',
          `Query GPU 7 for this tray. FAN 6 sits on the front-right intake wall above the GPU 3 to GPU 7 lane. When FAN 6 stalls, upstream GPU 3 still runs warm at ${SITE_VALUES.upstreamTempC} °C and ${FULL_CLOCK} MHz, while downstream GPU 7 breathes pre-heated exhaust and passes its ${maxTemp} °C maximum operating temperature first.`,
        ],
        code: `$ nvidia-smi -i 7 --query-gpu=timestamp,index,temperature.gpu,power.draw,power.limit,clocks.current.sm,clocks_throttle_reasons.active --format=csv
# Healthy baseline (P0)
timestamp, index, temperature.gpu, power.draw [W], power.limit [W], clocks.current.sm [MHz], clocks_throttle_reasons.active
2026/12/27 14:10:00.112, 7, ${smiValues(healthyGpu)}

# Snapshot A: 14:28 SW Thermal Slowdown
2026/12/27 14:28:00.104, 7, ${smiValues(hot)}

# Snapshot B: 14:48 SW Power Cap (Rack / Fleet Power Manager)
2026/12/27 14:48:00.098, 7, ${smiValues(cap)}

# Hardware Power Brake (PWR_BRK#)
2026/12/27 14:52:14.003, 7, ${smiValues(brake)}`,
        bullets: [
          `THERMAL_SLOWDOWN (${shortMask(hot.mask)}): The GPU passes its maximum operating temperature (${hot.temperature_gpu_c} °C against ${maxTemp} °C), software lowers the SM clock to ${hot.clocks_sm_mhz} MHz and power falls to ${powerText(hot)}. This points to cooling or airflow before a bad GPU. NVIDIA sets the same flag when the GPU memory passes its own limit, so check both temperatures. HW Thermal Slowdown (0x40) is the harder stop. It always arrives with HW Slowdown (0x08) and cuts the clock by half or more.`,
          `SW_POWER_CAP (${shortMask(cap.mask)}): Silicon stays cool (${cap.temperature_gpu_c} °C), power hugs a lowered limit (${powerText(cap)}) and clocks trim uniformly across all eight GPUs (${cap.clocks_sm_mhz} MHz). Check Fleet Power Manager, Redfish PowerLimit, Slurm nvidia-smi -pl or PSU/PDB shelf policy.`,
          `HW_POWER_BRAKE (${shortMask(brake.mask)}): The system asserts the PWR_BRK# pin on the GPUs and the hardware cuts the clock (${brake.clocks_sm_mhz} MHz, ${powerText(brake)}). The mask holds two flags, HW Slowdown (0x08) and HW Power Brake (0x80), which are active together. Look for two or more failed PSUs or a facility feed event. Check PSU redundancy, PDB¹ rails and the BMC System Event Log (SEL) for Over-Current Protection (OCP)¹ or rail droop.`,
        ],
        visual: 'hgx-tray-throttle-sim',
      },
      {
        heading: 'The Physics: Dynamic Power Scaling and the PWR_BRK# Timing Window',
        paragraphs: [
          'Dynamic switching power in CMOS silicon follows P = C · V² · f, where C is switching capacitance, V is supply voltage and f is clock frequency. Because lower clock speeds also allow the voltage regulator (VRM)¹ to step down supply voltage (V ∝ f over the operating range), dynamic power scales roughly with the cube of frequency (P ∝ f³).',
          `That cube-law relationship is why a power cap costs less speed than it saves in power. For a ${powerCut(cap.power_limit_w)} cut (${limitW} W down to ${cap.power_limit_w} W) the rule estimates about ${cubeLawClock(cap.power_limit_w)} MHz. It is a best case, because memory and leakage power do not fall with the clock. This lab sample uses ${cap.clocks_sm_mhz} MHz, a ${clockDrop(cap)} drop. Applying the cap evenly across all eight GPUs avoids creating a single straggler.`,
          'The hardware power brake works on a much shorter timescale. As an example, one 2,000 W server PSU specification holds its output for 10 ms after input power is lost, at up to 70% load. Software that polls once a second or once a minute is too slow for that window. The PCIe standard gives an add-in card 10 µs to cut its power once the brake signal is asserted. No public figure was found for an SXM GPU. Sources are in the evidence table under the tray simulator when the power brake is selected.',
        ],
        formula: {
          title: 'Clock slowdown from the SM clock drop',
          lines: [
            'slowdown % = (baseline_clock - min_sm_clock) / baseline_clock × 100',
            `${FULL_CLOCK} MHz → ${hot.clocks_sm_mhz} MHz = ${clockDrop(hot)} thermal straggler tax. One GPU stalls seven healthy GPUs.`,
            `${FULL_CLOCK} MHz → ${cap.clocks_sm_mhz} MHz = ${clockDrop(cap)} uniform power-cap tax. All eight GPUs stay balanced.`,
          ],
        },
      },
      {
        heading: 'Floor Split and Worked Triage Case',
        paragraphs: [
          'Once nvidia-smi isolates the throttle state, physical inspection depends on the cooling architecture:',
        ],
        bullets: [
          'Air-cooled H100/H200 trays: Verify fan tachometers, front intake airflow, rack blanking panels, thermal interface material (TIM)¹ and heatsink seating for a thermal flag. Trace the PSU, PDB¹ and VRM¹ power path for a power brake.',
          'Liquid-cooled GB200/GB300/VR200 trays: Check inlet/outlet delta-T, cold-plate temperature sensors, quick-disconnect seating, Coolant Distribution Unit (CDU)¹ flow and leak rope status for thermal throttling. Check supply voltage from the PDB to the compute boards for power faults.',
        ],
        calloutTitle: 'Worked Case: Same Node, Two Different Drains',
        callout: [
          {
            title: 'GPU 7 · DRAIN_THERMAL',
            tone: 'thermal',
            body: `${hot.temperature_gpu_c} °C · ${powerText(hot)} · SW Thermal Slowdown active. FAN 6 stalled and starved the right-hand lane, so GPU 7 passed its maximum operating temperature while power fell well below ${limitW} W. Keep the compute node drained for a fan module swap and thermal validation before considering an RMA.`,
          },
          {
            title: 'GPU 5 · DRAIN_RMA',
            tone: 'rma',
            body: '61 °C · 658 / 700 W · 3 volatile / 12 aggregate uncorrectable ECC errors and Remapping Failure Occurred: Yes. Thermals and power looked healthy, while HBM spare rows were already exhausted. A row remapping failure requires a GPU replacement on both air-cooled and liquid-cooled floors.',
          },
        ],
      },
    ],
  },
]
