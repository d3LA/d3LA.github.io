// Runs Python and the triage kit away from the page, so the page never freezes.
import type { FromWorker, ToWorker } from './kit'

declare const __PYODIDE__: { base: string; bytes: number }

const HOME = '/kit'

// Calls the kit the way a terminal does and returns what it prints.
const RUNNER = `
import contextlib, io, os, sys, traceback
os.chdir("${HOME}")
sys.path.insert(0, "src")
from gpu_triage.cli import main

def run_kit(argv):
    screen = io.StringIO()
    with contextlib.redirect_stdout(screen), contextlib.redirect_stderr(screen):
        try:
            code = main(list(argv))
        except SystemExit as stop:
            code = stop.code if isinstance(stop.code, int) else 1
        except Exception:
            traceback.print_exc()
            code = -1
    return code, screen.getvalue()

run_kit
`

const page = globalThis as unknown as {
  postMessage: (message: FromWorker) => void
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null
}

type RunKit = (argv: string[]) => [number, string]
let runKit: RunKit | undefined
let readLog: ((text: string) => string) | undefined
let lookAt: ((argv: string[]) => string) | undefined
let writeFiles: (files: Record<string, string>) => void = () => {}

/** Counts the bytes of every download that Pyodide starts. */
function reportProgress() {
  const download = globalThis.fetch.bind(globalThis)
  let done = 0
  let shown = 0
  globalThis.fetch = async (...request) => {
    const response = await download(...request)
    if (!response.ok || !response.body) return response
    const counted = response.body.pipeThrough(
      new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform(chunk, stream) {
          done += chunk.byteLength
          const percent = Math.min(99, Math.floor((done / __PYODIDE__.bytes) * 100))
          if (percent > shown) page.postMessage({ type: 'progress', percent })
          shown = Math.max(shown, percent)
          stream.enqueue(chunk)
        },
      }),
    )
    return new Response(counted, response)
  }
}

async function start(code: Record<string, string>) {
  reportProgress()
  const base = new URL(__PYODIDE__.base, globalThis.location.origin).href
  const { loadPyodide } = (await import(/* @vite-ignore */ `${base}pyodide.mjs`)) as typeof import('pyodide')
  const python = await loadPyodide({ indexURL: base })
  writeFiles = (files) => {
    for (const [name, text] of Object.entries(files)) {
      const path = `${HOME}/${name}`
      python.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')))
      python.FS.writeFile(path, text)
    }
  }
  writeFiles(code)
  const main = python.runPython(RUNNER)
  runKit = (argv) => {
    const answer = main(python.toPy(argv))
    const [exit, text] = answer.toJs() as [number, string]
    answer.destroy()
    return [exit, text]
  }
  readLog = python.runPython('from read_log import read_log; read_log')
  lookAt = python.runPython('from read_log import look_json; look_json')
  page.postMessage({ type: 'ready' })
}

/** Pyodide can throw plain objects, for example when a file is missing. */
function describe(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'object' && error && 'name' in error) return String(error.name)
  return String(error)
}

page.onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') return await start(data.code)
    if (data.type === 'read') {
      if (readLog) page.postMessage({ type: 'answer', id: data.id, json: readLog(data.text) })
      return
    }
    if (!runKit || !lookAt) return
    writeFiles(data.files)
    const [code, report] = runKit(data.argv)
    const [, json] = runKit([...data.argv, '--json'])
    page.postMessage({ type: 'answer', id: data.id, json: lookAt(data.argv), run: { code, report, json } })
  } catch (error) {
    page.postMessage({ type: 'failed', message: describe(error) })
  }
}
