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
      return 'Rail-aligned GPUDirect RDMA: GPU i → shared PCIe switch → local NIC i (mlx5_i) onto 400 Gb/s InfiniBand, without crossing the CPU.'
    case 'NODE':
      return 'Same CPU, but another PCIe switch. The data goes from one PCIe switch through the CPU to the next one.'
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
  const nic: Hop = { label: `NIC${target} · mlx5_${target}`, detail: '400 Gb/s InfiniBand card.' }
  const own: Hop = { label: `PCIe switch ${source}`, detail: `Shared by GPU${source} and NIC${source} only.` }
  if (link === 'PIX') {
    return [
      { label: `GPU${source}`, detail: 'GPUDirect RDMA source.' },
      { ...own, detail: `${own.detail} No CPU on the way.` },
      nic,
    ]
  }
  const there: Hop = { label: `PCIe switch ${target}`, detail: `Shared by GPU${target} and NIC${target} only.` }
  if (link === 'NODE') {
    return [
      { label: `GPU${source}`, detail: `NUMA ${numaOf(source)}.` },
      own,
      { label: `CPU ${numaOf(source)}`, detail: 'Connects the PCIe switches of this NUMA node.' },
      there,
      nic,
    ]
  }
  return [
    { label: `GPU${source}`, detail: `NUMA ${numaOf(source)}.` },
    own,
    { label: `CPU ${numaOf(source)}`, detail: 'The data leaves this CPU over the link to the other one.' },
    { label: `CPU ${numaOf(target)}`, detail: `NUMA ${numaOf(target)}. The longest way in this server.` },
    there,
    nic,
  ]
}

/** Every GPU, its PCIe switch and its NIC stand in one column. */
const COLUMN_X = [108, 214, 320, 426, 654, 760, 866, 972]
export const NIC_Y = 86
export const SWITCH_Y = 186
const CPU_Y = 280
export const GPU_Y = 392
export const NVSWITCH_Y = 512

export const gpuPoint = (id: number): Point => ({ x: COLUMN_X[id], y: GPU_Y })
export const nicPoint = (id: number): Point => ({ x: COLUMN_X[id], y: NIC_Y })
export const switchPoint = (id: number): Point => ({ x: COLUMN_X[id], y: SWITCH_Y })
export const cpuPoint = (numa: 0 | 1): Point => ({ x: numa === 0 ? 267 : 813, y: CPU_Y })

/** A small bump over a wire that only crosses and does not connect. */
const hop = (x: number, y: number, direction: number): Point[] =>
  [[-8, 0], [-5.7, 5.7], [0, 8], [5.7, 5.7], [8, 0]].map(([across, up]) => ({ x: x + direction * across, y: y - up }))

/** The PCIe link from a PCIe switch to its CPU. The CPU stands between the two inner columns. */
export function wireToCpu(id: number): Point[] {
  const cpu = cpuPoint(numaOf(id))
  const place = id % 4
  const direction = place < 2 ? 1 : -1
  const x = COLUMN_X[id] + direction * 24
  const start: Point[] = [switchPoint(id), { x, y: SWITCH_Y }]
  if (place === 1 || place === 2) return [...start, { x, y: cpu.y }, cpu]
  const y = cpu.y - 12
  return [...start, { x, y }, ...hop(COLUMN_X[id + direction], y, direction), { x: cpu.x, y }, cpu]
}

/** The link between the two CPUs. */
export function wireBetweenCpus(): Point[] {
  const [left, right] = [cpuPoint(0), cpuPoint(1)]
  const y = CPU_Y + 14
  return [left, { x: left.x, y }, ...[2, 3, 4, 5].flatMap((id) => hop(COLUMN_X[id], y, 1)), { x: right.x, y }, right]
}

export function pathFor(source: GpuId, targetKind: TargetKind, target: number): Point[] {
  const link = classifyLink(source, targetKind, target)
  const start = gpuPoint(source)
  if (link === 'X') return [start]
  if (targetKind === 'gpu') {
    const end = gpuPoint(target)
    return [start, { x: start.x, y: NVSWITCH_Y }, { x: end.x, y: NVSWITCH_Y }, end]
  }
  if (link === 'PIX') return [start, nicPoint(target)]
  const between = wireBetweenCpus()
  return [
    start,
    ...wireToCpu(source),
    ...(link === 'NODE' ? [] : source < target ? between : between.reverse()),
    ...wireToCpu(target).reverse(),
    nicPoint(target),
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
