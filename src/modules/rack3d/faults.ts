// What each fault reaches. `faultReport` takes a fault and returns the state of all 72 GPUs with
// one line for every level from silicon to tokens. It has no other inputs, so it is easy to check.
// The findings below are for one NVL72 rack. The ones for two racks are in catalina/faults.ts.
import { CATALINA_FINDINGS } from './catalina/faults'
import type { Evidence, SourceId } from './facts'
import * as layout from './layout'
import { GPUS, LAYOUTS, type GpuPosition, type System } from './layout'

export type FaultKind =
  | 'link'
  | 'gpu'
  | 'tray'
  | 'switch'
  | 'cartridge'
  | 'shelf'
  | 'leak'
  | 'trunk'
  | 'miswire'
export const FAULTS: Record<System, { id: FaultKind; name: string }[]> = {
  nvl72: [
    { id: 'link', name: 'One NVLink' },
    { id: 'gpu', name: 'One GPU' },
    { id: 'tray', name: 'One compute tray' },
    { id: 'switch', name: 'One switch tray' },
    { id: 'cartridge', name: 'One cable cartridge' },
    { id: 'shelf', name: 'One power shelf' },
    { id: 'leak', name: 'Coolant leak in a tray' },
  ],
  catalina: [
    { id: 'trunk', name: 'One cable between racks' },
    { id: 'miswire', name: 'A cable in the wrong cage' },
    { id: 'switch', name: 'One switch tray' },
    { id: 'link', name: 'One NVLink in a rack' },
    { id: 'gpu', name: 'One GPU' },
    { id: 'tray', name: 'One compute tray' },
    { id: 'shelf', name: 'One power shelf' },
    { id: 'leak', name: 'Coolant leak' },
  ],
}

/** Which part is broken. */
export type FaultTarget = GpuPosition & {
  switchTray: number
  cartridge: number
  shelf: number
  /** The front cage of a cable between two racks, from 1 to 18. */
  cage: number
}
export type FaultOptions = {
  /** The rack software. Version 2.0 can keep going with one switch tray missing. */
  software: 'before 2.0' | '2.0'
  /** The broken switch tray runs the primary NMX Controller. */
  primaryController: boolean
  /** The response to a leak shuts off the whole rack. */
  isolateRack: boolean
  /** Two racks: another cable between the racks is free. */
  hasSpare: boolean
  /** Two racks: what a partition does when it runs out of spare cables. */
  resiliency: 'adaptive' | 'full' | 'user'
  /** Two racks: a cable in the wrong switch tray, or in the wrong half of the right one. */
  mistake: 'tray' | 'half'
  /** Two racks: which sensor sees the leak. */
  leak: 'plate' | 'tray' | 'rack'
}

export type Health = 'working' | 'slower' | 'lost'
type Row = [level: string, text: string, evidence: Evidence]
export type Finding = {
  health: (gpu: number) => Health
  /** What amber means here, when it isn't "Slower". */
  amber?: string
  headline: string
  summary: string
  evidence: Evidence
  sources: SourceId[]
  rows: Row[]
  note?: string
}
export type Report = Finding & { gpus: Health[]; lost: number; slower: number }

export const lostIf = (test: (gpu: number) => boolean) => (gpu: number): Health => test(gpu) ? 'lost' : 'working'

export type Findings = Partial<Record<FaultKind, (target: FaultTarget, options: FaultOptions) => Finding>>

export function faultReport(
  system: System,
  fault: FaultKind,
  target: FaultTarget,
  options: FaultOptions,
): Report {
  const findings = system === 'nvl72' ? NVL72_FINDINGS : CATALINA_FINDINGS
  const finding = findings[fault]?.(target, options)
  if (!finding) throw new Error(`${system} has no fault called ${fault}`)
  const gpus = Array.from({ length: GPUS }, (_, gpu) => finding.health(gpu))
  const count = (health: Health) => gpus.filter((gpu) => gpu === health).length
  return { ...finding, gpus, lost: count('lost'), slower: count('slower') }
}

const RACK = LAYOUTS.nvl72
const gpuIndex = (tray: number, gpu: number) => layout.gpuIndex(RACK, tray, gpu)
const trayOf = (index: number) => layout.trayOf(RACK, index)
const gpuOf = (index: number) => layout.gpuOf(RACK, index)

