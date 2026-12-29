import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LAYOUTS, rackAndNumber, superchipOf } from './layout'
import type { Label, PartBoxes, Plan } from './plan'
import { RackScene } from './scene'
import type { Action, RackView, State } from './state'

type Props = {
  state: State
  plan: Plan
  dispatch: (action: Action) => void
  isNarrow: boolean
  onNarrow: (isNarrow: boolean) => void
  onReady: (parts: PartBoxes) => void
}

/** The 3D view with its labels and buttons. */
export function Stage({ state, plan, dispatch, isNarrow, onNarrow, onReady }: Props) {
  const stage = useRef<HTMLElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const lines = useRef<SVGSVGElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const scene = useRef<RackScene>(null)
  const failure = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0)
  const { system } = state

  useEffect(() => {
    if (!stage.current || !labels.current || !lines.current || !tip.current) return
    // A canvas can't be used again after it gives its graphics memory back, so make a new one.
    const canvas = document.createElement('canvas')
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute(
      'aria-label',
      '3D model of the hardware. Drag or use the arrow keys to turn it. Plus and minus zoom.',
    )
    stage.current.prepend(canvas)
    const elements = {
      stage: stage.current,
      canvas,
      labels: labels.current,
      lines: lines.current,
      tip: tip.current,
    }
    let view: RackScene
    try {
      view = new RackScene(system, elements, dispatch, onNarrow)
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
    onReady(view.parts)
    return () => {
      scene.current = null
      canvas.remove()
      view.dispose()
    }
  }, [system, attempt, dispatch, onNarrow, onReady])

  // Runs after React has written the labels, because the scene measures them.
  useLayoutEffect(() => scene.current?.show(plan), [plan])
  useLayoutEffect(() => scene.current?.readLabels(), [isNarrow])

  return (
    <section className="stage" ref={stage} aria-label="3D view">
      <svg className="lines" ref={lines} aria-hidden="true">
        {plan.labels.map((label, i) => (
          <g key={`${i} ${label.text}`} className={label.isAlert ? 'hot' : undefined}>
            <path />
            <circle r="3.2" />
          </g>
        ))}
      </svg>
      <div ref={labels}>
        {plan.labels.map((label, i) => (
          <LabelBox
            key={`${i} ${label.text}`}
            label={label}
            pin={isNarrow && plan.labels.length > 3 && !label.isAlert ? i + 1 : null}
            isSelected={label.action?.type === 'select part' && label.action.name === state.part}
            dispatch={dispatch}
          />
        ))}
      </div>
      <Breadcrumbs state={state} dispatch={dispatch} />
      <ViewButtons state={state} dispatch={dispatch} />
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
        The 3D model needs WebGL2, which this browser has turned off. The rack map and every page of text
        still work.
      </div>
    </section>
  )
}

type LabelBoxProps = {
  label: Label
  pin: number | null
  isSelected: boolean
  dispatch: (action: Action) => void
}

function LabelBox({ label: { text, action, isAlert }, pin, isSelected, dispatch }: LabelBoxProps) {
  const className = ['lb', isAlert && 'hot', pin && 'pin', isSelected && 'sel'].filter(Boolean).join(' ')
  if (!action) return <div className={className}>{pin ?? text}</div>
  return (
    <button type="button" className={className} aria-label={text} onClick={() => dispatch(action)}>
      {pin ?? text}
    </button>
  )
}

type ButtonsProps = Pick<Props, 'state' | 'dispatch'>

/** Rack, tray, superchip and GPU: the way back out. */
function Breadcrumbs({ state, dispatch }: ButtonsProps) {
  const { system, mode, view, tray, switchTray, gpu } = state
  if (mode !== 'explore' || RACK_VIEWS.has(view)) return null
  const layout = LAYOUTS[system]
  const isSwitch = view === 'switch'
  const { rack, number } = rackAndNumber(
    layout,
    isSwitch ? 'switch' : 'compute',
    isSwitch ? switchTray : tray,
  )
  const first = layout.rackX.length > 1 ? `Rack ${rack}` : 'Rack'
  const path: { text: string; action?: Action }[] = [{ text: first, action: { type: 'view', view: 'rack' } }]
  if (isSwitch) {
    path.push({ text: `Switch tray ${number}` })
  } else {
    path.push({ text: `Tray ${number}`, action: { type: 'open tray', tray } })
    if (view !== 'tray') {
      path.push({ text: 'Superchip', action: { type: 'open superchip', chip: superchipOf(layout, gpu) } })
    }
    if (view === 'package') path.push({ text: `GPU ${gpu}` })
  }
  return (
    <nav className="crumbs" aria-label="Where you are">
      {path.map(({ text, action }, i) =>
        action && i < path.length - 1 ? (
          <button key={text} type="button" className="rk-pill" onClick={() => dispatch(action)}>
            {text}
          </button>
        ) : (
          <span key={text} className="rk-pill" aria-current="true">
            {text}
          </span>
        ),
      )}
    </nav>
  )
}

const VIEWS: { view: RackView; text: string }[] = [
  { view: 'rack', text: 'Front' },
  { view: 'rear', text: 'Rear' },
  { view: 'xray', text: 'See inside' },
]
/** Two racks also have the pod around them. */
const PAIR_VIEWS = [...VIEWS, { view: 'pod' as const, text: 'Pod' }]
const RACK_VIEWS = new Set<State['view']>(PAIR_VIEWS.map(({ view }) => view))

function ViewButtons({ state: { system, mode, view: current }, dispatch }: ButtonsProps) {
  if (mode !== 'explore' || !RACK_VIEWS.has(current)) return null
  const views = system === 'catalina' ? PAIR_VIEWS : VIEWS
  return (
    <div className="views" role="group" aria-label="View">
      {views.map(({ view, text }) => (
        <button
          key={view}
          type="button"
          className="rk-pill"
          aria-pressed={view === current}
          onClick={() => dispatch({ type: 'view', view })}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
