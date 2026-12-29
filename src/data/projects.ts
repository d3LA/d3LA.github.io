export type Project = {
  id: string
  title: string
  summary: string
  href?: string
  /** A page on this site where a visitor can use the project. */
  tryPath?: string
  featured?: boolean
  tags: string[]
  modules?: { name: string; detail: string }[]
}

export const projects: Project[] = [
  {
    id: 'gpu-node-triage-kit',
    title: 'gpu-node-triage-kit',
    featured: true,
    href: 'https://github.com/d3LA/gpu-node-triage-kit',
    tryPath: '/try',
    summary:
      'Open-source Python CLI and runbooks for AI cluster diagnostics. Turns nvidia-smi dumps and 1-minute throttle telemetry into an on-call keep / watch / drain decision.',
    tags: ['Python', 'GPU triage', 'H100/H200', 'Runbooks'],
    modules: [
      {
        name: 'Module 01 · 8-GPU H100 Node Triage',
        detail:
          'nvidia-smi + topo -m analysis, thermal slowdown and HBM3 ECC row-remapping failure triage.',
      },
      {
        name: 'Module 02 · Power & Thermal Throttling',
        detail:
          'gpu-triage throttle reads one-minute telemetry and separates a power cap, thermal slowdown, power brake and two slowdowns with no named cause. Air-cooled H100/H200 and liquid-cooled GB200/GB300 triage steps.',
      },
      {
        name: 'Fault library',
        detail:
          'Each fault is defined once with a source or label on every number. CI generates the sample output and checks it against documented NVIDIA behavior. This site reads the same file.',
      },
    ],
  },
  {
    id: 'systems-3d',
    title: 'AI systems in 3D',
    href: '/systems',
    summary:
      'Interactive models built from public documents: a rack with 72 GPUs, a data hall with 3,456 and a data center with 110,592. Follow a token, a training step or a watt, or break a part and see what keeps running.',
    tags: ['NVL72', 'Data center', 'WebGL'],
  },
  {
    id: 'learn-visualizers',
    title: 'Interactive Learn visualizers',
    href: '/learn',
    summary:
      'Public educational maps of NVLink versus PCIe topology, plus thermal slowdown, rack power caps, PWR_BRK# and field scenarios where you make the call.',
    tags: ['Learn', 'Topology', 'Throttle diagnostics'],
  },
  {
    id: 'mechanical-leg',
    title: 'Mechanical Leg / Robotics',
    href: 'https://github.com/d3LA/mechanical-leg',
    summary:
      'Team project from a design optimization class at ASU in 2018. A MATLAB simulation that looks for the motor torques that move a two-link robot leg with the least energy.',
    tags: ['Robotics', 'Mechanical'],
  },
]
