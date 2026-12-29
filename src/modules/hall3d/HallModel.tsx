import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { PinList } from '../rack3d/PanelParts'
import { MotionOffer, Player } from '../rack3d/Player'
import { Viewport } from '../rack3d/Viewport'
import type { PartBoxes } from '../rack3d/plan'
import { useHeaderHeight } from '../rack3d/useHeaderHeight'
import type { SceneElements } from '../rack3d/viewer'
import { FloorMap } from './FloorMap'
import { faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { machineName } from './layout'
import { ExplorePanel, FaultPanel, JourneyPanel, RunPanel, Sources } from './panels'
import { planFor } from './plan'
import { HallScene } from './scene'
import { START, reduce, type Action, type Mode, type State, type View } from './state'
import { UTILITIES } from './utilities'
import { VIEWS } from './views'
import '../rack3d/rack3d.css'
import './hall3d.css'

const MODES: { mode: Mode; text: string }[] = [
  { mode: 'explore', text: 'Explore' },
  { mode: 'data', text: 'Follow the data' },
  { mode: 'run', text: 'Run the hall' },
  { mode: 'fault', text: 'Break something' },
]

/** How long a playing journey stays at each step. */
const HOLD_MS = 4200

export function HallModel() {
  const [state, dispatch] = useReducer(reduce, START)
  const [parts, setParts] = useState<PartBoxes | null>(null)
  const [isNarrow, setIsNarrow] = useState(false)
  // The load and the player don't change the drawing.
  const { load: _, isPlaying, ...drawn } = state
  const key = JSON.stringify(drawn)
  const plan = useMemo(() => planFor({ ...START, ...JSON.parse(key) } as State, parts), [key, parts])
  const root = useHeaderHeight()
  const panel = useRef<HTMLElement>(null)

  // A new page of text starts at its top.
  const page = `${state.mode} ${state.view} ${state.journey} ${state.step} ${state.utility}`
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [page])

  const scene = useRef<HallScene>(null)
  const counter = useRef<HTMLElement>(null)
  const [hasFullMotion, setHasFullMotion] = useState(false)
  /** The move whose light has reached its end. */
  const [arrivedAt, setArrivedAt] = useState(-1)
  const move = state.cameraResets

  // A playing journey goes on a moment after the light has arrived. Without a drawing it only waits.
  const hasArrived = arrivedAt === move || !parts
  useEffect(() => {
    scene.current?.setSway(isPlaying)
    if (!isPlaying || !hasArrived) return
    const timer = setTimeout(() => dispatch({ type: 'advance' }), HOLD_MS)
    return () => clearTimeout(timer)
  }, [isPlaying, hasArrived, move])

  const create = useCallback(
    (elements: SceneElements, onNarrow: (isNarrow: boolean) => void) =>
      new HallScene(elements, dispatch, onNarrow),
    [],
  )
  const onReady = useCallback((view: HallScene) => {
    scene.current = view
    view.onArrive = ({ cameraResets }) => setArrivedAt(cameraResets)
    view.onLight = (share, { count, joins }) => {
      if (!count || !counter.current) return
      const joined = Math.max(0, (share - joins) / (1 - joins))
      counter.current.textContent = Math.round(count.from + (count.to - count.from) * joined).toLocaleString('en-US')
    }
    setParts(view.parts)
  }, [])

  const { steps } = JOURNEYS[state.journey]
  return (
    <div className={`rack3d hall3d mode-${state.mode}`} ref={root}>
      <div className="controls">
        <nav className="modes" aria-label="What to do in the hall">
          {MODES.map(({ mode, text }) => (
            <button
              key={mode}
              type="button"
              aria-pressed={mode === state.mode}
              onClick={() => dispatch({ type: 'mode', mode })}
            >
              {text}
            </button>
          ))}
        </nav>
      </div>
      <div className="app">
        <FloorMap state={state} plan={plan} dispatch={dispatch} />
        <Viewport
          plan={plan}
          create={create}
          onReady={onReady}
          onNarrow={setIsNarrow}
          isNarrow={isNarrow}
          dispatch={dispatch}
          about="3D model of a data hall. Drag or use the arrow keys to turn it. Plus and minus zoom."
          fallback="The 3D model needs WebGL2, which this browser has turned off. The floor plan and every page of text still work."
        >
          {state.mode === 'explore' && <ViewButtons state={state} dispatch={dispatch} />}
          {state.mode === 'data' && (
            <Player
              step={state.step}
              count={steps.length}
              title={steps[state.step].title}
              counts={steps[state.step].count?.what}
              isPlaying={state.isPlaying}
              onStep={(step) => dispatch({ type: 'step', step })}
              onPlay={() => dispatch({ type: 'play' })}
              counter={counter}
            />
          )}
        </Viewport>
        <aside className="panel" ref={panel} aria-label="Details">
          {state.mode === 'explore' && (
            <ExplorePanel state={state} dispatch={dispatch} labels={plan.labels} isNarrow={isNarrow} />
          )}
          {state.mode === 'data' && !hasFullMotion && (
            <MotionOffer
              onAccept={() => {
                setHasFullMotion(true)
                scene.current?.setMotion(true)
              }}
            />
          )}
          {state.mode === 'data' && <JourneyPanel state={state} dispatch={dispatch} />}
          {state.mode === 'run' && <RunPanel state={state} dispatch={dispatch} />}
          {state.mode === 'fault' && <FaultPanel state={state} dispatch={dispatch} />}
          {state.mode !== 'explore' && isNarrow && plan.labels.length > 3 && (
            <PinList labels={plan.labels} dispatch={dispatch} />
          )}
          <Sources />
        </aside>
      </div>
      <div className="sr" aria-live="polite">
        {announcement(state)}
      </div>
    </div>
  )
}

/** What a screen reader says after a change. */
function announcement({ mode, machine, view, journey, step, utility, fault, target }: State) {
  switch (mode) {
    case 'explore':
      return machine ? machineName(machine) : VIEWS[view].title
    case 'data':
      return `${step + 1}. ${JOURNEYS[journey].steps[step].title}`
    case 'run':
      return UTILITIES[utility].title
    case 'fault':
      return faultOf(fault).report(target).headline
  }
}

function ViewButtons({ state: { view: current, machine }, dispatch }: { state: State; dispatch: (action: Action) => void }) {
  return (
    <div className="views" role="group" aria-label="View">
      {(Object.keys(VIEWS) as View[]).map((view) => (
        <button
          key={view}
          type="button"
          className="rk-pill"
          aria-pressed={!machine && view === current}
          onClick={() => dispatch({ type: 'view', view })}
        >
          {VIEWS[view].button}
        </button>
      ))}
    </div>
  )
}
