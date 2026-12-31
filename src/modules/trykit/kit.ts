import sampleList from './samples.json'

/** One text change in an input file. `file` is the position of the file in the command. */
export type Edit = { file: number; after?: string; find: string; replace: string; all?: boolean }

export type Change = { label: string; result: string; edits: Edit[] }

export type Sample = {
  id: string
  title: string
  summary: string
  /** The files open at the first line with this text. */
  look?: string
  argv: string[]
  changes: Change[]
}

/** What one run needs: the command and the text of every input file. */
export type Job = { argv: string[]; files: Record<string, string> }

export type Run = { code: number; report: string; json: string; ms: number }

export type ToWorker =
  | { type: 'start'; code: Record<string, string> }
  | ({ type: 'run'; id: number } & Job)

export type FromWorker =
  | { type: 'progress'; percent: number }
  | { type: 'ready' }
  | { type: 'failed'; message: string }
  | ({ type: 'result'; id: number } & Run)

export const samples: Sample[] = sampleList

export function inputFiles(sample: Sample): string[] {
  return sample.argv.filter((arg) => arg.startsWith('fixtures/'))
}

/** The same rule as apply_edit in scripts/kit_bundle.py, which checks every change. */
export function applyEdit(text: string, { after, find, replace, all }: Edit): string {
  if (all) return text.replaceAll(find, () => replace)
  const start = after === undefined ? 0 : text.indexOf(after)
  const at = start < 0 ? -1 : text.indexOf(find, start)
  return at < 0 ? text : text.slice(0, at) + replace + text.slice(at + find.length)
}

/** The command as the README writes it: options, and files that follow them, start a new line. */
export function commandText(argv: string[], asJson: boolean): string {
  const words = asJson ? [...argv, '--json'] : argv
  const parts = words.map((word, at) => {
    const isFile = at > 1 && word.startsWith('fixtures/') && !words[at - 1].startsWith('--')
    return (isFile || word.startsWith('--') ? ' \\\n    ' : ' ') + word
  })
  return `$ gpu-triage${parts.join('')}`
}

export type Verdict = { word: string; tone: 'good' | 'watch' | 'bad'; action: string }

/** Reads the first line and the ACTION line of the report. */
export function readVerdict({ code, report }: Run): Verdict {
  const word = report.match(/^(?:(?:NODE|NVLINK) \S+\s+TRIAGE|THROTTLE)\s+([A-Z]+)/)?.[1]
  if (!word) return { word: 'NOT READ', tone: 'watch', action: report.trim().split('\n').at(-1) ?? '' }
  const action = report.match(/^ACTION\s+(.+)$/m)?.[1] ?? ''
  // UNKNOWN (exit 3) is a gap in the reading. It asks for another reading or a healthy copy.
  const watch = word === 'WARN' || word === 'UNKNOWN' || action.startsWith('watch')
  return { word, tone: watch ? 'watch' : code === 0 ? 'good' : 'bad', action }
}

/** Says which lines differ, or where the first difference is when lines were added or removed. */
export function changedLines(before: string, now: string): string {
  const old = before.split('\n')
  const lines = now.split('\n')
  const numbers = lines.flatMap((line, row) => (line === old[row] ? [] : [row + 1]))
  if (old.length !== lines.length) return `Changed from line ${numbers[0] ?? lines.length}.`
  if (numbers.length === 1) return `Changed line: ${numbers[0]}.`
  if (numbers.length > 8) return `Changed lines: ${numbers.length}, from line ${numbers[0]}.`
  return `Changed lines: ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}.`
}
