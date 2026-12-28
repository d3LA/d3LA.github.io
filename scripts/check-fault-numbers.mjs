// Fails when a page contains a fault number typed by hand.
// Pages must read fault numbers through src/data/faults.ts.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = join(import.meta.dirname, '..')
const library = JSON.parse(readFileSync(join(root, 'src/data/fault-library.json'), 'utf8'))
const allowed = new Set(['src/data/faults.ts'])

// Values an older version of the site showed by mistake.
const RETIRED = [
  ['615 MHz', /\b615\s*MHz/g],
  ['0x60', /\b0x0*60\b/g],
  ['450 MHz', /\b450\s*MHz/g],
]

const escape = (value) => String(value).replace('.', '\\.')
const patterns = new Map(RETIRED)
const add = (name, source) => patterns.set(name, new RegExp(source, 'g'))

const healthyTemps = library.healthy.readings.map((reading) => reading.temperature_gpu_c)
const fullPower = library.platform.facts.max_power_limit_w.value
const readings = [
  ...library.healthy.readings,
  ...library.faults.flatMap((fault) => (fault.reading ? [fault.reading] : [])),
]

for (const reading of readings) {
  const clock = reading.clocks_sm_mhz
  // A bare 450 could be a drawing coordinate, so short clocks need their unit.
  add(`${clock} MHz`, clock >= 1000 ? `\\b${clock}\\b` : `\\b${clock}\\s*MHz`)

  for (const watts of new Set([reading.power_draw_w, Math.round(reading.power_draw_w)])) {
    add(`${watts} W`, `\\b${escape(watts)}(\\.0+)?\\s*(/\\s*\\d+\\s*)?W\\b`)
  }
  if (reading.power_limit_w !== fullPower) {
    add(`${reading.power_limit_w} W`, `\\b${reading.power_limit_w}\\s*W\\b`)
  }

  const temp = reading.temperature_gpu_c
  // Healthy temperatures are too common to treat as a fault number.
  if (temp < Math.min(...healthyTemps) || temp > Math.max(...healthyTemps)) {
    add(`${temp} °C`, `\\b${temp}\\s*°C`)
  }

  const mask = Number.parseInt(reading.mask, 16)
  if (mask > 0) add(`0x${mask.toString(16)}`, `\\b0x0*${mask.toString(16)}\\b`)
}

// The rail reading is a fault value too, and an older version showed SYS.
add('GPU 3 to NIC 3 label', 'GPU 3 (↔|to) NIC 3 (=|reads|reading) (SYS|NODE|PHB|PXB)\\b')

for (const { step } of [library.healthy, ...library.faults]) {
  for (const ms of [step.total_ms, step.compute_ms, step.sync_ms]) {
    add(`${ms} ms`, `(?<![\\d.])${escape(ms)}\\s*ms\\b`)
  }
}

const problems = []
for (const entry of readdirSync(join(root, 'src'), { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue
  const file = relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/')
  if (allowed.has(file)) continue
  const text = readFileSync(join(root, file), 'utf8')
  for (const [name, pattern] of patterns) {
    for (const match of text.matchAll(pattern)) {
      const line = text.slice(0, match.index).split('\n').length
      problems.push(`${file}:${line}  ${name}`)
    }
  }
}

if (problems.length > 0) {
  console.error('FAIL  fault numbers typed by hand. Read them from src/data/faults.ts instead:')
  for (const problem of problems.sort()) console.error(`  ${problem}`)
  process.exit(1)
}
console.log(`PASS  no typed fault numbers (${patterns.size} values checked)`)
