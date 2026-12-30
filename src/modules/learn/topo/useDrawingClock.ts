import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'

/**
 * Calls `tick` with the seconds since the last frame while a drawing plays and is on the screen.
 * Give `watch` to the drawing as its ref.
 */
export function useDrawingClock(tick: (seconds: number) => void) {
  const reduced = usePrefersReducedMotion()
  const [choice, setChoice] = useState<boolean | null>(null)
  const [drawing, watch] = useState<Element | null>(null)
  const [onScreen, setOnScreen] = useState(false)
  const moving = choice ?? !reduced
  const running = moving && onScreen

  useEffect(() => {
    if (!drawing) return
    const seen = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1].isIntersecting))
    seen.observe(drawing)
    return () => seen.disconnect()
  }, [drawing])

  const latest = useRef(tick)
  useEffect(() => {
    latest.current = tick
  })
  useEffect(() => {
    if (!running) return
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      // A tab that comes back after a while goes on from where it was.
      latest.current(Math.min(0.05, (now - last) / 1000))
      last = now
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [running])

  /** `still` is true for readers who prefer less motion, until they press a button. */
  return { watch, moving, still: choice === null && reduced, play: setChoice }
}
