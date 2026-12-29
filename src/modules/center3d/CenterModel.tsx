import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { PinList } from '../rack3d/PanelParts'
import { MotionOffer, Player } from '../rack3d/Player'
import { Viewport } from '../rack3d/Viewport'
import { useHeaderHeight } from '../rack3d/useHeaderHeight'
import type { SceneElements } from '../rack3d/viewer'
import { SiteMap } from './SiteMap'
import { faultOf } from './faults'
import { JOURNEYS } from './journeys'
import type { Thing } from './layout'
import { ExplorePanel, FaultPanel, JourneyPanel, RunPanel, Sources } from './panels'
import { pageOf } from './places'
import { planFor } from './plan'
import { CenterScene } from './scene'
import { HERO, START, reduce, type Action, type Mode, type State } from './state'
import { SYSTEMS } from './systems'
import '../rack3d/rack3d.css'
import '../hall3d/hall3d.css'
import './center3d.css'

const MODES: { mode: Mode; text: string }[] = [
  { mode: 'explore', text: 'Explore' },
  { mode: 'follow', text: 'Follow' },
  { mode: 'run', text: 'Run the site' },
  { mode: 'fault', text: 'Break something' },
]
/** The buttons on the drawing: from the whole site down to 16 racks. */
const VIEWS: { thing: Thing; name: string }[] = [
  { thing: { kind: 'site', n: 1 }, name: 'Site' },
  { thing: { kind: 'building', n: 1 }, name: 'Building' },
  { thing: { kind: 'hall', n: 4 }, name: 'Hall' },
  { thing: { kind: 'unit', n: HERO }, name: 'Unit' },
]

/** How long a playing journey stays at each step. */
const HOLD_MS = 4200

export function CenterModel() {
  const [state, dispatch] = useReducer(reduce, START)
  /** How many scenes this page has made. A new one needs a new plan before it draws. */
  const [scenes, setScenes] = useState(0)
  const [isNarrow, setIsNarrow] = useState(false)
  // The load and the player don't change the drawing, and the weather only does in Cooling.
  const { load: _, isPlaying, ...drawn } = state
  const outdoor = state.mode === 'run' && state.system === 'cooling' ? state.outdoor : START.outdoor
  const key = JSON.stringify({ ...drawn, outdoor, scenes })
  const plan = useMemo(() => planFor({ ...START, ...JSON.parse(key) } as State), [key])
  const root = useHeaderHeight()
  const panel = useRef<HTMLElement>(null)

  // A new page of text starts at its top.
  const page = `${state.mode} ${state.thing.kind} ${state.journey} ${state.step} ${state.system}`
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [page])

  const scene = useRef<CenterScene>(null)
  const counter = useRef<HTMLElement>(null)
  const [hasFullMotion, setHasFullMotion] = useState(false)
  /** The move whose light has reached its end. */
  const [arrivedAt, setArrivedAt] = useState(-1)
  const move = state.cameraResets

  // A playing journey goes on a moment after the light has arrived. Without a drawing it only waits.
  const hasArrived = arrivedAt === move || !scenes
  useEffect(() => {
    scene.current?.setSway(isPlaying)
    if (!isPlaying || !hasArrived) return
    const timer = setTimeout(() => dispatch({ type: 'advance' }), HOLD_MS)
    return () => clearTimeout(timer)
  }, [isPlaying, hasArrived, move])

  const create = useCallback(
    (elements: SceneElements, onNarrow: (isNarrow: boolean) => void) =>
      new CenterScene(elements, dispatch, onNarrow),
    [],
  )
  const onReady = useCallback((view: CenterScene) => {
    scene.current = view
    view.onArrive = ({ cameraResets }) => setArrivedAt(cameraResets)
    view.onLight = (share, { count, joins }) => {
      if (!count || !counter.current) return
      const joined = Math.max(0, (share - joins) / (1 - joins))
      counter.current.textContent = Math.round(count.from + (count.to - count.from) * joined).toLocaleString('en-US')
    }
    setScenes((n) => n + 1)
  }, [])

  const { steps } = JOURNEYS[state.journey]
  return (
    // The styles of the hall call a journey "data".
    <div className={`rack3d hall3d center3d mode-${state.mode === 'follow' ? 'data' : state.mode}`} ref={root}>
      <div className="controls">
        <nav className="modes" aria-label="What to do on the site">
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
        <SiteMap state={state} plan={plan} dispatch={dispatch} />
        <Viewport
          plan={plan}
          create={create}
          onReady={onReady}
          onNarrow={setIsNarrow}
          isNarrow={isNarrow}
          dispatch={dispatch}
          about="3D model of a data center site. Drag or use the arrow keys to turn it. Plus and minus zoom."
          fallback="The 3D model needs WebGL2, which this browser has turned off. The site map and every page of text still work."
        >
          {state.mode === 'explore' && <ViewButtons thing={state.thing} dispatch={dispatch} />}
          {state.mode === 'follow' && (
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
          {state.mode === 'follow' && !hasFullMotion && (
            <MotionOffer
              onAccept={() => {
                setHasFullMotion(true)
                scene.current?.setMotion(true)
              }}
            />
          )}
          {state.mode === 'follow' && <JourneyPanel state={state} dispatch={dispatch} />}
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
function announcement({ mode, thing, journey, step, system, fault, target }: State) {
  switch (mode) {
    case 'explore':
      return pageOf(thing).title
    case 'follow':
      return `${step + 1}. ${JOURNEYS[journey].steps[step].title}`
    case 'run':
      return SYSTEMS[system].title
    case 'fault':
      return faultOf(fault).report(target).headline
  }
}

function ViewButtons({ thing, dispatch }: { thing: Thing; dispatch: (action: Action) => void }) {
  return (
    <div className="views" role="group" aria-label="View">
      {VIEWS.map((view) => (
        <button
          key={view.name}
          type="button"
          className="rk-pill"
          aria-pressed={view.thing.kind === thing.kind}
          onClick={() => dispatch({ type: 'thing', thing: view.thing })}
        >
          {view.name}
        </button>
      ))}
    </div>
  )
}
