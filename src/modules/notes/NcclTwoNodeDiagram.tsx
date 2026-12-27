import { useState } from 'react'
import { PacketPath } from '../learn/topo/PacketPath'
import { Chip, MONO, ModeToggle, NoteFigure } from './noteVizShared'

const INTRA_A = 'M 96 120 L 96 160 L 240 160 L 240 120'
const INTRA_B = 'M 736 120 L 736 160 L 880 160 L 880 120'
const INTER_HEALTHY =
  'M 280 96 L 470 96 L 470 424 L 280 424 L 470 424 L 470 520 L 590 520 L 590 380 L 590 520 L 1100 520 L 1100 424 L 920 424 L 1100 424 L 1100 96 L 920 96'
const INTER_BROKEN =
  'M 200 96 L 36 96 L 36 318 L 516 318 L 516 424 L 280 424 L 470 424 L 470 520 L 590 520 L 590 380 L 590 520 L 1100 520 L 1100 424 L 920 424 L 1100 424 L 1100 96 L 920 96'

export function NcclTwoNodeDiagram() {
  const [mode, setMode] = useState<'healthy' | 'broken'>('healthy')
  const healthy = mode === 'healthy'

  return (
    <NoteFigure
      kicker="Visual 04 · Two-node NCCL"
      title="Intra-node NVLink and inter-node PIX GPUDirect RDMA"
      controls={
        <ModeToggle
          value={mode}
          onChange={(id) => setMode(id as 'healthy' | 'broken')}
          options={[
            { id: 'healthy', label: 'Healthy Rail: PIX' },
            { id: 'broken', label: 'Broken Rail: GPU 3 ↔ NIC 3 = SYS' },
          ]}
        />
      }
      caption={
        healthy
          ? 'Intra-node NCCL uses NVSwitch. Inter-node NCCL goes GPU 3 to PCIe Gen5 switch to NIC 3 to IB/RoCE to Node B NIC 3 to Node B GPU 3 without using the CPUs.'
          : 'GPU 3 ↔ NIC 3 reads SYS. Inter-node NCCL leaves the PCIe switch and crosses the CPU and UPI.'
      }
    >
      <svg
        viewBox="0 0 1180 700"
        role="img"
        aria-label={
          healthy
            ? 'Healthy two-node NCCL over NVLink and PIX GPUDirect RDMA'
            : 'Broken GPU 3 to NIC 3 SYS rail forcing NCCL through CPU and UPI'
        }
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="16" y="28" width="520" height="560" rx="18" fill="none" stroke="var(--accent)" opacity="0.45" />
        <rect x="644" y="28" width="520" height="560" rx="18" fill="none" stroke="var(--accent-2)" opacity="0.45" />
        <text x="34" y="54" fill="var(--accent)" fontSize="13" fontFamily={MONO}>
          Compute Node A
        </text>
        <text x="662" y="54" fill="var(--accent-2)" fontSize="13" fontFamily={MONO}>
          Compute Node B
        </text>

        <Chip x={56} y={72} w={80} h={48} label="GPU 0" sub="NUMA 0" />
        <Chip
          x={200}
          y={72}
          w={80}
          h={48}
          label="GPU 3"
          sub="NUMA 0"
          fill="color-mix(in srgb, var(--nv) 18%, var(--svg-chip))"
          stroke="var(--nv)"
        />
        <Chip x={696} y={72} w={80} h={48} label="GPU 0" sub="NUMA 0" />
        <Chip
          x={840}
          y={72}
          w={80}
          h={48}
          label="GPU 3"
          sub="NUMA 0"
          fill="color-mix(in srgb, var(--nv) 18%, var(--svg-chip))"
          stroke="var(--nv)"
        />

        <rect x="48" y="168" width="456" height="36" rx="10" fill="color-mix(in srgb, var(--nv) 12%, var(--svg-chip))" stroke="var(--nv)" />
        <text x="276" y="191" textAnchor="middle" fill="var(--nv)" fontSize="12" fontFamily={MONO}>
          NVSwitch · intra-node NCCL
        </text>
        <rect x="676" y="168" width="456" height="36" rx="10" fill="color-mix(in srgb, var(--nv) 12%, var(--svg-chip))" stroke="var(--nv)" />
        <text x="904" y="191" textAnchor="middle" fill="var(--nv)" fontSize="12" fontFamily={MONO}>
          NVSwitch · intra-node NCCL
        </text>

        <Chip
          x={48}
          y={240}
          w={140}
          h={44}
          label="CPU 0"
          sub={healthy ? 'idle' : 'SYS hop'}
          dim={healthy}
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
        />
        <Chip
          x={348}
          y={240}
          w={140}
          h={44}
          label="CPU 1"
          sub="NUMA 1"
          dim={healthy}
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
        />
        <line
          x1="188"
          y1="262"
          x2="348"
          y2="262"
          stroke={healthy ? 'var(--line-strong)' : 'var(--amber)'}
          strokeWidth={healthy ? 1.6 : 3}
          opacity={healthy ? 0.35 : 1}
        />
        <text x="268" y="300" textAnchor="middle" fill={healthy ? 'var(--faint)' : 'var(--amber)'} fontSize="11" fontFamily={MONO}>
          UPI / xGMI
        </text>

        <Chip x={676} y={240} w={140} h={44} label="CPU 0" sub="idle" dim />
        <Chip x={976} y={240} w={140} h={44} label="CPU 1" sub="NUMA 1" dim />
        <line x1="816" y1="262" x2="976" y2="262" stroke="var(--line-strong)" strokeWidth="1.6" opacity="0.35" />

        <Chip
          x={48}
          y={328}
          w={400}
          h={40}
          label="PCIe Gen5 Switch"
          sub={healthy ? 'direct rail' : 'left unused'}
          dim={!healthy}
          stroke={healthy ? 'var(--accent)' : 'var(--red)'}
        />
        <Chip
          x={676}
          y={328}
          w={400}
          h={40}
          label="PCIe Gen5 Switch"
          sub="direct rail"
          stroke="var(--accent)"
        />

        <Chip
          x={200}
          y={400}
          w={80}
          h={48}
          label="NIC 3"
          sub="mlx5_3"
          fill={
            healthy
              ? 'color-mix(in srgb, var(--accent) 18%, var(--svg-chip))'
              : 'color-mix(in srgb, var(--red) 18%, var(--svg-chip))'
          }
          stroke={healthy ? 'var(--accent)' : 'var(--red)'}
        />
        <Chip
          x={840}
          y={400}
          w={80}
          h={48}
          label="NIC 3"
          sub="mlx5_3"
          fill="color-mix(in srgb, var(--accent) 18%, var(--svg-chip))"
          stroke="var(--accent)"
        />

        <rect x="540" y="300" width="100" height="80" rx="14" fill="var(--svg-chip)" stroke="var(--accent-2)" />
        <text x="590" y="328" textAnchor="middle" fill="var(--accent-2)" fontSize="11" fontFamily={MONO}>
          IB / RoCE
        </text>
        <text x="590" y="346" textAnchor="middle" fill="var(--text)" fontSize="11" fontFamily={MONO}>
          400 Gb/s
        </text>
        <text x="590" y="364" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily={MONO}>
          fabric
        </text>

        {healthy ? null : (
          <text x="292" y="392" fill="var(--red)" fontSize="12" fontFamily={MONO}>
            GPU 3 ↔ NIC 3 = SYS
          </text>
        )}

        <PacketPath d={INTRA_A} color="var(--nv)" duration={1600} />
        <PacketPath d={INTRA_B} color="var(--nv)" duration={1600} />
        {healthy ? (
          <PacketPath d={INTER_HEALTHY} color="var(--accent)" duration={2400} />
        ) : (
          <PacketPath d={INTER_BROKEN} color="var(--amber)" duration={4800} />
        )}

        {!healthy ? (
          <g>
            <rect x="250" y="612" width="680" height="40" rx="10" fill="color-mix(in srgb, var(--red) 14%, var(--svg-chip))" stroke="var(--red)" />
            <text x="590" y="637" textAnchor="middle" fill="var(--red)" fontSize="13" fontFamily={MONO}>
              Hardware / PCIe / BIOS fault. Check the rail before NCCL tuning.
            </text>
          </g>
        ) : (
          <g>
            <rect x="310" y="612" width="560" height="40" rx="10" fill="var(--bg-inset)" stroke="var(--accent)" />
            <text x="590" y="637" textAnchor="middle" fill="var(--accent)" fontSize="13" fontFamily={MONO}>
              GPUDirect RDMA stays on the PIX rail
            </text>
          </g>
        )}
      </svg>
    </NoteFigure>
  )
}
