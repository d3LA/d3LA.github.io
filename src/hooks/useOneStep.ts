import { useState, type AnimationEvent } from 'react'

type Run = 'done' | 'playing' | 'paused'

/**
 * One training step that plays once, after the reader presses Play. At rest the drawing shows the
 * finished step. CSS moves the marks, and React only hears when one of them arrives:
 * `data-ms` marks a bar that ends at that time, and `data-last` the mark that ends the step.
 */
export function useOneStep() {
  const [run, setRun] = useState<Run>('done')
  const [passedMs, setPassedMs] = useState(0)

  return {
    run,
    /** The step time that the marks have reached. */
    atMs: run === 'done' ? Infinity : passedMs,
    toggle() {
      if (run === 'done') setPassedMs(0)
      setRun(run === 'playing' ? 'paused' : 'playing')
    },
    reset: () => setRun('done'),
    onAnimationEnd({ target }: AnimationEvent) {
      const { ms, last } = (target as HTMLElement | SVGElement).dataset
      if (ms) setPassedMs((old) => Math.max(old, Number(ms)))
      if (last !== undefined) setRun('done')
    },
  }
}

/** How long a lab time takes on the screen: 40 times slower than in the server. */
export const slowed = (ms: number) => `${ms * 40}ms`

export const PLAY_TEXT: Record<Run, string> = { done: 'Play one step', playing: 'Pause', paused: 'Continue' }
