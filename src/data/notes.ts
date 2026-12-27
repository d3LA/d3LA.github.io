export type NoteCallout = {
  title: string
  body: string
}

export type NoteSection = {
  heading?: string
  paragraphs?: string[]
  bullets?: string[]
  steps?: string[]
  code?: string
  callout?: NoteCallout[]
  visual?: string | string[]
}

export type Note = {
  slug: string
  day: string
  title: string
  summary: string
  sections: NoteSection[]
  footnote?: string
}

const TOPO_MATRIX = `        GPU0   GPU1   GPU2   GPU3   GPU4   GPU5   GPU6   GPU7   NIC0   NIC1   NIC2   NIC3   NIC4   NIC5   NIC6   NIC7        CPU Affinity  NUMA Affinity
GPU0       X   NV18   NV18   NV18   NV18   NV18   NV18   NV18    PIX   NODE   NODE   NODE    SYS    SYS    SYS    SYS        0-55,112-167              0
GPU1    NV18      X   NV18   NV18   NV18   NV18   NV18   NV18   NODE    PIX   NODE   NODE    SYS    SYS    SYS    SYS        0-55,112-167              0
GPU2    NV18   NV18      X   NV18   NV18   NV18   NV18   NV18   NODE   NODE    PIX   NODE    SYS    SYS    SYS    SYS        0-55,112-167              0
GPU3    NV18   NV18   NV18      X   NV18   NV18   NV18   NV18   NODE   NODE   NODE    PIX    SYS    SYS    SYS    SYS        0-55,112-167              0
GPU4    NV18   NV18   NV18   NV18      X   NV18   NV18   NV18    SYS    SYS    SYS    SYS    PIX   NODE   NODE   NODE      56-111,168-223              1
GPU5    NV18   NV18   NV18   NV18   NV18      X   NV18   NV18    SYS    SYS    SYS    SYS   NODE    PIX   NODE   NODE      56-111,168-223              1
GPU6    NV18   NV18   NV18   NV18   NV18   NV18      X   NV18    SYS    SYS    SYS    SYS   NODE   NODE    PIX   NODE      56-111,168-223              1
GPU7    NV18   NV18   NV18   NV18   NV18   NV18   NV18      X    SYS    SYS    SYS    SYS   NODE   NODE   NODE    PIX      56-111,168-223              1
NIC0     PIX   NODE   NODE   NODE    SYS    SYS    SYS    SYS      X   NODE   NODE   NODE    SYS    SYS    SYS    SYS        0-55,112-167              0
NIC1    NODE    PIX   NODE   NODE    SYS    SYS    SYS    SYS   NODE      X   NODE   NODE    SYS    SYS    SYS    SYS        0-55,112-167              0
NIC2    NODE   NODE    PIX   NODE    SYS    SYS    SYS    SYS   NODE   NODE      X   NODE    SYS    SYS    SYS    SYS        0-55,112-167              0
NIC3    NODE   NODE   NODE    PIX    SYS    SYS    SYS    SYS   NODE   NODE   NODE      X    SYS    SYS    SYS    SYS        0-55,112-167              0
NIC4     SYS    SYS    SYS    SYS    PIX   NODE   NODE   NODE    SYS    SYS    SYS    SYS      X   NODE   NODE   NODE      56-111,168-223              1
NIC5     SYS    SYS    SYS    SYS   NODE    PIX   NODE   NODE    SYS    SYS    SYS    SYS   NODE      X   NODE   NODE      56-111,168-223              1
NIC6     SYS    SYS    SYS    SYS   NODE   NODE    PIX   NODE    SYS    SYS    SYS    SYS   NODE   NODE      X   NODE      56-111,168-223              1
NIC7     SYS    SYS    SYS    SYS   NODE   NODE   NODE    PIX    SYS    SYS    SYS    SYS   NODE   NODE   NODE      X      56-111,168-223              1

Legend:
  X    = Self
  SYS  = Connection traversing PCIe as well as the SMP interconnect between NUMA nodes (e.g. UPI/xGMI)
  NODE = Connection traversing PCIe as well as the interconnect between PCIe Host Bridges within a NUMA node
  PIX  = Connection traversing at most a single PCIe bridge
  NV#  = Connection traversing a bonded set of # NVLinks`

