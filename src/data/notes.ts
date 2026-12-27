export type NoteSection = {
  heading?: string
  paragraphs?: string[]
  bullets?: string[]
  code?: string
}

export type Note = {
  slug: string
  day: string
  title: string
  summary: string
  sections: NoteSection[]
}

// Append Day 3, Day 4, ... here. Keep slug stable once published.
export const notes: Note[] = [
  {
    slug: 'reading-nvidia-smi-topo-m',
    day: 'Day 1',
    title: 'Reading nvidia-smi topo -m Like a Data Center Engineer',
    summary:
      'NV18 vs PIX vs SYS, and why physical rail alignment decides whether GPUDirect RDMA stays on the fast path.',
    sections: [
      {
        paragraphs: [
          'nvidia-smi topo -m prints the intra-node matrix: every GPU against every other GPU and every NIC. The cell is not a pretty label. It is the path the packets will actually take.',
          'On an 8-GPU H100/H200 SXM host the healthy picture is boring on purpose. GPU-to-GPU is NV18 all-to-all. GPU i to NIC i is PIX. Same-socket GPU to a non-local NIC is NODE. Cross-socket GPU to NIC is SYS.',
        ],
      },
      {
        heading: 'NV18 — the NVSwitch mesh',
        paragraphs: [
          'NV18 means the pair is bonded across 18 NVLinks through the 4x NVSwitch fabric, about 900 GB/s. That path bypasses PCIe and the CPUs even when GPU 0 on NUMA 0 talks to GPU 7 on NUMA 1. If a GPU-to-GPU cell falls from NV18 to SYS, the mesh is broken and NCCL will hairpin over UPI.',
        ],
      },
      {
        heading: 'PIX — rail-aligned GPUDirect RDMA',
        paragraphs: [
          'PIX means at most one PCIe bridge. On this HGX layout that is the rail: GPU i shares a PCIe Gen5 switch with ConnectX-7 NIC i (mlx5_i) and can DMA HBM onto 400 Gb/s InfiniBand without crossing the CPU.',
          'A healthy 8-rail node is 1:1. NODE from GPU 0 to NIC 1 is expected. SYS from GPU 0–3 to NIC 4–7 is expected. SYS, NODE, or PHB on the primary pair GPU i ↔ NIC i is a triage FAIL.',
        ],
      },
      {
        heading: 'SYS — the cross-NUMA penalty',
        paragraphs: [
          'SYS traverses PCIe and the SMP interconnect between NUMA nodes. When a primary rail drops from PIX to SYS, NCCL/IB traffic leaves the local switch, crosses UPI, and GPUDirect RDMA often falls off the fast path. All-reduce tails spike even though nvidia-smi still shows the GPU as present.',
        ],
        code: `GPU0  PIX   NIC0     rail aligned, GPUDirect stays local
GPU0  NODE  NIC1     same socket, extra host-bridge hop
GPU0  SYS   NIC4     crosses NUMA 0 → NUMA 1 over UPI
GPU3  SYS   NIC3     broken rail — drain topology FAIL`,
      },
      {
        heading: 'What to do on the bridge',
        bullets: [
          'Confirm NV18 all-to-all before blaming the job.',
          'Confirm GPU i is PIX to NIC i on every rail.',
          'Treat a primary-rail SYS as a physical or firmware topology fault, not an NCCL tuning problem.',
          'Keep the matrix with the ticket. The picture is the evidence.',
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
