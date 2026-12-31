import { useState } from 'react'
import { PlayRow } from '../../components/PlayRow'
import { useOneStep } from '../../hooks/useOneStep'
import { PacketPath } from '../learn/topo/PacketPath'
import { Chip, MONO, ModeToggle, NoteFigure } from './noteVizShared'

type Mode = 'healthy' | 'link' | 'switch'

const FM_GUIDE =
  'https://docs.nvidia.com/datacenter/tesla/fabric-manager-user-guide/index.html'
const LINKS = Array.from({ length: 18 }, (_, link) => link)
const FAILED_LINK = 4
const GPUS = [
  { name: 'GPU 0', numa: 'NUMA 0', x: 70 },
  { name: 'GPU 7', numa: 'NUMA 1', x: 640 },
]
// From GPU 0 to GPU 7 over link 8 of each GPU.
const TRAFFIC = 'M 245 112 L 245 328 L 815 328 L 815 112'

const VIEW: Record<Mode, { label: string; aria: string; sees: string; means: string }> = {
  healthy: {
    label: 'Healthy: NV18',
    aria: 'GPU 0 and GPU 7 each with 18 active NVLinks to the NVSwitches',
    sees: 'All 18 links active',
    means: 'All 18 links are active on every GPU.',
  },
  link: {
    label: 'One NVLink fails',
    aria: `GPU 0 with link ${FAILED_LINK} inactive and 17 links active`,
    sees: `nvlink -s: link ${FAILED_LINK} inactive`,
    means: 'nvidia-smi nvlink -s shows which link on which GPU.',
  },
  switch: {
    label: 'NVSwitch unavailable',
    aria: 'An unavailable NVSwitch, so no GPU can join the NVLink fabric',
    sees: 'New CUDA jobs fail to start',
    means: 'The GPUs cannot join the NVLink fabric. Nothing falls back quietly.',
  },
}

export function NvlinkFailureDiagram() {
  const [mode, setMode] = useState<Mode>('healthy')
  const step = useOneStep()
  const view = VIEW[mode]
  const switchDown = mode === 'switch'

  function linkColor(gpu: number, link: number): string {
    if (switchDown) return 'var(--line-strong)'
    if (mode === 'link' && gpu === 0 && link === FAILED_LINK) return 'var(--red)'
    return 'var(--nv)'
  }

  return (
    <NoteFigure
      kicker="Visual 03 · When NVLink fails on an H100"
      title="What a failed NVLink or NVSwitch looks like"
      controls={
        <>
          <ModeToggle
            value={mode}
            onChange={(id) => {
              setMode(id as Mode)
              step.reset()
            }}
            options={(Object.keys(VIEW) as Mode[]).map((id) => ({ id, label: VIEW[id].label }))}
          />
          <PlayRow step={step} disabled={mode !== 'healthy'}>
            {mode === 'healthy' ? undefined : 'Nothing to play. This view shows what is broken.'}
          </PlayRow>
        </>
      }
      caption={
        mode === 'healthy' ? (
          'Packets cross the NVSwitches at 900 GB/s. All-Reduce inside the compute node stays on NVLink.'
        ) : (
          <>
            {view.means} <span className="evidence-label is-documented">documented</span> in the{' '}
            <a href={FM_GUIDE}>NVIDIA Fabric Manager guide</a> for HGX H100.
          </>
        )
      }
    >
      <svg
        viewBox="0 0 1080 520"
        role="img"
        aria-label={view.aria}
        className={`one-step ${step.run}`}
        onAnimationEnd={step.onAnimationEnd}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {GPUS.map((gpu, gpuIndex) => (
          <g key={gpu.name}>
            <Chip
              x={gpu.x}
              y={48}
              w={370}
              h={64}
              label={gpu.name}
              sub={gpu.numa}
              fill="color-mix(in srgb, var(--nv) 18%, var(--svg-chip))"
              stroke={switchDown ? 'var(--line-strong)' : 'var(--nv)'}
            />
            {LINKS.map((link) => {
              const x = gpu.x + 15 + link * 20
              const color = linkColor(gpuIndex, link)
              const failed = color === 'var(--red)'
              return (
                <line
                  key={link}
                  x1={x}
                  x2={x}
                  y1="112"
                  y2="292"
                  stroke={color}
                  strokeWidth={failed ? 4 : 2}
                  strokeDasharray={failed || switchDown ? '7 7' : undefined}
                  opacity={failed ? 1 : 0.55}
                />
              )
            })}
          </g>
        ))}

        {mode === 'link' ? (
          <g>
            <rect x="180" y="184" width="150" height="30" rx="8" fill="var(--svg-chip)" stroke="var(--red)" />
            <text x="255" y="204" textAnchor="middle" fill="var(--red)" fontSize="13" fontFamily={MONO}>
              link {FAILED_LINK} inactive
            </text>
          </g>
        ) : null}

        <rect
          x="70"
          y="292"
          width="940"
          height="72"
          rx="14"
          fill={`color-mix(in srgb, var(${switchDown ? '--red' : '--nv'}) 12%, var(--svg-chip))`}
          stroke={switchDown ? 'var(--red)' : 'var(--nv)'}
        />
        <text
          x="255"
          y="352"
          textAnchor="middle"
          fill={switchDown ? 'var(--red)' : 'var(--nv)'}
          fontSize="13"
          fontFamily={MONO}
        >
          {switchDown ? 'NVSwitch unavailable' : '4× NVSwitch · 18 links per GPU'}
        </text>

        {mode === 'healthy' ? <PacketPath d={TRAFFIC} color="var(--nv)" /> : null}

        <rect
          x="70"
          y="412"
          width="370"
          height="44"
          rx="10"
          fill="var(--bg-inset)"
          stroke={mode === 'healthy' ? 'var(--nv)' : 'var(--red)'}
        />
        <text
          x="255"
          y="439"
          textAnchor="middle"
          fill={mode === 'healthy' ? 'var(--nv)' : 'var(--red)'}
          fontSize="14"
          fontFamily={MONO}
        >
          {view.sees}
        </text>
      </svg>
    </NoteFigure>
  )
}
