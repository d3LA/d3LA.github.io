export type GpuId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type NicId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type TargetKind = 'gpu' | 'nic'
export type LinkClass = 'NV18' | 'PIX' | 'NODE' | 'SYS' | 'X'

export type Point = { x: number; y: number }

export type Hop = {
  label: string
  detail: string
}

export const GPU_IDS: GpuId[] = [0, 1, 2, 3, 4, 5, 6, 7]
export const NIC_IDS: NicId[] = [0, 1, 2, 3, 4, 5, 6, 7]

export function numaOf(id: number): 0 | 1 {
  return id < 4 ? 0 : 1
}

export function classifyLink(
  source: GpuId,
  targetKind: TargetKind,
  target: number,
): LinkClass {
  if (targetKind === 'gpu') {
    return source === target ? 'X' : 'NV18'
  }
  if (source === target) return 'PIX'
  if (numaOf(source) === numaOf(target)) return 'NODE'
  return 'SYS'
}

export function linkTitle(link: LinkClass): string {
  switch (link) {
    case 'NV18':
      return 'NVLink / NVSwitch mesh'
    case 'PIX':
      return 'Rail-aligned GPUDirect RDMA'
    case 'NODE':
      return 'Same-socket PCIe'
    case 'SYS':
      return 'Cross-NUMA penalty'
    case 'X':
      return 'Self'
  }
}

export function linkSummary(link: LinkClass): string {
  switch (link) {
    case 'NV18':
      return 'GPU-to-GPU through the 4x NVSwitch mesh at 900 GB/s. PCIe and the CPUs stay off the path, including NUMA 0 ↔ NUMA 1.'
    case 'PIX':
      return 'Rail-aligned GPUDirect RDMA: GPU i → shared PCIe Gen5 switch → local NIC i (mlx5_i) onto 400 Gb/s InfiniBand, without crossing the CPU.'
    case 'NODE':
      return 'Same-socket PCIe. Traffic traverses PCIe host bridges inside one NUMA socket.'
    case 'SYS':
      return 'Cross-NUMA penalty. GPU on one socket reaches a NIC on the other across the inter-socket CPU interconnect. Misconfigured NCCL topology bottlenecks multi-node training here.'
    case 'X':
      return 'Self. Hover or click a different GPU or NIC to trace a path.'
  }
}

export function hopsFor(
  source: GpuId,
  targetKind: TargetKind,
  target: number,
): Hop[] {
  const link = classifyLink(source, targetKind, target)
  if (link === 'X') {
    return [{ label: `GPU${source}`, detail: 'Source and target are the same endpoint.' }]
  }
  if (link === 'NV18') {
    return [
      { label: `GPU${source}`, detail: 'HBM / NVLink ports leave the SXM5 module.' },
      { label: '4x NVSwitch', detail: '18 bonded NVLinks, 900 GB/s. CPUs stay idle.' },
      { label: `GPU${target}`, detail: 'Peer GPU on the same NVSwitch fabric, even across NUMA.' },
    ]
  }
  if (link === 'PIX') {
    return [
      { label: `GPU${source}`, detail: 'GPUDirect RDMA source.' },
      { label: 'PCIe Gen5 switch', detail: 'Shared local switch. At most one PCIe bridge.' },
      { label: `NIC${target} · mlx5_${target}`, detail: '400 Gb/s InfiniBand HCA on the same rail.' },
    ]
  }
  if (link === 'NODE') {
    const numa = numaOf(source)
    return [
      { label: `GPU${source}`, detail: 'Leaves the local PCIe switch.' },
      { label: `CPU ${numa} host bridge`, detail: 'Same-socket PCIe hop inside one NUMA node.' },
      { label: `NIC${target} · mlx5_${target}`, detail: 'Non-primary NIC on this socket. Extra latency, still local.' },
    ]
  }
  return [
    { label: `GPU${source}`, detail: `NUMA ${numaOf(source)}.` },
    { label: `CPU ${numaOf(source)}`, detail: 'Traffic enters the local root complex.' },
    { label: 'UPI / SMP', detail: 'Inter-socket CPU interconnect. This is the SYS penalty.' },
    { label: `CPU ${numaOf(target)}`, detail: `NUMA ${numaOf(target)}.` },
    { label: `NIC${target} · mlx5_${target}`, detail: 'Remote rail. GPUDirect often falls off the fast path.' },
  ]
}

const GPU_X = [108, 214, 320, 426, 654, 760, 866, 972]
const NIC_X = GPU_X

export function gpuPoint(id: GpuId): Point {
  return { x: GPU_X[id], y: 318 }
}

export function nicPoint(id: NicId): Point {
  return { x: NIC_X[id], y: 86 }
}

export function cpuPoint(numa: 0 | 1): Point {
  return numa === 0 ? { x: 267, y: 612 } : { x: 813, y: 612 }
}

export function switchPoint(numa: 0 | 1): Point {
  return numa === 0 ? { x: 267, y: 198 } : { x: 813, y: 198 }
}

export const NVSWITCH_Y = 448

export function pathFor(
  source: GpuId,
  targetKind: TargetKind,
  target: number,
): Point[] {
  const link = classifyLink(source, targetKind, target)
  const src = gpuPoint(source)

  const gpuTop = src.y - 30
  const gpuBottom = src.y + 30
  const nicBottom = nicPoint(0).y + 24
  const channelY = 254

  if (targetKind === 'gpu') {
    const dst = gpuPoint(target as GpuId)
    if (link === 'X') return [src]
    return [
      { x: src.x, y: gpuBottom },
      { x: src.x, y: NVSWITCH_Y - 22 },
      { x: dst.x, y: NVSWITCH_Y - 22 },
      { x: dst.x, y: dst.y + 30 },
    ]
  }

  const nic = nicPoint(target as NicId)
  const srcNuma = numaOf(source)
  const dstNuma = numaOf(target)

  if (link === 'PIX') {
    return [
      { x: src.x, y: gpuTop },
      { x: nic.x, y: nicBottom },
    ]
  }

  if (link === 'NODE') {
    const cpu = cpuPoint(srcNuma)
    return [
      { x: src.x, y: gpuTop },
      { x: src.x, y: channelY },
      { x: cpu.x, y: channelY },
      { x: cpu.x, y: cpu.y - 26 },
      { x: cpu.x + 14, y: cpu.y - 26 },
      { x: cpu.x + 14, y: channelY },
      { x: nic.x, y: channelY },
      { x: nic.x, y: nicBottom },
    ]
  }

  const srcCpu = cpuPoint(srcNuma)
  const dstCpu = cpuPoint(dstNuma)
  return [
    { x: src.x, y: gpuTop },
    { x: src.x, y: channelY },
    { x: srcCpu.x, y: channelY },
    { x: srcCpu.x, y: srcCpu.y - 26 },
    { x: srcCpu.x - 107, y: srcCpu.y - 26 },
    { x: srcCpu.x - 107, y: srcCpu.y + 40 },
    { x: dstCpu.x + 105, y: dstCpu.y + 40 },
    { x: dstCpu.x + 105, y: dstCpu.y - 26 },
    { x: dstCpu.x, y: dstCpu.y - 26 },
    { x: dstCpu.x, y: channelY },
    { x: nic.x, y: channelY },
    { x: nic.x, y: nicBottom },
  ]
}

export function pointsToPath(points: Point[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')
}

export function matrixCell(
  source: GpuId,
  targetKind: TargetKind,
  target: number,
): string {
  return classifyLink(source, targetKind, target)
}
