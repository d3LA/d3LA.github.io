import { useEffect, useRef, useState } from 'react'
import type { FromWorker, Job, Run, ToWorker } from './kit'
import type { Answer } from './locate'
import readLog from './read_log.py?raw'

type Phase = 'idle' | 'loading' | 'reading' | 'failed'
export type Reading = Answer | { problem: string }
export type Seen = { answer: Reading; run?: Run }
type Question = { type: 'read'; text: string } | ({ type: 'look' } & Job)

/** Loads Python at the first press. After that every question gets one answer from the kit. */
export function useKitReader() {
  const kit = useRef<Promise<Worker> | null>(null)
  const running = useRef<Worker | null>(null)
  const waiting = useRef<{ id: number; done: (seen: Seen | null) => void } | null>(null)
  const lastId = useRef(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [percent, setPercent] = useState(0)

  function start(): Promise<Worker> {
    setPercent(0)
    setPhase('loading')
    return new Promise((ready, reject) => {
      const fail = () => {
        running.current?.terminate()
        running.current = null
        kit.current = null
        waiting.current?.done(null)
        reject(new Error('The kit did not load.'))
      }
      import('../../data/kit-bundle.json')
        .then(({ default: bundle }) => {
          const worker = new Worker(new URL('./kitWorker.ts', import.meta.url), { type: 'module' })
          running.current = worker
          worker.onerror = fail
          worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
            if (data.type === 'progress') setPercent(data.percent)
            if (data.type === 'failed') fail()
            if (data.type === 'ready') ready(worker)
            if (data.type === 'answer' && data.id === waiting.current?.id) {
              waiting.current.done({ answer: JSON.parse(data.json) as Reading, run: data.run })
            }
          }
          worker.postMessage({ type: 'start', code: { ...bundle.code, 'src/read_log.py': readLog } } satisfies ToWorker)
        })
        .catch(fail)
    })
  }

  /** Gives null when the kit did not load or when a newer question came in. */
  async function ask(question: Question): Promise<Seen | null> {
    lastId.current += 1
    const id = lastId.current
    waiting.current?.done(null)
    waiting.current = null
    try {
      // Set at the press, so the log is locked before anything else can happen.
      if (kit.current) setPhase((now) => (now === 'loading' ? now : 'reading'))
      kit.current ??= start()
      const worker = await kit.current
      if (id !== lastId.current) return null
      setPhase('reading')
      const seen = await new Promise<Seen | null>((done) => {
        waiting.current = { id, done }
        worker.postMessage({ ...question, id } satisfies ToWorker)
      })
      if (id !== lastId.current) return null
      waiting.current = null
      setPhase(seen ? 'idle' : 'failed')
      return seen
    } catch {
      if (id === lastId.current) setPhase('failed')
      return null
    }
  }

  useEffect(() => () => running.current?.terminate(), [])

  return { phase, percent, busy: phase === 'loading' || phase === 'reading', ask }
}

export type KitReader = ReturnType<typeof useKitReader>