const NVL72_FINDINGS: Findings = {
  link: ({ tray, gpu }) => ({
    health: lostIf((index) => index === gpuIndex(tray, gpu)),
    headline: '1 of 72 GPUs loses NVLink',
    summary: 'One bad link takes away all 18 links of that GPU.',
    evidence: 'documented',
    sources: ['partitionGuide'],
    rows: [
      ['Silicon', 'The GPU still has power. Its dies and memory are untouched.', 'inferred'],
      ['Tray', `The other three GPUs in compute tray ${tray} keep NVLink.`, 'documented'],
      [
        'NVLink',
        'The GPU leaves the fabric and is marked NO_NVLINK, even though 17 of its links are good.',
        'documented',
      ],
      ['Rack', 'The other 71 GPUs can still be used together.', 'documented'],
      ['Job', 'The running job hits errors.', 'documented'],
      ['Tokens', 'Output stops until the job starts again on healthy GPUs.', 'inferred'],
    ],
  }),

  gpu: ({ tray, gpu }) => ({
    health: lostIf((index) => index === gpuIndex(tray, gpu)),
    headline: '1 of 72 GPUs is lost',
    summary: 'The job on it fails, and the other 71 can be used again.',
    evidence: 'documented',
    sources: ['partitionGuide'],
    rows: [
      ['Silicon', 'This GPU and its 186 GB of memory are out.', 'inferred'],
      ['Tray', `The other three GPUs in compute tray ${tray} keep working.`, 'documented'],
      ['NVLink', 'The controller marks the GPU NO_NVLINK.', 'documented'],
      ['Rack', 'The other 71 GPUs can still be used together.', 'documented'],
      ['Job', 'The running job fails.', 'documented'],
      ['Tokens', 'Output stops until the job starts again without this GPU.', 'inferred'],
    ],
  }),

  tray: ({ tray }) => ({
    health: lostIf((index) => trayOf(index) === tray),
    headline: '4 of 72 GPUs are lost',
    summary: 'A compute tray is one server, so its four GPUs go together.',
    evidence: 'documented',
    sources: ['partitionGuide'],
    rows: [
      ['Silicon', 'Four GPUs and two Grace CPUs are out.', 'inferred'],
      ['Tray', `Compute tray ${tray} is marked UNHEALTHY.`, 'documented'],
      ['NVLink', 'All four GPUs are marked NO_NVLINK.', 'documented'],
      [
        'Rack',
        'The partition’s health stays the same. The other 68 GPUs can still be used.',
        'documented',
      ],
      ['Job', 'The running job hits errors.', 'documented'],
      ['Tokens', 'Output stops until the job starts again on the other trays.', 'inferred'],
    ],
  }),

  switch: (_, options) => {
    const note =
      'NVIDIA’s v1.2 guide says to delete every NVLink partition in the rack before switch tray maintenance, so the swap also reaches all 72 GPUs.'
    if (options.software === '2.0' && !options.primaryController) {
      return {
        health: () => 'slower',
        headline: '72 of 72 GPUs run slower',
        summary: 'With the 2.0 software, the rack keeps going on the other eight switch trays.',
        evidence: 'documented',
        sources: ['releaseNotes', 'partitionGuide'],
        rows: [
          ['Silicon', 'All 72 GPUs still have power and memory.', 'inferred'],
          ['Tray', 'Each GPU keeps 16 of its 18 links.', 'calculated'],
          ['NVLink', 'Each GPU drops from 1.8 to 1.6 TB/s.', 'calculated'],
          [
            'Rack',
            'The fabric can continue at reduced bandwidth with one switch tray missing.',
            'documented',
          ],
          [
            'Job',
            'NVIDIA doesn’t say whether a job that is already running survives the change.',
            'inferred',
          ],
          [
            'Tokens',
            'Work that waits on NVLink slows down. How much depends on the model.',
            'inferred',
          ],
        ],
        note,
      }
    }
    const isNew = options.software === '2.0'
    return {
      health: () => 'lost',
      headline: '72 of 72 GPUs lose NVLink',
      summary: isNew
        ? 'The 2.0 software can’t cover for the tray that runs the primary controller.'
        : 'Before the 2.0 software, one lost switch tray took NVLink down for the whole rack.',
      evidence: 'documented',
      sources: isNew ? ['releaseNotes', 'partitionGuide'] : ['partitionGuide', 'releaseNotes'],
      rows: [
        ['Silicon', 'All 72 GPUs still have power and memory.', 'inferred'],
        ['Tray', 'Each GPU can still work alone.', 'documented'],
        ['NVLink', 'Every GPU is marked NO_NVLINK.', 'documented'],
        ['Rack', 'The partition is marked UNHEALTHY.', 'documented'],
        ['Job', 'The running job hits errors. No job that needs NVLink can start.', 'documented'],
        [
          'Tokens',
          'A model split across GPUs can’t produce output until NVLink is back.',
          'inferred',
        ],
      ],
      note,
    }
  },

  cartridge: ({ cartridge }) => ({
    health: lostIf((index) => gpuOf(index) === cartridge - 1),
    headline: '18 of 72 GPUs lose NVLink',
    summary: 'A cartridge serves one GPU in each compute tray.',
    evidence: 'inferred',
    sources: ['superPod', 'semiAnalysis', 'partitionGuide'],
    rows: [
      ['Silicon', 'The GPUs still have power and memory.', 'inferred'],
      ['Tray', `GPU ${cartridge - 1} in every compute tray is cut off.`, 'inferred'],
      [
        'NVLink',
        '18 GPUs lose all 18 links, because all of a GPU’s cables run through one cartridge.',
        'inferred',
      ],
      ['Rack', 'The other 54 GPUs still have their cables.', 'inferred'],
      ['Job', 'A job that spans the rack hits errors.', 'inferred'],
      ['Tokens', 'Output stops until the job starts again on the other GPUs.', 'inferred'],
    ],
    note: 'NVIDIA’s v1.2 guide says to delete every NVLink partition before cartridge maintenance, so the swap reaches all 72 GPUs.',
  }),

  shelf: () => ({
    health: () => 'working',
    headline: '0 of 72 GPUs are affected',
    summary: 'The other seven shelves can carry the whole rack.',
    evidence: 'calculated',
    sources: ['userGuide'],
    rows: [
      ['Silicon', 'No change.', 'calculated'],
      ['Tray', 'Every tray still gets power from the bus bar.', 'calculated'],
      ['NVLink', 'No change.', 'calculated'],
      ['Rack', '7 shelves × 33 kW = 231 kW for a rack that draws about 120 kW.', 'calculated'],
      ['Job', 'The job keeps running.', 'inferred'],
      ['Tokens', 'No change.', 'inferred'],
    ],
    note: 'NVIDIA’s user guide calls this N+N redundancy. Four shelves give 132 kW, still above 120 kW.',
  }),

  leak: ({ tray }, { isolateRack }) => ({
    health: lostIf((index) => isolateRack || trayOf(index) === tray),
    headline: isolateRack ? '72 of 72 GPUs are lost' : '4 of 72 GPUs are lost',
    summary: isolateRack
      ? 'If the response isolates the rack, every tray loses power or coolant.'
      : 'NVIDIA’s example shows the leaking server going down after a 10 minute timer.',
    evidence: isolateRack ? 'inferred' : 'documented',
    sources: ['leakDetection'],
    rows: [
      ['Silicon', 'The chips are shut off to protect them.', 'inferred'],
      [
        'Tray',
        `A leak sensor in compute tray ${tray} reports a large leak and the server goes DOWN.`,
        'documented',
      ],
      [
        'NVLink',
        isolateRack ? 'The fabric goes down with the rack.' : 'The tray’s four GPUs leave the fabric.',
        'inferred',
      ],
      [
        'Rack',
        isolateRack
          ? 'Power or coolant to the whole rack is cut.'
          : 'Other trays keep running unless the response isolates the rack.',
        'inferred',
      ],
      ['Job', 'The running job hits errors.', 'inferred'],
      [
        'Tokens',
        isolateRack
          ? 'Output stops until the rack is dry, checked and back on.'
          : 'Output stops until the job starts again on the other trays.',
        'inferred',
      ],
    ],
    note: 'NVIDIA’s software tracks electrical and liquid isolation for each rack, so a rack-wide shutoff is possible. The page doesn’t say what triggers it.',
  }),
}
