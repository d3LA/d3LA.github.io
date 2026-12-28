export type ScenarioId = 'healthy' | 'thermal' | 'powercap' | 'brake'

export type GpuTelemetry = {
  temp: number
  power: number
  limit: number
  clock: number
  state: 'ok' | 'warm' | 'slow' | 'cap' | 'brake' | 'wait'
}

export type Scenario = {
  id: ScenarioId
  label: string
  mask: string
  summary: string
  fans: boolean[]
  psuTrip: number | null
  pwrBrk: boolean
  fleetCap: boolean
  stepMs: number
  computeMs: number[]
  gpus: GpuTelemetry[]
}

const healthyGpu = (overrides: Partial<GpuTelemetry> = {}): GpuTelemetry => ({
  temp: 62,
  power: 672,
  limit: 700,
  clock: 1980,
  state: 'ok',
  ...overrides,
})

export const scenarios: Scenario[] = [
  {
    id: 'healthy',
    label: 'Healthy P0',
    mask: '0x0',
    summary:
      'All fans OK, 62 °C, 672/700 W, 1980 MHz. All 8 GPUs finish compute together at 70 ms and enter All-Reduce sync with zero straggler wait.',
    fans: [true, true, true, true, true, true],
    psuTrip: null,
    pwrBrk: false,
    fleetCap: false,
    stepMs: 100,
    computeMs: [70, 70, 70, 70, 70, 70, 70, 70],
    gpus: Array.from({ length: 8 }, () => healthyGpu()),
  },
  {
    id: 'thermal',
    label: 'Thermal Slowdown (0x60)',
    mask: '0x60',
    summary:
      'Front FAN 6 stalls and starves the right-hand lane. GPU 3 runs warm at 78 °C and 1980 MHz. GPU 7 hits 88 °C, drops to 488/700 W and 1395 MHz. The other GPUs sit idle in red straggler wait on GPU 7.',
    fans: [true, true, true, true, true, false],
    psuTrip: null,
    pwrBrk: false,
    fleetCap: false,
    stepMs: 120,
    computeMs: [70, 70, 70, 70, 70, 70, 70, 100],
    gpus: Array.from({ length: 8 }, (_, index) => {
      if (index === 7) {
        return healthyGpu({ temp: 88, power: 488, clock: 1395, state: 'slow' })
      }
      if (index === 3) {
        return healthyGpu({ temp: 78, state: 'warm' })
      }
      return healthyGpu({ state: 'wait' })
    }),
  },
  {
    id: 'powercap',
    label: 'SW Power Cap (0x04)',
    mask: '0x04',
    summary:
      'Fleet Power Manager pushes a 500 W Redfish cap via BMC. Silicon stays cool (55 °C), power hugs 498/500 W, clocks trim uniformly to 1605 MHz (~18% slower, no single straggler).',
    fans: [true, true, true, true, true, true],
    psuTrip: null,
    pwrBrk: false,
    fleetCap: true,
    stepMs: 110,
    computeMs: [82, 82, 82, 82, 82, 82, 82, 82],
    gpus: Array.from({ length: 8 }, () =>
      healthyGpu({ temp: 55, power: 498, limit: 500, clock: 1605, state: 'cap' }),
    ),
  },
  {
    id: 'brake',
    label: 'HW Power Brake (PWR_BRK# 0x80)',
    mask: '0x80',
    summary:
      'PSU 2 trips, PDB rail droops, CPLD asserts PWR_BRK# low in <100 µs (bypassing Linux), slamming clocks to 210 MHz so surviving PSUs do not hit OCP and crash the node.',
    fans: [true, true, true, true, true, true],
    psuTrip: 2,
    pwrBrk: true,
    fleetCap: false,
    stepMs: 160,
    computeMs: [140, 140, 140, 140, 140, 140, 140, 140],
    gpus: Array.from({ length: 8 }, () =>
      healthyGpu({ temp: 48, power: 210, clock: 210, state: 'brake' }),
    ),
  },
]
