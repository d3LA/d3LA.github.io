import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { PinList } from '../rack3d/PanelParts'
import { MotionOffer, Player } from '../rack3d/Player'
import { Viewport } from '../rack3d/Viewport'
import { useHeaderHeight } from '../rack3d/useHeaderHeight'
import { usePlayback } from '../rack3d/usePlayback'
import type { SceneElements } from '../rack3d/viewer'
import { RegionMap } from './RegionMap'
import { faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { NORTH, type Thing } from './layout'
import { ExplorePanel, FaultPanel, JourneyPanel, RunPanel, Sources } from './panels'
import { pageOf } from './places'
import { planFor, type RegionPlan } from './plan'
import { RegionScene } from './scene'
import { START, reduce, type Action, type Mode, type State } from './state'
import { SYSTEMS } from './systems'
import '../rack3d/rack3d.css'
import '../hall3d/hall3d.css'
import '../center3d/center3d.css'
import './region3d.css'

const MODES: { mode: Mode; text: string }[] = [
  { mode: 'explore', text: 'Explore' },
  { mode: 'follow', text: 'Follow' },
  { mode: 'run', text: 'Run it' },
  { mode: 'fault', text: 'Break something' },
]
/** The buttons on the drawing: the whole map and what lies on it. */
const VIEWS: { thing: Thing; name: string }[] = [
  { thing: { kind: 'map', n: 1 }, name: 'Map' },
  { thing: { kind: 'campus', n: NORTH }, name: 'Campus' },
  { thing: { kind: 'hut', n: 1 }, name: 'Hut' },
  { thing: { kind: 'entry', n: 1 }, name: 'City' },
]

export function RegionModel() {
  const [state, dispatch] = useReducer(reduce, START)
  const [isNarrow, setIsNarrow] = useState(false)
  const { scenes, counter, hasFullMotion, allowMotion, onReady } = usePlayback<RegionPlan, RegionScene>({
    move: state.cameraResets,
    isPlaying: state.isPlaying,
    dispatch,
  })
  // The player doesn't change the drawing.
  const { isPlaying: _, ...drawn } = state
  const key = JSON.stringify({ ...drawn, scenes })
  const plan = useMemo(() => planFor({ ...START, ...JSON.parse(key) } as State), [key])
  const root = useHeaderHeight()
  const panel = useRef<HTMLElement>(null)

  // A new page of text starts at its top.
  const page = `${state.mode} ${state.thing.kind} ${state.journey} ${state.step} ${state.system}`
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [page])

  const create = useCallback(
    (elements: SceneElements, onNarrow: (isNarrow: boolean) => void) =>
      new RegionScene(elements, dispatch, onNarrow),
    [],
  )
  const { steps } = JOURNEYS[state.journey]
  return (
    // The styles of the hall call a journey "data".
    <div className={`rack3d hall3d center3d region3d mode-${state.mode === 'follow' ? 'data' : state.mode}`} ref={root}>
      <div className="controls">
        <nav className="modes" aria-label="What to do on the map">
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
        <RegionMap state={state} plan={plan} dispatch={dispatch} />
        <Viewport
          plan={plan}
          create={create}
          onReady={onReady}
          onNarrow={setIsNarrow}
          isNarrow={isNarrow}
          dispatch={dispatch}
          about="3D map of four AI campuses joined by fiber. Drag or use the arrow keys to turn it. Plus and minus zoom."
          fallback="The 3D model needs WebGL2, which this browser has turned off. The flat map and every page of text still work."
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
          {state.mode === 'follow' && !hasFullMotion && <MotionOffer onAccept={allowMotion} />}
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
