import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import saved from '../../data/fault-cases.json'
import { FACTS, HEALTHY, POWER_BRAKE, POWER_CAP, THERMAL, type Step } from '../../data/faults'
import { cardNames, locate, type Answer, type Kind, type Mark, type Problem } from './locate'
import { ServerMap } from './ServerMap'
import { applyEdit, type Change, type Run } from './kit'
import changeList from './changes.json'
import { KitBench } from './KitBench'
import { ReadButton } from './ReadButton'
import { useKitReader, type Seen } from './useKitReader'
import './trykit.css'

type CaseId = keyof typeof saved.cases
type Case = { fault?: string; gpu?: number; look?: string; argv: string[]; files: Record<string, string>; answer: Answer; run: Run }
/** The visitor's own version of a log, and what the kit said about it. */
type Edited = { files: Record<string, string>; applied?: Change; seen: Seen | null; unread: boolean }

const CASES = saved.cases as unknown as Record<CaseId, Case>
const CHANGES = changeList as Record<CaseId, Change[]>
const MEMORY_SOURCE =
  'https://docs.nvidia.com/deploy/a100-gpu-mem-error-mgmt/response-to-uncorrectable-contained-ecc-errors.html'
const STEPS: Record<string, Step> = Object.fromEntries(
  [THERMAL, POWER_BRAKE, POWER_CAP].map((fault) => [fault.id, fault.step]),
)
const GPUS = [0, 1, 2, 3, 4, 5, 6, 7]

const PICKS: { id: CaseId; label: string; job?: string; source?: string }[] = [
  { id: 'too-hot', label: 'A GPU gets too hot' },
  {
    id: 'lost-card',
    label: 'A network card disappears',
    job: 'This GPU has no network card of its own now. A job that runs on many servers can slow down or stop here.',
  },
  {
    id: 'lost-link',
    label: 'A link between GPUs goes down',
    job: 'The GPUs share their results over these links after every small step of the job. The log cannot say how much time the lost link costs.',
  },
  {
    id: 'bad-memory',
    label: 'The memory of a GPU fails',
    job: 'A program that hits an error like this gets stopped.',
    source: MEMORY_SOURCE,
  },
  { id: 'power-brake', label: 'The power system brakes the GPUs' },
  { id: 'power-limit', label: 'Someone lowers the power limit' },
  { id: 'healthy', label: 'A healthy server' },
]

const PARTS: { kind: Kind; name: string; text: string }[] = [
  { kind: 'gpu', name: 'GPU', text: 'The chip that does the AI math. This server has eight.' },
  { kind: 'nic', name: 'NIC', text: 'The network card. It carries data to and from other servers.' },
  { kind: 'switch', name: 'PCIe switch', text: 'Links a GPU, its network card and the CPU.' },
  { kind: 'nvswitch', name: 'NVSwitch', text: 'Four chips that link all eight GPUs together.' },
  { kind: 'cpu', name: 'CPU', text: 'Runs the server and hands out the work.' },
  { kind: 'power', name: 'Power supplies', text: 'Feed every part with power from the building.' },
  {
    kind: 'cooling',
    name: 'Fans',
    text: `Blow the heat away. One GPU can use up to ${FACTS.max_power_limit_w.value} watts.`,
  },
]

const SAMPLES: { id: CaseId; label: string }[] = [
  { id: 'too-hot', label: 'Too hot' },
  { id: 'lost-link', label: 'Lost link' },
  { id: 'bad-memory', label: 'Bad memory' },
  { id: 'healthy', label: 'Healthy' },
]

const PHONE = '(max-width: 640px)'

function usePhone(): boolean {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(PHONE)
      query.addEventListener('change', change)
      return () => query.removeEventListener('change', change)
    },
    () => window.matchMedia(PHONE).matches,
  )
}

