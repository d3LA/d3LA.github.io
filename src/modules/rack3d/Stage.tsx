import { useCallback } from 'react'
import { Viewport } from './Viewport'
import { LAYOUTS, rackAndNumber, superchipOf } from './layout'
import type { PartBoxes, Plan } from './plan'
import { RackScene } from './scene'
import type { Action, RackView, State } from './state'
import type { SceneElements } from './viewer'

type Props = {
  state: State
  plan: Plan
  dispatch: (action: Action) => void
  isNarrow: boolean
  onNarrow: (isNarrow: boolean) => void
  onReady: (parts: PartBoxes) => void
}

/** The 3D view of the rack with its labels and buttons. */
export function Stage({ state, plan, dispatch, isNarrow, onNarrow, onReady }: Props) {
  const { system } = state
  const create = useCallback(
    (elements: SceneElements, narrow: (isNarrow: boolean) => void) =>
      new RackScene(system, elements, dispatch, narrow),
    [system, dispatch],
  )
  const ready = useCallback((scene: RackScene) => onReady(scene.parts), [onReady])
  return (
    <Viewport
      plan={plan}
      create={create}
      onReady={ready}
      onNarrow={onNarrow}
      isNarrow={isNarrow}
      dispatch={dispatch}
      isSelected={({ action }) => action?.type === 'select part' && action.name === state.part}
      about="3D model of the hardware. Drag or use the arrow keys to turn it. Plus and minus zoom."
      fallback="The 3D model needs WebGL2, which this browser has turned off. The rack map and every page of text still work."
    >
      <Breadcrumbs state={state} dispatch={dispatch} />
      <ViewButtons state={state} dispatch={dispatch} />
    </Viewport>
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
