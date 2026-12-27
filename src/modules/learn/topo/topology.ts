export type GpuId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type NicId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type TargetKind = 'gpu' | 'nic'
export type LinkClass = 'NV18' | 'PIX' | 'NODE' | 'SYS' | 'X'

export type Point = { x: number; y: number }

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
      return 'Self. Pick a different target to trace a path.'
  }
}

const GPU_X = [92, 196, 300, 404, 636, 740, 844, 948]
const NIC_X = GPU_X

export function gpuPoint(id: GpuId): Point {
  return { x: GPU_X[id], y: 292 }
}

export function nicPoint(id: NicId): Point {
  return { x: NIC_X[id], y: 78 }
}

export function cpuPoint(numa: 0 | 1): Point {
  return numa === 0 ? { x: 248, y: 548 } : { x: 792, y: 548 }
}

export function switchPoint(numa: 0 | 1): Point {
  return numa === 0 ? { x: 248, y: 188 } : { x: 792, y: 188 }
}

export const NVSWITCH_Y = 418

export function pathFor(
  source: GpuId,
  targetKind: TargetKind,
  target: number,
): Point[] {
  const link = classifyLink(source, targetKind, target)
  const src = gpuPoint(source)

  if (targetKind === 'gpu') {
    const dst = gpuPoint(target as GpuId)
    if (link === 'X') return [src]
    return [
      src,
      { x: src.x, y: NVSWITCH_Y - 18 },
      { x: dst.x, y: NVSWITCH_Y - 18 },
      dst,
    ]
  }

  const nic = nicPoint(target as NicId)
  const srcNuma = numaOf(source)
  const dstNuma = numaOf(target)

  if (link === 'PIX') {
    return [src, { x: src.x, y: 188 }, nic]
  }

  if (link === 'NODE') {
    const sw = switchPoint(srcNuma)
    const cpu = cpuPoint(srcNuma)
    return [src, { x: src.x, y: 188 }, sw, cpu, { x: nic.x, y: cpu.y }, nic]
  }

  const srcCpu = cpuPoint(srcNuma)
  const dstCpu = cpuPoint(dstNuma)
  return [
    src,
    { x: src.x, y: 188 },
    switchPoint(srcNuma),
    srcCpu,
    dstCpu,
    { x: nic.x, y: dstCpu.y },
    nic,
  ]
}

export function pointsToPath(points: Point[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')
}

export const TOPO_MATRIX_NOTE = `GPU0  NV18  GPU7   NVSwitch mesh, both NUMAs
GPU3  PIX   NIC3   rail-aligned GPUDirect
GPU3  NODE  NIC1   same socket PCIe
GPU3  SYS   NIC5   cross-NUMA UPI penalty`
