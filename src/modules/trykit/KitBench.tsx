import { useLayoutEffect, useRef, useState } from 'react'
import { changedLines, commandText, readVerdict, type Change, type Run } from './kit'
import { ReadButton } from './ReadButton'
import type { KitReader } from './useKitReader'

const FILE_NAMES: Record<string, string> = {
  'logs/health.txt': 'Health of the GPUs',
  'logs/wiring.txt': 'Wiring',
  'logs/cards_now.txt': 'Cards, now',
  'logs/cards_before.txt': 'Cards, on a good day',
  'logs/links_first.txt': 'Links',
  'logs/links_second.txt': 'Links, a minute later',
  'logs/gpu3.csv': 'GPU 3, one reading a minute',
}

type Props = {
  argv: string[]
  original: Record<string, string>
  files: Record<string, string>
  changes: Change[]
  applied?: Change
  /** What the kit printed at its last reading. */
  run: Run
  /** The text changed after that reading. */
  unread: boolean
  /** The file opens where the fault is. */
  look?: string
  reader: KitReader
  onType: (name: string, text: string) => void
  onChange: (change: Change) => void
  onUndo: () => void
  onRead: () => void
  onShow: () => void
}

/** The logs of the picked problem and what the kit prints for them. */
export function KitBench(props: Props) {
  const { argv, original, files, changes, applied, run, unread, look, reader } = props
  const names = Object.keys(original)
  const [at, setAt] = useState(0)
  const [asJson, setAsJson] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const name = names[Math.min(at, names.length - 1)]
  const isChanged = names.some((file) => files[file] !== original[file])
  const verdict = readVerdict(run)

  // Opens a log at the fault, or at the first line that a one-press change touched.
  // Typing or undoing leaves the box where it is.
  const opened = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!box.current || (opened.current === name && !applied)) return
    opened.current = name
    const lines = box.current.value.split('\n')
    const old = original[name].split('\n')
    const changed = applied ? lines.findIndex((text, row) => text !== old[row]) : -1
    const line = changed >= 0 ? changed : look ? lines.findIndex((text) => text.includes(look)) : 0
    box.current.scrollTop = Math.max(0, (line - 3) * Number.parseFloat(getComputedStyle(box.current).lineHeight))
  }, [name, original, applied, look])

  return (
    <div className="kit-bench">
      <section className="card" aria-labelledby="kit-files">
        <h3 id="kit-files">What the server printed</h3>
        <div className="kit-tabs" role="group" aria-label="Logs">
          {names.map((file, index) => (
            <button
              key={file}
              type="button"
              className={file === name ? 'active' : undefined}
              aria-pressed={file === name}
              onClick={() => setAt(index)}
            >
              {FILE_NAMES[file] ?? file}
              {files[file] === original[file] ? null : ' (changed)'}
            </button>
          ))}
        </div>
        <textarea
          ref={box}
          className="learn-log kit-file"
          aria-label={`Text of the log: ${FILE_NAMES[name] ?? name}`}
          value={files[name]}
          // The answer has to belong to the text in the box.
          readOnly={reader.busy}
          onChange={(event) => props.onType(name, event.target.value)}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
        />
        <p className="muted kit-note">
          {files[name] === original[name] ? 'Type in the box to change a number.' : changedLines(original[name], files[name])}
        </p>
        <ReadButton
          reader={reader}
          disabled={!unread}
          done={isChanged && !unread}
          onRead={props.onRead}
          onShow={props.onShow}
        />
        <p className="ff-try">{changes.length ? 'Or change it with one press:' : null}</p>
        <div className="toolbar ff-changes">
          {changes.map((change) => (
            <button
              key={change.label}
              type="button"
              className={`btn needs-kit${applied === change ? ' is-on' : ''}`}
              aria-pressed={applied === change}
              disabled={reader.busy}
              onClick={() => {
                setAt(change.edits[0].file)
                props.onChange(change)
              }}
            >
              {change.label}
            </button>
          ))}
          <button type="button" className="btn" disabled={!isChanged || reader.busy} onClick={props.onUndo}>
            Undo changes
          </button>
        </div>
      </section>

      <section className="card" aria-labelledby="kit-call">
        <h3 id="kit-call">What the kit says</h3>
        <pre className="learn-log kit-command" tabIndex={0} aria-label="Command">
          {commandText(argv, asJson)}
        </pre>
        <div role="status">
          {unread ? (
            <p className="ff-stale">
              {reader.busy
                ? 'Reading the changed log.'
                : 'You changed the log. Press Read this log. The report below is from before your change.'}
            </p>
          ) : (
            <div className={`kit-verdict is-${verdict.tone}`}>
              <strong>{verdict.word}</strong>
              <span>{verdict.action}</span>
            </div>
          )}
        </div>
        <div className={unread ? 'is-old' : undefined}>
          {applied && !unread ? <p className="ff-result">{applied.result}</p> : null}
          <div className="toolbar">
            {[false, true].map((json) => (
              <button
                key={String(json)}
                type="button"
                className={`btn${asJson === json ? ' is-on' : ''}`}
                aria-pressed={asJson === json}
                onClick={() => setAsJson(json)}
              >
                {json ? 'JSON for scripts' : 'Report'}
              </button>
            ))}
          </div>
          <pre className="learn-log kit-report" tabIndex={0} aria-label="What the kit prints">
            {asJson ? run.json : run.report}
          </pre>
          <p className="muted kit-note">
            Exit code {run.code}. Scripts read this number: 0 is fine, 1 is a fault, 2 means the kit could not read the log
            and 3 means it needs more readings.
          </p>
        </div>
      </section>
    </div>
  )
}
