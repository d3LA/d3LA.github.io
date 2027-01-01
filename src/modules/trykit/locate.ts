// Turns what the kit found into places on the drawing and plain words.
// It adds no rule of its own: the kit decides, this file explains.

export type Kind = 'gpu' | 'nic' | 'switch' | 'cpu' | 'nvswitch' | 'power' | 'cooling'
/** One part, such as gpu-3, or a whole kind, such as cooling. A link is nvlink-3. */
export type PartId = string

export type Mark = {
  tone: 'look' | 'slow' | 'wait' | 'ask'
  /** The place in the "Where to look" list. */
  order?: number
  word?: string
}

export type Place = { name: string; why: string }
export type Clue = { what: string; normal: string; now: string }

export type Problem = {
  tone: 'good' | 'watch' | 'bad'
  title: string
  why: string
  call: string
  look: Place[]
  clues: Clue[]
  marks: Record<PartId, Mark>
}

type GpuHealth = {
  index: number
  status: string
  reasons: string[]
  gpu_temp_c: number | null
  power_draw_w: number | null
  volatile_dram_uncorrectable: number | null
  remapping_failure: boolean | null
}

type Finding = { code: string; severity: string; message: string; gpu_index?: number | null; steps?: string[] }

type HourReading = {
  temperature_gpu_c: number
  power_draw_w: number
  power_limit_w: number
  clocks_sm_mhz: number
}

export type Answer = {
  health: { verdict: string; gpus: GpuHealth[]; findings: Finding[] } | null
  wiring: { status: string; findings: Finding[]; rail_map: { gpu_index: number; expected_nic: string | null }[] } | null
  links: {
    verdict: string
    readings: number
    gpus: { index: number; active_links: number; inactive_links: number[] }[]
    findings: Finding[]
  } | null
  hour: {
    gpu: number | null
    verdict: string
    worst: string
    drain: boolean
    readings: number
    now: HourReading
    before: HourReading | null
    why: string | null
  } | null
  /** Only for a pasted log. For the problems on the page the kit's own printout is saved. */
  report?: string
}

const ALL = [0, 1, 2, 3, 4, 5, 6, 7]
const OUT = 'Take the server out of service. Running jobs finish first.'
const WATCH = 'Keep it running and watch it.'
const AGAIN = 'Take another reading before you decide.'
const CLOCK = 'Working speed'

