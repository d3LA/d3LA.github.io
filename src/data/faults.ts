import library from './fault-library.json'

// Every fault number on the site comes from fault-library.json, exported from
// gpu-node-triage-kit. Change a number there, then export again.

export type EvidenceLabel = 'documented' | 'derived' | 'synthetic' | 'inferred'

export type Evidence = {
  label: EvidenceLabel
  sources?: string[]
  note?: string
  calculation?: string
}

export type Reading = {
  temperature_gpu_c: number
  power_draw_w: number
  power_limit_w: number
  clocks_sm_mhz: number
  mask: string
}

export type Step = {
  compute_ms: number
  sync_ms: number
  wait_ms: number
  total_ms: number
  increase_pct: number
}

export type LayerId = 'L0' | 'L1' | 'L2' | 'L3' | 'L4'

export type Fault = {
  id: string
  title: string
  origin: { scope: string; part: string; evidence: Evidence }
  signals: { field: string; value: unknown; shown_by: string; evidence: Evidence }[]
  layers: Record<LayerId, { effect: string; evidence: Evidence }>
  step: Step
  expected: { next_action: string }
}

type TelemetryFault = Fault & { reading: Reading }
type TopologyFault = Fault & { topology: string }
type Fact = { value: number; evidence: Evidence }

type Library = {
  kit_commit: string
  kit_url: string
  platform: {
    facts: Record<
      | 'max_power_limit_w'
      | 'full_clock_mhz'
      | 'max_operating_temp_c'
      | 'step_compute_ms'
      | 'step_sync_ms',
      Fact
    >
    healthy_samples: { evidence: Evidence }
  }
  healthy: { readings: Reading[]; step: Step; topology: string }
  faults: Fault[]
}

const LIBRARY = library as unknown as Library

function fault<T extends Fault>(id: string): T {
  const found = LIBRARY.faults.find((item) => item.id === id)
  if (!found) throw new Error(`fault ${id} is missing from fault-library.json`)
  return found as T
}

export const THERMAL = fault<TelemetryFault>('thermal_slowdown')
export const POWER_CAP = fault<TelemetryFault>('sw_power_cap')
export const POWER_BRAKE = fault<TelemetryFault>('hw_power_brake')
export const RAIL = fault<TopologyFault>('rail_off_pix')
export const HEALTHY = LIBRARY.healthy
export const FACTS = LIBRARY.platform.facts
export const KIT = { commit: LIBRARY.kit_commit.slice(0, 7), url: LIBRARY.kit_url }

const FULL_POWER = FACTS.max_power_limit_w.value
export const FULL_CLOCK = FACTS.full_clock_mhz.value

/** The label nvidia-smi topo -m prints for GPU 3 and NIC 3 in the rail fault. */
export const RAIL_LINK = railLink()

function railLink(): string {
  const signal = RAIL.signals.find((item) => item.field === 'topology_link')
  if (!signal) throw new Error('rail_off_pix has no signal topology_link')
  return (signal.value as { link: string }).link
}

// Values the site adds for its own illustrations. The kit does not model them.
export const SITE_VALUES = {
  upstreamTempC: 78,
  tokensPerSec: 18420,
  otherNodeKw: 3.2,
  slowClockMhz: 507,
  slowClockLoadPct: 96,
}

export type NodeState = 'healthy' | 'thermal' | 'cap' | 'brake'
export const HOT_GPU = 7
export const UPSTREAM_GPU = 3

/** One reading per GPU. Only the thermal fault hits a single GPU. */
export const NODE_READINGS: Record<NodeState, Reading[]> = {
  healthy: HEALTHY.readings,
  thermal: HEALTHY.readings.map((reading, index) => {
    if (index === HOT_GPU) return THERMAL.reading
    if (index === UPSTREAM_GPU) {
      return { ...reading, temperature_gpu_c: SITE_VALUES.upstreamTempC }
    }
    return reading
  }),
  cap: HEALTHY.readings.map(() => POWER_CAP.reading),
  brake: HEALTHY.readings.map(() => POWER_BRAKE.reading),
}

