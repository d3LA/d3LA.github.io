import { PlayRow } from '../../components/PlayRow'
import { useOneStep } from '../../hooks/useOneStep'
import { PacketPath } from '../learn/topo/PacketPath'
import { Chip, MONO, NoteFigure } from './noteVizShared'

// Drawn before the NVSwitch box, so the line goes into the box on one side and out on the other.
const BYPASS_PATH = 'M 168 308 L 168 420 L 912 420 L 912 308'

export function GpuBypassDiagram() {
  const step = useOneStep()

  return (
    <NoteFigure
      kicker="Visual 02 · Cross-socket GPU path"
      title="GPU 0 (Socket 0) ↔ GPU 7 (Socket 1) NVSwitch bypass"
      controls={<PlayRow step={step} />}
      caption="GPU 0 to GPU 7 runs through the NVSwitch fabric at 900 GB/s. PCIe, both CPUs and UPI/xGMI stay idle."
    >
      <svg
        viewBox="0 0 1080 580"
        role="img"
        aria-label="GPU 0 to GPU 7 traffic bypassing PCIe and both CPUs over NVSwitch"
        className={`one-step ${step.run}`}
        onAnimationEnd={step.onAnimationEnd}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="28" y="24" width="500" height="528" rx="18" fill="none" stroke="var(--accent)" opacity="0.35" />
        <rect x="552" y="24" width="500" height="528" rx="18" fill="none" stroke="var(--accent-2)" opacity="0.35" />
        <text x="46" y="50" fill="var(--accent)" fontSize="13" fontFamily={MONO}>
          NUMA 0 · CPU Socket 0
        </text>
        <text x="570" y="50" fill="var(--accent-2)" fontSize="13" fontFamily={MONO}>
          NUMA 1 · CPU Socket 1
        </text>

        <Chip x={94} y={78} w={148} h={56} label="CPU 0" sub="NUMA 0 · idle" dim />
        <Chip x={838} y={78} w={148} h={56} label="CPU 1" sub="NUMA 1 · idle" dim />
        <line x1="242" y1="106" x2="838" y2="106" stroke="var(--line-strong)" strokeWidth="2" opacity="0.35" />
        <text x="540" y="96" textAnchor="middle" fill="var(--faint)" fontSize="12" fontFamily={MONO}>
          UPI / xGMI · unused
        </text>

        <Chip x={78} y={168} w={180} h={44} label="PCIe Gen5" sub="unused" dim />
        <Chip x={822} y={168} w={180} h={44} label="PCIe Gen5" sub="unused" dim />
        <line x1="168" y1="134" x2="168" y2="168" stroke="var(--line)" strokeWidth="1.4" opacity="0.35" />
        <line x1="912" y1="134" x2="912" y2="168" stroke="var(--line)" strokeWidth="1.4" opacity="0.35" />

        <Chip
          x={126}
          y={248}
          w={84}
          h={60}
          label="GPU 0"
          sub="SXM5"
          fill="color-mix(in srgb, var(--nv) 22%, var(--svg-chip))"
          stroke="var(--nv)"
        />
        <Chip
          x={870}
          y={248}
          w={84}
          h={60}
          label="GPU 7"
          sub="SXM5"
          fill="color-mix(in srgb, var(--nv) 22%, var(--svg-chip))"
          stroke="var(--nv)"
        />

        <PacketPath d={BYPASS_PATH} color="var(--nv)" />
        <rect x="250" y="392" width="580" height="56" rx="14" fill="color-mix(in srgb, var(--nv) 12%, var(--svg-chip))" stroke="var(--nv)" />
        <text x="540" y="416" textAnchor="middle" fill="var(--nv)" fontSize="13" fontFamily={MONO}>
          4× NVSwitch fabric
        </text>
        <text x="540" y="436" textAnchor="middle" fill="var(--text)" fontSize="14" fontFamily={MONO}>
          900 GB/s · NV18
        </text>

        <rect x="300" y="500" width="480" height="36" rx="10" fill="var(--bg-inset)" stroke="var(--nv)" />
        <text x="540" y="523" textAnchor="middle" fill="var(--nv)" fontSize="12" fontFamily={MONO}>
          PCIe and both CPUs stay off the path
        </text>
      </svg>
    </NoteFigure>
  )
}
