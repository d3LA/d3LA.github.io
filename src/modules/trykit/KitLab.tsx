import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import bundle from '../../data/kit-bundle.json'
import { applyEdit, changedLines, commandText, inputFiles, readVerdict, samples, type Change } from './kit'
import { useKit } from './useKit'

const ORIGINAL: Record<string, string> = bundle.files
const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

type Changed = { files: Record<string, string>; applied?: Change }

export function KitLab() {
  const [index, setIndex] = useState(0)
  const [fileIndex, setFileIndex] = useState(0)
  const [changed, setChanged] = useState<Record<string, Changed>>({})
  const [asJson, setAsJson] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const showLine = useRef<number | null>(null)

  const sample = samples[index]
  const paths = inputFiles(sample)
  const path = paths[fileIndex]
  const mine = changed[sample.id]

  const job = useMemo(() => {
    const names = inputFiles(sample)
    return {
      argv: sample.argv,
      files: Object.fromEntries(names.map((name) => [name, mine?.files[name] ?? ORIGINAL[name]])),
    }
  }, [sample, mine])
  const { phase, percent, problem, run, start } = useKit(bundle.code, job)
  const verdict = run ? readVerdict(run) : null

  // Scroll to the line that changed, or to the part a sample wants you to see.
  useLayoutEffect(() => {
    if (showLine.current === null || !box.current) return
    const height = Number.parseFloat(getComputedStyle(box.current).lineHeight)
    box.current.scrollTop = Math.max(0, (showLine.current - 4) * height)
    showLine.current = null
  })

  function openFile(next: number, file: number) {
    const { id, look } = samples[next]
    const name = inputFiles(samples[next])[file]
    const lines = (changed[id]?.files[name] ?? ORIGINAL[name]).split('\n')
    showLine.current = look ? lines.findIndex((line) => line.includes(look)) : 0
    setIndex(next)
    setFileIndex(file)
  }

  function type(text: string) {
    const files = { ...mine?.files, [path]: text }
    if (text === ORIGINAL[path]) delete files[path]
    setChanged((all) => ({ ...all, [sample.id]: { files } }))
  }

  /** Every one-press change starts from the original files. */
  function apply(change: Change) {
    const files: Record<string, string> = {}
    for (const edit of change.edits) {
      const name = paths[edit.file]
      files[name] = applyEdit(files[name] ?? ORIGINAL[name], edit)
    }
    const first = change.edits[0].file
    const before = ORIGINAL[paths[first]].split('\n')
    showLine.current = files[paths[first]].split('\n').findIndex((line, row) => line !== before[row])
    setFileIndex(first)
    setChanged((all) => ({ ...all, [sample.id]: { files, applied: change } }))
  }

  function undo() {
    setChanged((all) => ({ ...all, [sample.id]: { files: {} } }))
  }

  const isChanged = Object.keys(mine?.files ?? {}).length > 0

  return (
    <>
      <section className="section" aria-labelledby="kit-servers">
        <h2 id="kit-servers">1. Pick a server</h2>
        <div className="kit-samples">
          {samples.map((item, position) => (
            <button
              key={item.id}
              type="button"
              className={`kit-sample${position === index ? ' active' : ''}`}
              aria-pressed={position === index}
              onClick={() => openFile(position, 0)}
            >
              <strong>{item.title}</strong>
              <span className="muted">{item.summary}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="kit-bench">
        <section className="card" aria-labelledby="kit-files">
          <h2 id="kit-files">2. Read or change its files</h2>
          <div className="toolbar">
            {sample.changes.map((change) => (
              <button
                key={change.label}
                type="button"
                className={`btn${mine?.applied === change ? ' is-on' : ''}`}
                aria-pressed={mine?.applied === change}
                onClick={() => apply(change)}
              >
                {change.label}
              </button>
            ))}
            <button type="button" className="btn" disabled={!isChanged} onClick={undo}>
              Undo changes
            </button>
          </div>
          <div className="kit-tabs" role="group" aria-label="Files">
            {paths.map((name, position) => (
              <button
                key={name}
                type="button"
                className={position === fileIndex ? 'active' : undefined}
                aria-pressed={position === fileIndex}
                onClick={() => openFile(index, position)}
              >
                {fileName(name)}
                {mine?.files[name] === undefined ? null : ' (changed)'}
              </button>
            ))}
          </div>
          <textarea
            ref={box}
            className="learn-log kit-file"
            aria-label={`Text of ${fileName(path)}`}
            value={job.files[path]}
            onChange={(event) => type(event.target.value)}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
          />
          <p className="muted kit-note">
            {mine?.files[path] === undefined
              ? 'You can also paste your own output here. It stays in this browser.'
              : changedLines(ORIGINAL[path], mine.files[path])}
          </p>
        </section>

        <section className="card" aria-labelledby="kit-call">
          <h2 id="kit-call">3. See the call</h2>
          <pre className="learn-log kit-command" tabIndex={0} aria-label="Command">
            {commandText(sample.argv, asJson)}
          </pre>

          {phase === 'idle' || phase === 'failed' ? (
            <div className="kit-start-box">
              {phase === 'failed' ? (
                <p role="alert">
                  <strong>Python did not load.</strong> Check your connection and try again.{' '}
                  <span className="muted">Details: {problem}</span>
                </p>
              ) : (
                <p className="muted">
                  The kit is written in Python, so your browser needs a copy first. It is a download of
                  about 6 MB and it only happens when you press the button.
                </p>
              )}
              <button type="button" className="btn primary kit-start" onClick={start}>
                {phase === 'failed' ? 'Try again' : 'Load Python and run the kit'}
              </button>
            </div>
          ) : null}

          {phase === 'loading' ? (
            <div className="kit-start-box">
              <label htmlFor="kit-progress">
                {percent < 99 ? `Loading Python, ${percent}%` : 'Starting Python'}
              </label>
              <progress id="kit-progress" max={100} value={percent} />
            </div>
          ) : null}

          {phase === 'ready' && !run ? <p className="muted">Running the kit</p> : null}

          <div role="status">
            {verdict ? (
              <div className={`kit-verdict is-${verdict.tone}`}>
                <strong>{verdict.word}</strong>
                <span>{verdict.action}</span>
              </div>
            ) : null}
          </div>

          {run ? (
            <>
              {mine?.applied ? <p>{mine.applied.result}</p> : null}
              <div className="toolbar">
                <button
                  type="button"
                  className={`btn${asJson ? '' : ' is-on'}`}
                  aria-pressed={!asJson}
                  onClick={() => setAsJson(false)}
                >
                  Report
                </button>
                <button
                  type="button"
                  className={`btn${asJson ? ' is-on' : ''}`}
                  aria-pressed={asJson}
                  onClick={() => setAsJson(true)}
                >
                  JSON for scripts
                </button>
              </div>
              <pre className="learn-log kit-report" tabIndex={0} aria-label="What the kit prints">
                {asJson ? run.json : run.report}
              </pre>
              <p className="muted kit-note">
                Exit code {run.code}, {run.ms} ms. The kit runs again after every change.
              </p>
            </>
          ) : null}
        </section>
      </div>

      <section className="section" aria-labelledby="kit-how">
        <h2 id="kit-how">How this page works</h2>
        <ul className="list">
          <li>
            This is the same code as on GitHub, copied from{' '}
            <a href={bundle.url}>commit {bundle.commit.slice(0, 7)}</a>.
          </li>
          <li>
            Python runs inside this page with <a href="https://pyodide.org">Pyodide</a>, which is open
            source (<a href="https://github.com/pyodide/pyodide">MPL-2.0</a>). There is no server behind
            it, so the files and your changes stay in this browser.
          </li>
          <li>
            Every pull request runs these samples with normal Python and in a browser. Both have to print
            the same report.
          </li>
          <li>
            To use the kit on a real server, follow the{' '}
            <a href="https://github.com/d3LA/gpu-node-triage-kit#quickstart">quickstart</a>.
          </li>
        </ul>
        <p className="muted">
          <span className="evidence-label is-synthetic">synthetic</span> The servers and their output are
          made up. The output follows the format each tool prints.
        </p>
      </section>
    </>
  )
}
