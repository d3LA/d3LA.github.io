export type Project = {
  id: string
  title: string
  summary: string
  href?: string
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
          'gpu-triage throttle CSV parser with HEALTHY / SW_POWER_CAP / THERMAL_SLOWDOWN / HW_POWER_BRAKE classification, 48 passing pytest tests, and air-cooled H100/H200 vs liquid-cooled GB200/GB300 triage steps.',
      },
    ],
  },
  {
    id: 'fault-view',
    title: 'Hardware Troubleshooting One-Screen Fault View',
    summary:
      'Built and piloted a hardware troubleshooting tool that turns diagnostic data and repair history into a one-screen fault view.',
    tags: ['Diagnostics', 'Repair history', 'Ops tooling'],
  },
  {
    id: 'trainium-map',
    title: 'AWS Trainium Physical Card Hardware Map',
    summary:
      'Co-developed a hardware map tool for AWS Trainium servers that identifies failed physical cards.',
    tags: ['AWS Trainium', 'Hardware map', 'Card isolation'],
  },
  {
    id: 'mechanical-leg',
    title: 'Mechanical Leg / Robotics',
    href: 'https://github.com/d3LA/mechanical-leg',
    summary:
      'Mechanical leg robotics project. Repository holds the files for the build and is open to collaboration.',
    tags: ['Robotics', 'Mechanical'],
  },
  {
    id: 'certifications',
    title: 'Certifications',
    href: 'https://github.com/d3LA/certifications',
    summary:
      'Certification notes and credential tracking for NVIDIA AI Infrastructure and Operations Fundamentals, NVIDIA Introduction to Networking, ML with PyTorch, NFPA 70E, and Anthropic AI Fluency.',
    tags: ['NVIDIA AIO', 'Networking', 'NFPA 70E', 'AI Fluency'],
  },
]