export function shortMask(mask: string): string {
  const value = Number.parseInt(mask, 16)
  return value === 0 ? '0x0' : `0x${value.toString(16).padStart(2, '0')}`
}

export function powerText(reading: Reading): string {
  return `${Math.round(reading.power_draw_w)} / ${reading.power_limit_w} W`
}

export function readingText(reading: Reading): string {
  return `${reading.temperature_gpu_c} °C · ${powerText(reading)} · ${reading.clocks_sm_mhz} MHz · mask ${shortMask(reading.mask)}`
}

const healthyTemps = HEALTHY.readings.map((reading) => reading.temperature_gpu_c)
const healthyWatts = HEALTHY.readings.map((reading) => reading.power_draw_w)
const meanWatts = healthyWatts.reduce((sum, watts) => sum + watts, 0) / healthyWatts.length

export const HEALTHY_TEMP_TEXT = `${Math.min(...healthyTemps)} to ${Math.max(...healthyTemps)} °C`
export const HEALTHY_POWER_TEXT = `about ${Math.round(meanWatts / 10) * 10} / ${FULL_POWER} W`

export function stepIncrease(step: Step): string {
  return `+${Math.round(step.increase_pct)}%`
}

/** How many times longer a step takes than the healthy one. */
export function timesSlower(step: Step): string {
  return `${(step.total_ms / HEALTHY.step.total_ms).toFixed(1)} times`
}

/** Clock drop from full speed in percent, as the kit reports it. */
export function clockDrop(reading: Reading): string {
  return `${(((FULL_CLOCK - reading.clocks_sm_mhz) / FULL_CLOCK) * 100).toFixed(2)}%`
}

/** What the cube law estimates for a power limit. Real clocks can be lower. */
export function cubeLawClock(watts: number): number {
  return Math.round(FULL_CLOCK * Math.cbrt(watts / FULL_POWER))
}

const SMI_FIELDS =
  'index,temperature.gpu,power.draw,power.limit,clocks.sm,clocks_throttle_reasons.active'
export const SMI_COMMAND = `nvidia-smi --query-gpu=${SMI_FIELDS} --format=csv`

export function smiValues(reading: Reading): string {
  return `${reading.temperature_gpu_c}, ${reading.power_draw_w.toFixed(2)} W, ${reading.power_limit_w.toFixed(2)} W, ${reading.clocks_sm_mhz} MHz, ${reading.mask}`
}

export function smiOutput(readings: Reading[]): string {
  return [
    'index, temperature.gpu, power.draw [W], power.limit [W], clocks.sm [MHz], clocks_throttle_reasons.active',
    ...readings.map((reading, index) => `${index}, ${smiValues(reading)}`),
  ].join('\n')
}

export type EvidenceRow = { name: string; value: string; evidence: Evidence }

const READING_ROWS: [string, string, (reading: Reading) => string][] = [
  ['temperature_gpu_c', 'GPU temperature', (r) => `${r.temperature_gpu_c} °C`],
  ['clocks_sm_mhz', 'SM clock', (r) => `${r.clocks_sm_mhz} MHz`],
  ['power_draw_w', 'Power draw', (r) => `${Math.round(r.power_draw_w)} W`],
  ['power_limit_w', 'Power limit', (r) => `${r.power_limit_w} W`],
  ['event_reasons', 'Slowdown flag', (r) => shortMask(r.mask)],
]

function signalRow(source: Fault, field: string, name: string, value: string): EvidenceRow {
  const signal = source.signals.find((item) => item.field === field)
  if (!signal) throw new Error(`${source.id} has no signal ${field}`)
  return { name, value, evidence: signal.evidence }
}