function JobBars({ step, gpu }: { step: Step | null; gpu: number }) {
  const longest = Math.max(HEALTHY.step.total_ms, step?.total_ms ?? 0)
  const healthy = { name: 'Healthy', work: HEALTHY.step.compute_ms, wait: 0, share: HEALTHY.step.sync_ms }
  const rows = !step
    ? [healthy]
    : step.wait_ms > 0
      ? [
          healthy,
          { name: `GPU ${gpu}, too hot`, work: step.compute_ms, wait: 0, share: step.sync_ms },
          { name: 'The other seven', work: HEALTHY.step.compute_ms, wait: step.wait_ms, share: step.sync_ms },
        ]
      : [healthy, { name: 'All eight, slowed', work: step.compute_ms, wait: 0, share: step.sync_ms }]

  return (
    <div className="ff-bars">
      {rows.map((row) => (
        <div key={row.name} className="ff-bar-row">
          <span>{row.name}</span>
          <span className="ff-bar">
            {(['work', 'wait', 'share'] as const).map((part) =>
              row[part] ? (
                <span key={part} className={`is-${part}`} style={{ width: `${(row[part] / longest) * 100}%` }} />
              ) : null,
            )}
          </span>
          <span className="ff-ms">{Math.round(row.work + row.wait + row.share)} ms</span>
        </div>
      ))}
      <div className="ff-key">
        <span><i className="is-work" />work</span>
        {step && step.wait_ms > 0 ? <span><i className="is-wait" />wait</span> : null}
        <span><i className="is-share" />share results</span>
      </div>
    </div>
  )
}

function jobText(step: Step | undefined): string {
  if (!step) return 'All eight GPUs work at the same speed, so none of them waits.'
  const times = `One small step of the job takes ${Math.round(step.total_ms)} ms, up from ${HEALTHY.step.total_ms} ms.`
  return step.wait_ms > 0
    ? `The eight GPUs share their results after every small step, so seven healthy ones wait for the slow one. ${times}`
    : `Every GPU is slower, so the whole job is slower. ${times}`
}

function describe(problem: Problem | null): string {
  if (!problem) return 'Drawing of a server with eight GPUs. Nothing is marked.'
  const places = problem.look.map((place, at) => `${at + 1}, ${place.name}`).join('. ')
  return `Drawing of a server with eight GPUs. ${problem.title}.${places ? ` Where to look: ${places}.` : ''}`
}

