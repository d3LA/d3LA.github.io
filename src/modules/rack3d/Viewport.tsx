import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Vec3 } from './vector'
import type { BasePlan, SceneElements, Viewer } from './viewer'

type Label<A> = { text: string; at: Vec3; action: A | null; isAlert?: boolean }

type Props<A, P extends BasePlan & { labels: Label<A>[] }, V extends Viewer<P>> = {
  plan: P
  /** Builds the scene. It must stay the same function until the model itself changes. */
  create: (elements: SceneElements, onNarrow: (isNarrow: boolean) => void) => V
  /** The scene draws nothing until the next new plan, so make one here. */
  onReady: (scene: V) => void
  onNarrow: (isNarrow: boolean) => void
  isNarrow: boolean
  dispatch: (action: A) => void
  isSelected?: (label: Label<A>) => boolean
  /** What a screen reader says about the picture. */
  about: string
  /** Shown when the browser can't draw in 3D. */
  fallback: string
  /** Buttons over the picture. */
  children?: ReactNode
}

/** A live 3D view with its labels, zoom buttons and a message for browsers without WebGL2. */
export function Viewport<A, P extends BasePlan & { labels: Label<A>[] }, V extends Viewer<P>>({
  plan,
  create,
  onReady,
  onNarrow,
  isNarrow,
  dispatch,
  isSelected,
  about,
  fallback,
  children,
}: Props<A, P, V>) {
  const stage = useRef<HTMLElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const lines = useRef<SVGSVGElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const scene = useRef<V>(null)
  const failure = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0)
  const shown: Label<A>[] = plan.labels

  useEffect(() => {
    if (!stage.current || !labels.current || !lines.current || !tip.current) return
    // A canvas can't be used again after it gives its graphics memory back, so make a new one.
    const canvas = document.createElement('canvas')
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', about)
    stage.current.prepend(canvas)
    const elements = {
      stage: stage.current,
      canvas,
      labels: labels.current,
      lines: lines.current,
      tip: tip.current,
    }
    let view: V
    try {
      view = create(elements, onNarrow)
    } catch (error) {
      console.warn(error)
      canvas.remove()
      if (failure.current) failure.current.hidden = false
      return
    }
    // The browser can take the graphics memory away. Start again when it gives it back.
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => setAttempt((n) => n + 1))
    scene.current = view
    onReady(view)
    return () => {
      scene.current = null
      canvas.remove()
      view.dispose()
    }
  }, [create, attempt, about, onNarrow, onReady])

  // Runs after React has written the labels, because the scene measures them.
  useLayoutEffect(() => scene.current?.show(plan), [plan])
  useLayoutEffect(() => scene.current?.readLabels(), [isNarrow])

  return (
    <section className="stage" ref={stage} aria-label="3D view">
      <svg className="lines" ref={lines} aria-hidden="true">
        {shown.map((label, i) => (
          <g key={`${i} ${label.text}`} className={label.isAlert ? 'hot' : undefined}>
            <path />
            <circle r="3.2" />
          </g>
        ))}
      </svg>
      <div ref={labels}>
        {shown.map((label, i) => (
          <LabelBox
            key={`${i} ${label.text}`}
            label={label}
            pin={isNarrow && shown.length > 3 && !label.isAlert ? i + 1 : null}
            isSelected={isSelected?.(label) ?? false}
            dispatch={dispatch}
          />
        ))}
      </div>
      {children}
      <div className="zoom">
        <button type="button" className="rk-pill z" aria-label="Zoom in" onClick={() => scene.current?.zoom(0.8)}>
          +
        </button>
        <button type="button" className="rk-pill z" aria-label="Zoom out" onClick={() => scene.current?.zoom(1.25)}>
          −
        </button>
        <button
          type="button"
          className="rk-pill"
          aria-label="Reset the camera"
          onClick={() => scene.current?.resetCamera()}
        >
          ⟲
        </button>
      </div>
      <div className="tip" ref={tip} hidden />
      <div className="nogl" ref={failure} hidden>
        {fallback}
      </div>
    </section>
  )
}

type LabelBoxProps<A> = {
  label: Label<A>
  pin: number | null
  isSelected: boolean
  dispatch: (action: A) => void
}

function LabelBox<A>({ label: { text, action, isAlert }, pin, isSelected, dispatch }: LabelBoxProps<A>) {
  const className = ['lb', isAlert && 'hot', pin && 'pin', isSelected && 'sel'].filter(Boolean).join(' ')
  if (!action) return <div className={className}>{pin ?? text}</div>
  return (
    <button type="button" className={className} aria-label={text} onClick={() => dispatch(action)}>
      {pin ?? text}
    </button>
  )
}