function faultRows(source: TelemetryFault): EvidenceRow[] {
  return [
    ...READING_ROWS.map(([field, name, show]) =>
      signalRow(source, field, name, show(source.reading)),
    ),
    {
      name: 'Training step',
      value: `${source.step.total_ms} ms`,
      evidence: source.layers.L4.evidence,
    },
    { name: 'Where it starts', value: source.origin.part, evidence: source.origin.evidence },
  ]
}

const LOG_ROW: EvidenceRow = {
  name: 'Training log lines',
  value: 'tokens per second and rack power',
  evidence: { label: 'synthetic', note: 'Made up for this site to show the effect on a job.' },
}

const BANDWIDTH_ROW: EvidenceRow = {
  name: 'All-Reduce bandwidth table',
  value: 'every row',
  evidence: {
    label: 'synthetic',
    sources: ['https://github.com/NVIDIA/nccl-tests/blob/master/src/util.cu'],
    note: 'The bandwidth numbers are made up. The table layout follows the nccl-tests source code.',
  },
}

const HEALTHY_EVIDENCE = LIBRARY.platform.healthy_samples.evidence

export const EVIDENCE: Record<NodeState | 'rail', EvidenceRow[]> = {
  healthy: [
    { name: 'GPU temperature', value: HEALTHY_TEMP_TEXT, evidence: HEALTHY_EVIDENCE },
    { name: 'SM clock', value: `${FULL_CLOCK} MHz`, evidence: FACTS.full_clock_mhz.evidence },
    { name: 'Power draw', value: HEALTHY_POWER_TEXT, evidence: HEALTHY_EVIDENCE },
    { name: 'Power limit', value: `${FULL_POWER} W`, evidence: FACTS.max_power_limit_w.evidence },
    {
      name: 'Training step',
      value: `${HEALTHY.step.total_ms} ms`,
      evidence: FACTS.step_compute_ms.evidence,
    },
    BANDWIDTH_ROW,
    LOG_ROW,
  ],
  thermal: [
    ...faultRows(THERMAL),
    {
      name: `GPU ${UPSTREAM_GPU} temperature`,
      value: `${SITE_VALUES.upstreamTempC} °C`,
      evidence: { label: 'synthetic', note: 'Added by this site to show the airflow path.' },
    },
    LOG_ROW,
  ],
  cap: [...faultRows(POWER_CAP), LOG_ROW],
  brake: [
    ...faultRows(POWER_BRAKE),
    {
      name: 'Time for a PCIe card to cut power',
      value: '10 µs or less',
      evidence: {
        label: 'documented',
        sources: [
          'https://web.archive.org/web/20181109193739/https://pcisig.com/sites/default/files/specification_documents/Emergency%20Power%20Reduction%20Mechanism%20with%20PWRBRK%20Signal%20ECN.pdf',
        ],
        note: 'PCI-SIG limit for add-in cards. No public figure found for an SXM GPU.',
      },
    },
    {
      name: 'Hold-up time of one server PSU',
      value: '10 ms at up to 70% load',
      evidence: {
        label: 'documented',
        sources: [
          'https://powersupply.lpstek.com/wp-content/uploads/2021/05/CRPS_2000W_Specification_R2K0AXXXP_Rev_A_X_SS_20210205-1.pdf',
        ],
        note: 'One 2,000 W server PSU as an example. Other PSUs differ.',
      },
    },
    LOG_ROW,
  ],
  rail: [
    signalRow(RAIL, 'topology_link', 'GPU 3 to NIC 3', RAIL_LINK),
    { name: 'All-Reduce', value: `${RAIL.step.sync_ms} ms`, evidence: RAIL.layers.L3.evidence },
    { name: 'Training step', value: `${RAIL.step.total_ms} ms`, evidence: RAIL.layers.L4.evidence },
    { name: 'Where it starts', value: RAIL.origin.part, evidence: RAIL.origin.evidence },
    BANDWIDTH_ROW,
    LOG_ROW,
  ],
}