const number = (value: number) => value.toLocaleString('en-US')
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`)
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

function hourClues({ now, before }: NonNullable<Answer['hour']>): Clue[] {
  const row = (what: string, unit: string, pick: (reading: HourReading) => number): Clue => ({
    what,
    normal: before ? `${number(Math.round(pick(before)))} ${unit}` : 'Not in the log',
    now: `${number(Math.round(pick(now)))} ${unit}`,
  })
  return [
    row('Temperature', '°C', (reading) => reading.temperature_gpu_c),
    row(CLOCK, 'MHz', (reading) => reading.clocks_sm_mhz),
    row('Power used', 'W', (reading) => reading.power_draw_w),
    row('Power allowed', 'W', (reading) => reading.power_limit_w),
  ]
}

const COOLING: Place[] = [
  { name: 'Fans and air flow', why: 'Is every fan turning, and can cool air get in?' },
  { name: 'The heatsink on this GPU', why: 'The metal block that carries the heat away has to sit tight.' },
]

function hourProblem(hour: NonNullable<Answer['hour']>, gpu: number | null, everyGpu: boolean): Problem {
  const who = gpu === null ? 'One GPU' : `GPU ${gpu}`
  const which = everyGpu ? ALL : gpu === null ? [] : [gpu]
  const on = (mark: Mark) => Object.fromEntries(which.map((id) => [`gpu-${id}`, mark]))
  const clues = hourClues(hour)
  const unnamed = gpu === null ? ' The log does not say which GPU it is.' : ''

  switch (hour.worst) {
    case 'THERMAL_SLOWDOWN':
      return {
        tone: 'bad',
        title: `${who} is too hot, so it slowed itself down`,
        why: `A GPU that gets too warm works slower to protect itself. The log proves the heat. It cannot say which cooling part failed.${unnamed}`,
        call: 'Check the cooling first. Do not replace the GPU for heat alone.',
        look: COOLING,
        clues,
        marks: { cooling: { tone: 'look', order: 1 }, ...on({ tone: 'look', order: 2, word: 'too hot' }) },
      }
    case 'HW_POWER_BRAKE':
      return {
        tone: 'bad',
        title: `The power system told ${everyGpu ? 'every GPU' : gpu === null ? 'a GPU' : who} to brake`,
        why: `The server can order its GPUs to slow down hard when it may not have enough power.${unnamed}`,
        call: 'Check the power right away.',
        look: [
          { name: 'Power supplies', why: 'Two or more failed ones can set off the brake.' },
          { name: 'The power coming into the building', why: 'A problem there can do it too.' },
        ],
        clues,
        marks: { power: { tone: 'look', order: 1 }, ...on({ tone: 'slow', word: 'braking' }) },
      }
    case 'SW_POWER_CAP':
      if (!hour.before || hour.now.power_limit_w >= hour.before.power_limit_w) {
        return {
          tone: 'watch',
          title: `${who} reached its power limit`,
          why: `The GPU wants more power than its limit allows, so it works slower.${unnamed}`,
          call: 'Check if this limit is the usual one for this server.',
          look: [{ name: 'The power limit setting', why: 'Compare it with a server that does the same work.' }],
          clues,
          marks: on({ tone: 'slow', word: 'at its limit' }),
        }
      }
      return {
        tone: 'watch',
        title: `A power limit is holding ${everyGpu ? 'every GPU' : gpu === null ? 'a GPU' : who} back`,
        why: `Someone, or a program, allowed less power than usual. This reading points to a setting.${unnamed}`,
        call: 'Find out who set the limit and if it was on purpose.',
        look: [{ name: 'The power limit setting', why: 'It is a number in software, so there is no part to pull.' }],
        clues,
        marks: on({ tone: 'slow', word: 'held back' }),
      }
    case 'HW_SLOWDOWN_UNKNOWN':
    case 'SLOW_CLOCK_UNKNOWN':
      return {
        tone: hour.drain ? 'bad' : 'watch',
        title: `${who} is slow and does not say why`,
        why: `No warning in the log names the cause.${unnamed}`,
        call: hour.drain ? OUT : WATCH,
        look: [
          { name: 'Power', why: 'Look for a short power problem at the same time.' },
          { name: 'This GPU', why: 'Compare it with the other seven.' },
        ],
        clues,
        marks: { power: { tone: 'ask', order: 1 }, ...on({ tone: 'ask', order: 2, word: 'slow' }) },
      }
    case 'UNKNOWN':
      return {
        tone: 'watch',
        title: 'This log does not show enough',
        why: `${hour.why ?? 'A value is missing.'}${unnamed}`,
        call: 'Take more readings while the GPU is working.',
        look: [],
        clues,
        marks: on({ tone: 'ask', word: 'not sure' }),
      }
    default:
      return healthy(`The kit went through all ${hour.readings} readings and saw no slowdown warning.${unnamed}`, clues)
  }
}

function healthy(why: string, clues: Clue[]): Problem {
  return { tone: 'good', title: 'No fault found', why, call: 'Keep it running.', look: [], clues, marks: {} }
}

function gpuProblem(gpu: GpuHealth, all: GpuHealth[]): Problem {
  const name = `GPU ${gpu.index}`
  const others = all.filter((item) => item.index !== gpu.index && item.status === 'HEALTHY')
  const usual = (pick: (item: GpuHealth) => number | null, unit: string) => {
    const values = others.map(pick).filter((value) => value !== null)
    return values.length ? `${number(Math.round(middle(values)))} ${unit}` : 'No other GPU to compare'
  }
  const heat: Clue[] =
    gpu.gpu_temp_c === null
      ? []
      : [{ what: 'Temperature', normal: usual((item) => item.gpu_temp_c, '°C'), now: `${gpu.gpu_temp_c} °C` }]
  const part = `gpu-${gpu.index}`
  const reasons = gpu.reasons.map(sentence).join(' ')

  if (gpu.status === 'DRAIN_THERMAL') {
    return {
      tone: 'bad',
      title: `${name} is too hot, so it slowed itself down`,
      why: 'A GPU that gets too warm works slower to protect itself. The log proves the heat. It cannot say which cooling part failed.',
      call: OUT,
      look: COOLING,
      clues: heat,
      marks: { cooling: { tone: 'look', order: 1 }, [part]: { tone: 'look', order: 2, word: 'too hot' } },
    }
  }
  if (gpu.status === 'DRAIN_RMA') {
    const errors = gpu.volatile_dram_uncorrectable
    return {
      tone: 'bad',
      title: `The memory of ${name} is failing`,
      why: 'A GPU can swap a bad piece of memory for a spare one. This one found errors it cannot repair.',
      call: `${OUT} Then replace the GPU.`,
      look: [{ name, why: 'Its memory is built in, so the whole GPU gets replaced.' }],
      clues: [
        ...(errors === null ? [] : [{ what: 'Errors it could not repair', normal: '0', now: String(errors) }]),
        ...(gpu.remapping_failure ? [{ what: 'Swap for spare memory', normal: 'Works', now: 'Failed' }] : []),
      ],
      marks: { [part]: { tone: 'look', order: 1, word: 'failing' } },
    }
  }
  const unsure = gpu.status === 'UNKNOWN'
  return {
    tone: 'watch',
    title: unsure ? `The log does not show enough about ${name}` : `Keep an eye on ${name}`,
    why: `The kit says: ${reasons}`,
    call: unsure ? AGAIN : WATCH,
    look: [],
    clues: heat,
    marks: { [part]: { tone: 'ask', word: unsure ? 'not sure' : 'watch' } },
  }
}

/** A finding without its own words here still shows the kit's message. */
function findingProblem(finding: Finding, answer: Answer): Problem {
  const gpu = finding.gpu_index ?? null
  const name = gpu === null ? 'a GPU' : `GPU ${gpu}`
  const tone = finding.severity === 'FAIL' ? 'bad' : 'watch'
  const call = finding.severity === 'FAIL' ? OUT : finding.severity === 'UNKNOWN' ? AGAIN : WATCH
  const base: Problem = {
    tone,
    title: gpu === null ? 'The kit found something to check' : `The kit found something at ${name}`,
    why: `The kit says: ${sentence(finding.message)}`,
    call,
    look: (finding.steps ?? []).slice(0, 2).map((step) => ({ name: 'From the kit', why: step })),
    clues: [],
    marks: gpu === null ? {} : { [`gpu-${gpu}`]: { tone: tone === 'bad' ? 'look' : 'ask' } },
  }

  if (finding.severity === 'UNKNOWN') {
    return { ...base, title: gpu === null ? 'This log does not show enough' : `The log does not show enough about ${name}` }
  }

  if (finding.code === 'NIC_OFF_PCIE' || finding.code === 'NIC_MISSING') {
    const lost = finding.code === 'NIC_OFF_PCIE'
    const rails = answer.wiring?.rail_map ?? []
    const cards = rails.filter((rail) => rail.expected_nic).length
    const clues = [{ what: 'Network cards the GPUs can reach', normal: String(rails.length), now: String(cards) }]
    const where = gpu === null ? '' : ` next to GPU ${gpu}`
    const marks: Problem['marks'] = gpu === null ? {} : { [`nic-${gpu}`]: { tone: 'ask', order: 1, word: 'missing' } }
    if (!lost && finding.steps?.[0]?.startsWith('PCIe still sees every card')) {
      return {
        ...base,
        title: `The GPUs cannot reach ${gpu === null ? 'a network card' : `the network card${where}`}`,
        why: 'The server still sees the card, but the card is missing from the wiring log.',
        call: 'Take another reading now, before anyone pulls the card.',
        look: [{ name: `The network card${where}`, why: 'Check its driver and its firmware first.' }],
        clues,
        marks,
      }
    }
    if (!lost) {
      return {
        ...base,
        title: gpu === null ? 'A network card is missing from the log' : `The network card next to ${name} is missing from the log`,
        why: 'The GPUs cannot reach the card. This log alone cannot say if the card is broken or if its software stopped.',
        call: 'Check if the server itself still sees the card before anyone opens it.',
        look: [{ name: `The network card${where}`, why: 'The command lspci shows if the server still sees it.' }],
        clues,
        marks,
      }
    }
    return {
      ...base,
      title: gpu === null ? 'A network card has disappeared' : `The network card next to GPU ${gpu} has disappeared`,
      why: `The server no longer sees the card at all, so this needs a person at the server.${
        gpu !== null && gpu < 7 ? ' The cards after it moved up a number.' : ''
      }`,
      look: [
        { name: `The network card${where}`, why: 'Save the logs first. Then take it out, put it back in and check again.' },
        { name: 'What it plugs into', why: 'The slot, the cable or the PCIe switch behind it.' },
      ],
      clues,
      marks:
        gpu === null
          ? {}
          : {
              [`nic-${gpu}`]: { tone: 'look', order: 1, word: 'gone' },
              [`pcie-${gpu}`]: { tone: 'look' },
              [`switch-${gpu}`]: { tone: 'look', order: 2 },
            },
    }
  }

  if (finding.code.startsWith('NVLINK') && gpu !== null) {
    const state = answer.links?.gpus.find((item) => item.index === gpu)
    const total = state ? state.active_links + state.inactive_links.length : 0
    const down = finding.code === 'NVLINK_INACTIVE'
    return {
      ...base,
      title: down ? `${name} lost a link to the other GPUs` : `Check the links of ${name}`,
      why: down
        ? `The GPUs share their results over fast links called NVLink. ${
            state && state.inactive_links.length > 1 ? `${state.inactive_links.length} of them are` : 'One of them is'
          } down and stayed down.`
        : base.why,
      look: down
        ? [{ name: `${name} and its connection`, why: 'When only one GPU has a link down, start at that GPU.' }]
        : base.look,
      clues: state ? [{ what: 'Links that work', normal: `${total} of ${total}`, now: `${state.active_links} of ${total}` }] : [],
      marks: {
        [`gpu-${gpu}`]: { tone: down ? 'look' : 'ask', order: down ? 1 : undefined, word: down ? 'link down' : 'check' },
        [`nvlink-${gpu}`]: { tone: down ? 'look' : 'ask' },
      },
    }
  }

  if (gpu !== null && finding.code.startsWith('RAIL')) {
    return {
      ...base,
      title: `${name} and its network card are too far apart`,
      why: `Their data takes a longer way through the server. ${base.why}`,
      marks: { [`gpu-${gpu}`]: { tone: 'look' }, [`pcie-${gpu}`]: { tone: 'look' } },
    }
  }
  return base
}

/** The kit says: links down on several GPUs to one NVSwitch point to that NVSwitch. The log does not name the chip. */
function linksProblem(gpus: number[], all: number): Problem {
  return {
    tone: 'bad',
    title: `${gpus.length} GPUs lost links to each other`,
    why: 'The GPUs share their results over fast links called NVLink. Some of them are down on several GPUs and stayed down.',
    call: OUT,
    look: [
      { name: 'The NVSwitch chips', why: 'If the lost links all go to one of these chips, start there.' },
      { name: 'The marked GPUs', why: 'If they go to different chips, check every GPU and its connection.' },
    ],
    clues: [{ what: 'GPUs with every link up', normal: String(all), now: String(all - gpus.length) }],
    marks: {
      nvswitch: { tone: 'ask', order: 1 },
      ...Object.fromEntries(
        gpus.flatMap((gpu): [PartId, Mark][] => [
          [`gpu-${gpu}`, { tone: 'look', order: 2, word: 'link down' }],
          [`nvlink-${gpu}`, { tone: 'look' }],
        ]),
      ),
    },
  }
}

export type Context = { gpu?: number | null; everyGpu?: boolean }

const RANK = { bad: 0, watch: 1, good: 2 }

/** Every problem the kit found, the worst one first. */
export function locate(answer: Answer, { gpu = null, everyGpu = false }: Context = {}): Problem[] {
  const problems: Problem[] = []
  const { health, wiring, links, hour } = answer
  for (const item of health?.gpus ?? []) {
    if (item.status !== 'HEALTHY') problems.push(gpuProblem(item, health!.gpus))
  }
  const findings = [...(health?.findings ?? []), ...(wiring?.findings ?? []), ...(links?.findings ?? [])]
  const down = findings.filter((finding) => finding.code === 'NVLINK_INACTIVE').map((finding) => finding.gpu_index!)
  if (down.length > 1) problems.push(linksProblem(down, links!.gpus.length))
  const far = new Set<number>()
  for (const finding of findings) {
    if (finding.code === 'TOPOLOGY_OK' || finding.severity === 'PASS') continue
    if (finding.code === 'NVLINK_INACTIVE' && down.length > 1) continue
    // The kit writes one finding for every far card. The page needs one per GPU.
    if (finding.code.startsWith('RAIL') && typeof finding.gpu_index === 'number') {
      if (far.has(finding.gpu_index)) continue
      far.add(finding.gpu_index)
    }
    problems.push(findingProblem(finding, answer))
  }
  if (hour && (hour.worst !== 'HEALTHY' || !problems.length)) {
    problems.push(hourProblem(hour, hour.gpu ?? gpu, everyGpu))
  }
  if (!problems.length) {
    const temps = (health?.gpus ?? []).map((item) => item.gpu_temp_c).filter((value) => value !== null)
    const clues: Clue[] = []
    if (temps.length) {
      const range = `${Math.min(...temps)} to ${Math.max(...temps)} °C`
      clues.push({ what: 'Temperature of the GPUs', normal: 'About the same', now: range })
    }
    const read = [health && 'health', wiring && 'wiring', links && 'links'].filter(Boolean)
    const logs = `${read.join(' and ')} ${read.length > 1 ? 'logs' : 'log'}`
    problems.push(healthy(`The kit read the ${logs} and sees nothing wrong.`, clues))
  }
  return problems.sort((a, b) => RANK[a.tone] - RANK[b.tone])
}

/** The number each network card has in the log, by the GPU next to it. */
export function cardNames(answer: Answer): Record<number, string> {
  const rails = answer.wiring?.rail_map ?? []
  return Object.fromEntries(
    rails.filter((rail) => rail.expected_nic).map((rail) => [rail.gpu_index, rail.expected_nic!.replace('NIC', 'NIC ')]),
  )
}
