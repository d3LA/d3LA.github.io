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
    if (!runKit) return
    writeFiles(data.files)
    const began = performance.now()
    const [code, report] = runKit(data.argv)
    const ms = Math.max(1, Math.round(performance.now() - began))
    const [, json] = runKit([...data.argv, '--json'])
    page.postMessage({ type: 'result', id: data.id, code, report, json, ms })
  } catch (error) {
    page.postMessage({ type: 'failed', message: describe(error) })
  }
}
