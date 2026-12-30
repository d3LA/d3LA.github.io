import { useCallback, useEffect, useRef, useState } from 'react'
import type { BasePlan, Viewer } from './viewer'

/** How long a playing journey stays at each step. */
const HOLD_MS = 4200

type JourneyPlan = BasePlan & { count?: { from: number; to: number; digits?: number } | null; joins: number }
type Options = { move: number; isPlaying: boolean; dispatch: (action: { type: 'advance' }) => void }

/** Plays a journey: the counter follows the light, and the next step starts a moment after it has arrived. */
export function usePlayback<P extends JourneyPlan, S extends Viewer<P>>({ move, isPlaying, dispatch }: Options) {
  const scene = useRef<S>(null)
  const counter = useRef<HTMLElement>(null)
  /** How many scenes this page has made. A new one needs a new plan before it draws. */
  const [scenes, setScenes] = useState(0)
  const [hasFullMotion, setHasFullMotion] = useState(false)
  /** The move whose light has reached its end. */
  const [arrivedAt, setArrivedAt] = useState(-1)

  // Without a drawing a playing journey only waits.
  const hasArrived = arrivedAt === move || !scenes
  useEffect(() => {
    scene.current?.setSway(isPlaying)
    if (!isPlaying || !hasArrived) return
    const timer = setTimeout(() => dispatch({ type: 'advance' }), HOLD_MS)
    return () => clearTimeout(timer)
  }, [isPlaying, hasArrived, move, dispatch])

  const onReady = useCallback((view: S) => {
    scene.current = view
    view.onArrive = ({ cameraResets }) => setArrivedAt(cameraResets)
    view.onLight = (share, { count, joins }) => {
      if (!count || !counter.current) return
      const joined = Math.max(0, (share - joins) / (1 - joins))
      const digits = count.digits ?? 0
      counter.current.textContent = (count.from + (count.to - count.from) * joined).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    }
    setScenes((n) => n + 1)
  }, [])

  const allowMotion = useCallback(() => {
    setHasFullMotion(true)
    scene.current?.setMotion(true)
  }, [])
  return { scenes, counter, hasFullMotion, allowMotion, onReady }
}
