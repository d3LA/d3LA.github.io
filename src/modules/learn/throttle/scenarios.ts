import {
  FULL_CLOCK,
  HEALTHY,
  HEALTHY_POWER_TEXT,
  HEALTHY_TEMP_TEXT,
  HOT_GPU,
  NODE_READINGS,
  POWER_BRAKE,
  POWER_CAP,
  SITE_VALUES,
  THERMAL,
  UPSTREAM_GPU,
  clockDrop,
  powerText,
  shortMask,
  timesSlower,
  type NodeState,
  type Reading,
  type Step,
} from '../../../data/faults'

export type GpuState = 'ok' | 'warm' | 'slow' | 'cap' | 'brake' | 'wait'

export type Scenario = {
  id: NodeState
  label: string
  mask: string
  summary: string
  fans: boolean[]
  failedPsus: number[]
  pwrBrk: boolean
  fleetCap: boolean
  step: Step
  computeMs: number[]
  gpus: { reading: Reading; state: GpuState }[]
}

const FANS_OK = [true, true, true, true, true, true]
const hot = THERMAL.reading
const cap = POWER_CAP.reading
const brake = POWER_BRAKE.reading

function thermalState(index: number): GpuState {
  if (index === HOT_GPU) return 'slow'
  return index === UPSTREAM_GPU ? 'warm' : 'wait'
}

export const scenarios: Scenario[] = [
  {
    id: 'healthy',
    label: 'Healthy P0',
    mask: '0x0',
    summary: `All fans OK, ${HEALTHY_TEMP_TEXT}, ${HEALTHY_POWER_TEXT} and ${FULL_CLOCK} MHz. All 8 GPUs finish compute together at ${HEALTHY.step.compute_ms} ms and enter All-Reduce sync with zero straggler wait.`,
    fans: FANS_OK,
    failedPsus: [],
    pwrBrk: false,
    fleetCap: false,
    step: HEALTHY.step,
    computeMs: HEALTHY.readings.map(() => HEALTHY.step.compute_ms),
    gpus: NODE_READINGS.healthy.map((reading) => ({ reading, state: 'ok' })),
  },
  {
    id: 'thermal',
    label: `Thermal Slowdown (${shortMask(hot.mask)})`,
    mask: shortMask(hot.mask),
    summary: `Front FAN 6 stalls and starves the right-hand lane. GPU 3 runs warm at ${SITE_VALUES.upstreamTempC} °C and ${FULL_CLOCK} MHz. GPU 7 reaches ${hot.temperature_gpu_c} °C and drops to ${powerText(hot)} and ${hot.clocks_sm_mhz} MHz. The other GPUs sit idle in red straggler wait on GPU 7.`,
    fans: [true, true, true, true, true, false],
    failedPsus: [],
    pwrBrk: false,
    fleetCap: false,
    step: THERMAL.step,
    computeMs: NODE_READINGS.thermal.map((_, index) =>
      index === HOT_GPU ? THERMAL.step.compute_ms : HEALTHY.step.compute_ms,
    ),
    gpus: NODE_READINGS.thermal.map((reading, index) => ({
      reading,
      state: thermalState(index),
    })),
  },
  {
    id: 'cap',
    label: `SW Power Cap (${shortMask(cap.mask)})`,
    mask: shortMask(cap.mask),
    summary: `Fleet Power Manager pushes a ${cap.power_limit_w} W Redfish cap via BMC. Silicon stays cool (${cap.temperature_gpu_c} °C), power hugs ${powerText(cap)} and clocks trim uniformly to ${cap.clocks_sm_mhz} MHz (${clockDrop(cap)} slower, no single straggler).`,
    fans: FANS_OK,
    failedPsus: [],
    pwrBrk: false,
    fleetCap: true,
    step: POWER_CAP.step,
    computeMs: NODE_READINGS.cap.map(() => POWER_CAP.step.compute_ms),
    gpus: NODE_READINGS.cap.map((reading) => ({ reading, state: 'cap' })),
  },
  {
    id: 'brake',
    label: `HW Power Brake (PWR_BRK# ${shortMask(brake.mask)})`,
    mask: shortMask(brake.mask),
    summary: `PSU 2 and PSU 3 fail and the system asserts PWR_BRK#. The GPU hardware cuts the clock to ${brake.clocks_sm_mhz} MHz and power falls to ${powerText(brake)} on every GPU. The job keeps running, with each step taking ${timesSlower(POWER_BRAKE.step)} as long.`,
    fans: FANS_OK,
    failedPsus: [2, 3],
    pwrBrk: true,
    fleetCap: false,
    step: POWER_BRAKE.step,
    computeMs: NODE_READINGS.brake.map(() => POWER_BRAKE.step.compute_ms),
    gpus: NODE_READINGS.brake.map((reading) => ({ reading, state: 'brake' })),
  },
]
