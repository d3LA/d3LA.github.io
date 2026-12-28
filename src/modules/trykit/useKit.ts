import { useEffect, useRef, useState } from 'react'
import type { FromWorker, Job, Run, ToWorker } from './kit'

type Phase = 'idle' | 'loading' | 'ready' | 'failed'

/** Loads Python after `start` and then runs the kit again each time the job changes. */
export function useKit(code: Record<string, string>, job: Job) {
  const worker = useRef<Worker | null>(null)
  const lastId = useRef(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [percent, setPercent] = useState(0)
  const [problem, setProblem] = useState('')
  const [run, setRun] = useState<Run | null>(null)

  function fail(message: string) {
    worker.current?.terminate()
    worker.current = null
    setProblem(message)
    setPhase('failed')
  }

  function start() {
    setPercent(0)
    setRun(null)
    setPhase('loading')
    try {
      const next = new Worker(new URL('./kitWorker.ts', import.meta.url), { type: 'module' })
      worker.current = next
      next.onerror = (event) => fail(event.message || 'The worker did not start.')
      next.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'progress') setPercent(data.percent)
        if (data.type === 'ready') setPhase('ready')
        if (data.type === 'failed') fail(data.message)
        // An older run can finish after a newer change. Only the newest one counts.
        if (data.type === 'result' && data.id === lastId.current) setRun(data)
      }
      next.postMessage({ type: 'start', code } satisfies ToWorker)
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error))
    }
  }

  useEffect(() => () => worker.current?.terminate(), [])

  useEffect(() => {
    if (phase !== 'ready') return
    lastId.current += 1
    const message: ToWorker = { type: 'run', id: lastId.current, ...job }
    // A short wait, so typing does not start a run for every key.
    const timer = setTimeout(() => worker.current?.postMessage(message), 150)
    return () => clearTimeout(timer)
  }, [phase, job])

  return { phase, percent, problem, run, start }
}