export function FaultFinder() {
  const [mode, setMode] = useState<'pick' | 'paste'>('pick')
  const [caseId, setCaseId] = useState<CaseId>('too-hot')
  const [text, setText] = useState('')
  const [at, setAt] = useState(0)
  const [part, setPart] = useState<Kind | null>(null)
  const phone = usePhone()
  const [pasted, setPasted] = useState<Seen | null>(null)
  const [edits, setEdits] = useState<Partial<Record<CaseId, Edited>>>({})
  const reader = useKitReader()
  const board = useRef<HTMLElement>(null)
  const bench = useRef<HTMLElement>(null)
  const held = useRef<{ part: Element; top: number } | null>(null)

  const picked = CASES[caseId]
  const edited = edits[caseId]
  const isPick = mode === 'pick'
  const step = picked.fault ? STEPS[picked.fault] : undefined
  const everyGpu = step !== undefined && step.wait_ms === 0
  const seen = isPick ? (edited?.seen ?? null) : pasted
  const ownAnswer = seen && !('problem' in seen.answer) ? seen.answer : null
  const refused = seen && 'problem' in seen.answer ? seen.answer.problem : null
  // Until the kit reads a changed log, the drawing keeps showing the last thing it did read.
  const isStart = isPick && !seen
  const answer = isStart ? picked.answer : ownAnswer
  // The log is from one GPU. The fault library knows that this fault slows all eight.
  const sameFault = answer?.hour?.worst === picked.answer.hour?.worst
  const context = isPick ? { gpu: picked.gpu, everyGpu: everyGpu && sameFault } : {}
  const problems = answer ? locate(answer, context) : []
  const problem = problems[Math.min(at, problems.length - 1)] ?? null
  const { busy } = reader

  // The text above can change its height. What the reader just used stays where it is.
  function hold(selector: string) {
    const part = bench.current?.querySelector(selector)
    held.current = part ? { part, top: part.getBoundingClientRect().top } : null
  }
  useLayoutEffect(() => {
    if (!held.current) return
    const moved = held.current.part.getBoundingClientRect().top - held.current.top
    held.current = null
    if (moved) window.scrollBy({ top: moved, behavior: 'instant' })
  })

  function edit(change: Edited | undefined, used: string) {
    hold(used)
    setAt(0)
    setEdits((all) => ({ ...all, [caseId]: change }))
  }

  async function readEdited(files: Record<string, string>, used: string, applied?: Change) {
    const id = caseId
    const next = await reader.ask({ type: 'look', argv: picked.argv, files })
    if (!next) return
    hold(used)
    setAt(0)
    setEdits((all) => (all[id]?.files === files ? { ...all, [id]: { files, applied, seen: next, unread: false } } : all))
  }

  function type(name: string, text: string) {
    const files = { ...(edited?.files ?? picked.files), [name]: text }
    const same = Object.keys(files).every((file) => files[file] === picked.files[file])
    edit(same ? undefined : { files, seen: edited?.seen ?? null, unread: true }, '.kit-file')
  }

  function apply(change: Change) {
    const files = { ...picked.files }
    const names = Object.keys(files)
    for (const item of change.edits) files[names[item.file]] = applyEdit(files[names[item.file]], item)
    edit({ files, applied: change, seen: edited?.seen ?? null, unread: true }, '.ff-changes')
    void readEdited(files, '.ff-changes', change)
  }

  function showDrawing() {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0
    const top = (board.current?.getBoundingClientRect().top ?? 0) - header - 12
    window.scrollBy({ top, behavior: calm ? 'instant' : 'smooth' })
  }

  function pick(id: CaseId) {
    setCaseId(id)
    setAt(0)
  }

  const marks: Record<string, Mark> = { ...problem?.marks }
  /** A number in the list has the color of the same number on the drawing. */
  const placeClass = (order: number) => {
    const mark = Object.values(marks).find((item) => item.order === order)
    const unsure = mark ? mark.tone === 'ask' : problem?.tone === 'watch' || Object.values(marks).some((item) => item.tone === 'ask')
    return [mark ? '' : 'is-outside', unsure ? 'is-unsure' : ''].join(' ').trim() || undefined
  }
  if (isStart && step && step.wait_ms > 0) {
    for (const gpu of GPUS) marks[`gpu-${gpu}`] ??= { tone: 'wait', word: 'waits' }
  }
  const tapped = PARTS.find((item) => item.kind === part)
  const { job, source } = PICKS.find((item) => item.id === caseId)!
  const label = (item: (typeof PICKS)[number]) => (edits[item.id] ? `${item.label} (changed)` : item.label)

  const status =
    problem?.title ??
    (busy
      ? 'Reading your log'
      : refused
        ? 'The kit could not read this text'
        : 'Paste a log and the server shows where to look')
  const under =
    problem?.why ??
    (refused === 'not-a-log'
      ? 'It does not look like something nvidia-smi prints. Try one of the samples to see how a log looks.'
      : refused
        ? `The kit says: ${refused}`
        : 'Nothing leaves this browser.')

  return (
    <div className="ff">
      <fieldset className="ff-servers">
        <legend>Server</legend>
        <button type="button" className="btn is-on" aria-pressed="true">
          H100 or H200, 8 GPUs
        </button>
        <button type="button" className="btn" disabled>
          GB200, later
        </button>
      </fieldset>

      <div className="ff-stage">
        <section ref={board} className="card ff-board" aria-label="The server">
          <div className={`ff-status is-${problem?.tone ?? 'plain'}`} role="status">
            <h2>{status}</h2>
            <p>{under}</p>
          </div>

          <ServerMap
            marks={marks}
            cards={answer ? cardNames(answer) : {}}
            picked={part}
            onPick={(kind) => setPart(kind === part ? null : kind)}
            narrow={phone}
            label={describe(problem)}
          />

          <p className="ff-tapped">
            {tapped ? (
              <>
                <strong>{tapped.name}:</strong> {tapped.text}
              </>
            ) : (
              <span className="muted">Tap a part to see what it does.</span>
            )}
          </p>

          <div className="ff-tabs" role="group" aria-label="How to start">
            <button
              type="button"
              className={`btn${mode === 'pick' ? ' is-on' : ''}`}
              aria-pressed={mode === 'pick'}
              onClick={() => {
                setMode('pick')
                setAt(0)
              }}
            >
              Pick a problem
            </button>
            <button
              type="button"
              className={`btn${mode === 'paste' ? ' is-on' : ''}`}
              aria-pressed={mode === 'paste'}
              onClick={() => {
                setMode('paste')
                setAt(0)
              }}
            >
              Paste a log
            </button>
          </div>

          {isPick && phone ? (
            <select
              id="ff-problem"
              aria-label="Problem"
              value={caseId}
              onChange={(event) => pick(event.target.value as CaseId)}
            >
              {PICKS.map((item) => (
                <option key={item.id} value={item.id}>
                  {label(item)}
                </option>
              ))}
            </select>
          ) : isPick ? (
            <div className="ff-picks">
              {PICKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn${item.id === caseId ? ' is-on' : ''}`}
                  aria-pressed={item.id === caseId}
                  onClick={() => pick(item.id)}
                >
                  {label(item)}
                </button>
              ))}
            </div>
          ) : (
            <div className="ff-paste">
              <div className="toolbar">
                <span className="muted">Try a sample:</span>
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="btn"
                    disabled={busy}
                    onClick={() => {
                      setText(Object.values(CASES[sample.id].files).join('\n'))
                      setPasted(null)
                    }}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
              <label htmlFor="ff-log">Your log</label>
              <textarea
                id="ff-log"
                className="learn-log"
                value={text}
                placeholder="Paste what nvidia-smi printed"
                // The answer has to belong to the text in the box.
                readOnly={busy}
                onChange={(event) => {
                  setText(event.target.value)
                  if (pasted) setPasted(null)
                }}
                wrap="off"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
              />
              <ReadButton
                reader={reader}
                disabled={!text.trim()}
                done={pasted !== null}
                onRead={() => {
                  setAt(0)
                  setPasted(null)
                  void reader.ask({ type: 'read', text }).then((next) => next && setPasted(next))
                }}
                onShow={showDrawing}
              />
              <details>
                <summary>Which logs can I paste?</summary>
                <ul>
                  <li><code>nvidia-smi -q</code> shows the health of every GPU.</li>
                  <li><code>nvidia-smi topo -m</code> shows how the parts are wired.</li>
                  <li>
                    <code>nvidia-smi nvlink -s</code> and then <code>nvidia-smi nvlink -e</code> show the links between the GPUs
                    and their errors. Paste both.
                  </li>
                  <li>A log with one reading a minute from one GPU, made with <code>--query-gpu</code>.</li>
                </ul>
              </details>
            </div>
          )}
        </section>

        <div className="ff-side">
          {problems.length > 1 ? (
            <div className="ff-tabs" role="group" aria-label="Problems found">
              {problems.map((item, index) => (
                <button
                  key={`${index} ${item.title}`}
                  type="button"
                  className={`btn${index === at ? ' is-on' : ''}`}
                  aria-pressed={index === at}
                  onClick={() => setAt(index)}
                >
                  Problem {index + 1} of {problems.length}
                </button>
              ))}
            </div>
          ) : null}

          {problem ? (
            <>
              <section className={`ff-call is-${problem.tone}`}>
                <h3>What to do</h3>
                <p>{problem.call}</p>
              </section>
              {problem.look.length ? (
                <section>
                  <h3>Where to look</h3>
                  <ol>
                    {problem.look.map((place, index) => (
                      <li key={place.why} className={placeClass(index + 1)}>
                        <strong>{place.name}</strong>
                        <span>{place.why}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
              {problem.clues.length ? (
                <section>
                  <h3>What gave it away</h3>
                  <table>
                    <thead>
                      <tr><th>Reading</th><th>Healthy</th><th>Now</th></tr>
                    </thead>
                    <tbody>
                      {problem.clues.map((clue) => (
                        <tr key={clue.what} className={clue.normal === clue.now ? undefined : 'is-changed'}>
                          <th scope="row">{clue.what}</th>
                          <td>{clue.normal}</td>
                          <td>{clue.now}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              ) : null}
            </>
          ) : null}

          {isStart ? (
            <section>
              <h3>What it does to the job</h3>
              <p>
                {job ?? jobText(step)}
                {source ? (
                  <>
                    {' '}
                    <a href={source}>NVIDIA explains it here</a>.
                  </>
                ) : null}
              </p>
              {job ? null : (
                <>
                  <JobBars step={step ?? null} gpu={picked.gpu ?? 0} />
                  <p className="ff-small">
                    ms is a thousandth of a second. The times come from the made-up training step in the kit&apos;s fault
                    library.
                  </p>
                </>
              )}
            </section>
          ) : null}
        </div>
      </div>

      <section className="ff-parts" aria-labelledby="ff-parts">
        <h2 id="ff-parts">What the parts do</h2>
        <dl>
          {PARTS.map((item) => (
            <div key={item.kind}>
              <dt>{item.name}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
        <p className="muted">
          The drawing shows how the parts are wired. It does not show where they sit in the metal box, and some servers are
          wired another way. To find GPU 3 in a real server, use the manual of its maker.
        </p>
      </section>

      <section ref={bench} className="ff-raw" aria-labelledby="ff-raw">
        <h2 id="ff-raw">The logs and the kit&apos;s report</h2>
        {isPick ? (
          <>
            <p className="muted">
              For people who work with these servers. Change a number in the log and the kit decides again.
            </p>
            <KitBench
              key={caseId}
              argv={picked.argv}
              original={picked.files}
              files={edited?.files ?? picked.files}
              changes={CHANGES[caseId]}
              applied={edited?.applied}
              run={edited?.seen?.run ?? picked.run}
              unread={edited?.unread ?? false}
              look={picked.look}
              reader={reader}
              onType={type}
              onChange={apply}
              onUndo={() => edit(undefined, '.ff-changes')}
              onRead={() => edited && void readEdited(edited.files, '.ff-read', edited.applied)}
              onShow={showDrawing}
            />
          </>
        ) : ownAnswer ? (
          <pre className="learn-log kit-report" tabIndex={0} aria-label="What the kit prints">
            {ownAnswer.report}
          </pre>
        ) : (
          <p className="muted">The kit&apos;s report shows here after it reads your log.</p>
        )}
      </section>

      <section className="ff-raw" aria-labelledby="kit-how">
        <h2 id="kit-how">How this page works</h2>
        <ul className="list">
          <li>
            The kit is a Python program. This is the same code as on GitHub, copied from{' '}
            <a href={saved.url}>commit {saved.commit.slice(0, 7)}</a>.
          </li>
          <li>
            Python runs inside this page with <a href="https://pyodide.org">Pyodide</a>, which is open source (
            <a href="https://github.com/pyodide/pyodide">MPL-2.0</a>). There is no server behind it, so your logs stay in
            this browser.
          </li>
          <li>
            Every pull request runs these logs with normal Python and in a browser. Both have to print the same report.
          </li>
          <li>
            To use the kit on a real server, follow the{' '}
            <a href="https://github.com/d3LA/gpu-node-triage-kit#quickstart">quickstart</a>.
          </li>
        </ul>
        <p className="muted">
          <span className="evidence-label is-synthetic">synthetic</span> The server and its logs are made up. The logs follow
          the format each tool prints.
        </p>
      </section>
    </div>
  )
}