// Append Day 3, Day 4, ... here. Keep slug stable once published.
export const notes: Note[] = [
  {
    slug: 'reading-nvidia-smi-topo-m',
    day: 'Day 1',
    title: 'Reading nvidia-smi topo -m Like a Data Center Engineer',
    summary:
      'How to read NV18, PIX, NODE and SYS on an 8-GPU H100/H200 host and why GPU i to NIC i has to stay PIX for GPUDirect RDMA.',
    footnote:
      '¹ UPI (Ultra Path Interconnect) and xGMI (External Global Memory Interconnect) are high-speed, point-to-point chip interconnects developed by Intel and AMD, respectively, to link processors together in multi-socket servers.',
    sections: [
      {
        paragraphs: [
          'nvidia-smi topo -m prints the full connection matrix between every GPU and NIC inside an 8-GPU H100/H200 SXM5 (Server PCI Express Module, 5th generation) host. It shows whether those devices communicate over NVLink or PCIe pathways.',
          'A connection entry is the box where a row and column meet, representing the physical signal path between those two devices. NV18 means that pair uses NVLink. PIX, NODE and SYS mean the pair uses PCIe with a different hop count.',
          'On a healthy tray, GPU0 through GPU7 are NV18 to every other GPU and GPU i to NIC i is PIX. Same-socket GPU to a non-matching NIC is NODE. Cross-socket GPU to NIC is SYS.',
        ],
        code: TOPO_MATRIX,
        callout: [
          {
            title: 'Compute Node vs. NUMA Node',
            body: 'A compute node (host/server/tray) is one full physical 8-GPU server. A NUMA node is one CPU socket plus its local RAM and PCIe lanes inside that server. NUMA 0 is CPU Socket 0 for GPUs 0–3 and NICs 0–3, and NUMA 1 is CPU Socket 1 for GPUs 4–7 and NICs 4–7.',
          },
          {
            title: 'H100 SXM5 vs. H200 SXM5',
            body: 'H100 SXM5 and H200 SXM5 share the Hopper (GH100) compute die, 700 W TDP, 4× NVSwitch 900 GB/s (NV18) fabric and the same nvidia-smi topo -m matrix, so H200 is a drop-in tray upgrade. H100 SXM5 has 80 GB HBM3 at 3.35 TB/s. H200 SXM5 has 141 GB HBM3e (+76% capacity) at 4.8 TB/s (+43% bandwidth), which helps memory-bandwidth-bound LLM inference without changing rack power or cooling.',
          },
        ],
      },
      {
        heading: 'NV18: The Fastest Path (GPU ↔ GPU via NVSwitch)',
        paragraphs: [
          'Inside a compute node, GPU-to-GPU traffic uses NVLinks wired into the 4× NVSwitches on the HGX baseboard. The math is 18 NVLinks × 50 GB/s bidirectional = 900 GB/s per GPU.',
          'GPU 0 sits on CPU Socket 0 / NUMA 0 and GPU 7 sits on CPU Socket 1 / NUMA 1. Traffic between them still rides the NVSwitch mesh at 900 GB/s without touching PCIe or either CPU.',
          'If an NVLink or NVSwitch fails, that connection entry drops from NV18 to a slower path such as PCIe/SYS or to fewer links such as NV12. All-Reduce on that node then slows down.',
        ],
        visual: [
          'hgx-nvswitch-900gbps',
          'gpu0-gpu7-bypass',
          'nv18-vs-sys-fallback',
        ],
      },
      {
        heading: 'PIX, NODE and SYS: Intra-NUMA, Inter-NUMA and Why NCCL Cares',
        paragraphs: [
          'PIX is the intra-NUMA direct rail. GPU 0 and NIC 0 share a PCIe Gen5 switch, so GPUDirect RDMA can move data from HBM onto 400 Gb/s InfiniBand or RoCE without going through the CPU.',
          'NODE is an intra-NUMA misaligned pair. GPU 0 and NIC 1 sit on the same CPU socket on different rails, so traffic goes through the CPU PCIe host bridges. That is expected for non-matching pairs.',
          'SYS is the inter-NUMA cross-socket path. Traffic crosses from CPU Socket 0 to CPU Socket 1 over UPI or xGMI¹, which adds latency and costs bandwidth. GPU 0 to NIC 4 reading SYS is normal, and GPU 3 to NIC 3 reading SYS is a triage FAIL.',
          'NCCL moves tensors inside a compute node over NVLink and NVSwitch and across compute nodes over InfiniBand or RoCE NICs using GPUDirect RDMA. If GPU 3 ↔ NIC 3 drops from PIX to SYS, multi-node NCCL leaves the direct PCIe path and goes through the CPU and UPI.',
          'NCCL uses the PCIe path the hardware provides, so a SYS reading on that primary pair is a topology fault. Check the rail before changing NCCL config.',
        ],
        visual: 'nccl-two-node-rail',
      },
      {
        heading: 'Floor & Bridge-Call Triage',
        steps: [
          'Check nvidia-smi topo -m against the expected baseline: all-to-all NV18 for GPUs and 1:1 PIX for GPU i ↔ NIC i.',
          'Isolate the affected GPU/NIC pair and run targeted health queries (nvidia-smi -q, PCIe link width and speed and NIC link status) to find why the path degraded.',
          'If a primary rail reads SYS, trace that rail’s physical PCIe path: riser/slot seating, PCIe switch, BIOS ACS setting or cable re-seat. Attach the matrix output to the ticket before changing NCCL config.',
        ],
      },
    ],
  },
  {
    slug: 'thermal-slowdown-vs-power-cap-vs-pwr-brk',
    day: 'Day 2',
    title:
      'Thermal Slowdown vs Rack Power Cap vs PWR_BRK#: The 3-Second Giveaway on a Bridge Call',
    summary:
      'Three clamps, three signatures. Temperature, power, clock, and the throttle mask tell you which one hit before anyone RMAs a healthy GPU.',
    sections: [
      {
        paragraphs: [
          'On a training job the useful question is not “did clocks drop?” It is “which clamp dropped them?” Thermal slowdown, a software rack power cap, and a hardware PWR_BRK# brake look similar in a dashboard tile and completely different in nvidia-smi.',
        ],
      },
      {
        heading: 'The 3-second read',
        bullets: [
          'THERMAL_SLOWDOWN (mask 0x60): GPU is hot, power falls well below the 700 W limit, SM clock drops. Example: 88 °C, 488/700 W, 1395 MHz. This is cooling or airflow. Do not RMA the GPU until the air-cooled or liquid-cooled checks fail.',
          'SW_POWER_CAP (mask 0x04): silicon stays cool, power hugs a reduced limit, clocks trim together. Example: 55 °C, 498/500 W, 1605 MHz. Check Fleet Power Manager / Redfish PowerLimit, Slurm nvidia-smi -pl, and PSU/PDB shelf policy.',
          'HW_POWER_BRAKE (mask 0x80): CPLD asserts PWR_BRK# in under 100 µs, bypassing Linux, and clocks slam down so surviving PSUs do not hit OCP. Check PSU redundancy, PDB rails, and BMC SEL for OCP or rail droop.',
        ],
      },
      {
        heading: 'Why the straggler tax matters',
        paragraphs: [
          'A distributed step waits on the slowest rank. Thermal slowdown on one GPU leaves the other seven sitting in All-Reduce wait. A software power cap slows all eight together, so the step is longer but there is no single straggler. Hardware power brake is a node-survival event, not a job-tuning event.',
        ],
        code: `slowdown % = (baseline_clock - min_sm_clock) / baseline_clock * 100
1980 MHz → 1395 MHz  ≈ 29.55% thermal straggler tax
1980 MHz → 1605 MHz  ≈ 18.94% uniform power-cap tax`,
      },
      {
        heading: 'Floor split',
        paragraphs: [
          'Air-cooled H100/H200: fans, intake, blanking panels, TIM and heatsink seating. Liquid-cooled GB200/GB300/VR200: inlet/outlet delta-T, cold-plate sensors, quick-disconnect seating, CDU flow, leak rope. A remap failure stays a GPU RMA on either floor.',
        ],
      },
    ],
  },
]
