import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { ExplorePanel } from './ExplorePanel'
import { FaultPanel } from './FaultPanel'
import { RackMap } from './RackMap'
import { SourceList } from './SourceList'
import { Stage } from './Stage'
import { TokenPanel } from './TokenPanel'
import { TracePanel } from './TracePanel'
import { STEPS, partText, titleOf } from './facts'
import type { System } from './layout'
import { planFor, type PartBoxes, type Plan } from './plan'
import { START, reduce, type Mode, type State } from './state'
import './rack3d.css'

const MODES: { mode: Mode; text: string }[] = [
  { mode: 'explore', text: 'Explore' },
  { mode: 'token', text: 'Follow a token' },
  { mode: 'fault', text: 'Break a part' },
  { mode: 'trace', text: 'Trace NVLink' },
]

const SYSTEMS: { system: System; text: string }[] = [
  { system: 'nvl72', text: 'One rack' },
  { system: 'catalina', text: 'Two racks' },
]

export function RackModel() {
  const [state, dispatch] = useReducer(reduce, START)
  const [parts, setParts] = useState<PartBoxes | null>(null)
  const [isNarrow, setIsNarrow] = useState(false)
  const plan = useMemo(() => planFor(state, parts), [state, parts])
  const root = useHeaderHeight()
  const panel = useRef<HTMLElement>(null)

  // A new page of text starts at its top.
  const page = `${state.system} ${state.mode} ${state.view} ${state.step}`
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [page])

  return (
    <div className="rack3d" ref={root}>
      <div className="controls">
        <nav className="modes" aria-label="What to do with the rack">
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
        <div className="systems" role="group" aria-label="How the 72 GPUs are built">
          {SYSTEMS.map(({ system, text }) => (
            <button
              key={system}
              type="button"
              aria-pressed={system === state.system}
              onClick={() => dispatch({ type: 'system', system })}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="app">
        <RackMap key={state.system} state={state} plan={plan} dispatch={dispatch} />
        <Stage
          key={`stage ${state.system}`}
          state={state}
          plan={plan}
          dispatch={dispatch}
          isNarrow={isNarrow}
          onNarrow={setIsNarrow}
          onReady={setParts}
        />
        <aside className="panel" ref={panel} aria-label="Details">
          {state.mode === 'explore' && (
            <ExplorePanel state={state} dispatch={dispatch} labels={plan.labels} isNarrow={isNarrow} />
          )}
          {state.mode === 'token' && <TokenPanel system={state.system} step={state.step} dispatch={dispatch} />}
          {plan.report && <FaultPanel state={state} dispatch={dispatch} report={plan.report} />}
          {state.mode === 'trace' && <TracePanel state={state} dispatch={dispatch} />}
          <SourceList />
        </aside>
      </div>
      <div className="sr" aria-live="polite">
        {announcement(state, plan)}
      </div>
    </div>
  )
}

/** What a screen reader says after a change. */
function announcement(state: State, plan: Plan) {
  if (plan.report) return plan.report.headline
  if (state.mode === 'token') return `${state.step + 1}. ${STEPS[state.system][state.step].title}`
  if (state.mode === 'trace') return 'Trace NVLink between two GPUs'
  return state.part ? `${state.part}. ${partText(state.system, state.part)}` : titleOf(state)
}

/** On a phone the model stays in view under the site header, so the styles need the header's height. */
function useHeaderHeight() {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header')
    if (!header) return
    const watcher = new ResizeObserver(() => {
      root.current?.style.setProperty('--head', `${header.offsetHeight}px`)
    })
    watcher.observe(header)
    return () => watcher.disconnect()
  }, [])
  return root
}
