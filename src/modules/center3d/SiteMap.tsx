import { useRef, type ReactNode } from 'react'
import type { Tone } from '../rack3d/plan'
import { moveFocus } from '../rack3d/moveFocus'
import { UNITS_PER_HALL, keyOf, thingName, unitIn, type Thing } from './layout'
import { PLACES } from './places'
import type { CenterPlan } from './plan'
import type { Action, State } from './state'

type Props = { state: State; plan: CenterPlan; dispatch: (action: Action) => void }

const COLUMNS = Array.from({ length: UNITS_PER_HALL / 2 }, (_, i) => i)

/** The units of a hall as they stand on the site: north row first, from west to east. */
const unitsOnMap = (hall: number) =>
  [0, 1].flatMap((row) => {
    const units = COLUMNS.map((i) => unitIn(hall, row * COLUMNS.length + i + 1))
    // The spine is east of halls 1 and 3.
    return hall % 2 ? units.reverse() : units
  })

/** The building from above, with north at the top. A click on a unit takes the camera there. */
export function SiteMap({ state, plan, dispatch }: Props) {
  const map = useRef<HTMLDivElement>(null)
  const tones = new Map<string, Tone>()
  for (const { key, tone, amount } of plan.paint) if (amount >= 0.5) tones.set(key, tone)
  const chosen = state.mode === 'explore' ? keyOf(state.thing) : ''
  const first = state.mode === 'explore' && state.thing.kind === 'unit' ? state.thing.n : 1
  const toneOf = ({ kind, n }: Thing) => tones.get(`${kind} ${n}`) ?? tones.get(kind)

  const cell = (thing: Thing, children?: ReactNode) => {
    const key = keyOf(thing)
    const tone = toneOf(thing)
    const isUnit = thing.kind === 'unit'
    const isOff =
      state.mode !== 'explore' && !!plan.lit && !tone && !plan.lit.has(key) && !plan.lit.has(thing.kind)
    const name = thingName(thing) + (tone === 'broken' ? ', failed' : tone === 'slower' ? ', affected' : '')
    return (
      <button
        key={key}
        type="button"
        className={['cell', thing.kind, tone, isOff && 'off'].filter(Boolean).join(' ')}
        aria-label={name}
        aria-current={key === chosen ? 'true' : undefined}
        title={name}
        // One stop for the Tab key. The arrow keys move inside the map.
        tabIndex={isUnit && thing.n === first ? 0 : -1}
        onClick={() => dispatch({ type: 'thing', thing })}
      >
        {children}
      </button>
    )
  }
  const wing = (hall: number) => (
    <div className="wing" key={hall}>
      <button
        type="button"
        className="wing-name"
        aria-current={chosen === `hall ${hall}` || undefined}
        onClick={() => dispatch({ type: 'thing', thing: { kind: 'hall', n: hall } })}
      >
        Hall {hall}
      </button>
      <div className="units">{unitsOnMap(hall).map((n) => cell({ kind: 'unit', n }))}</div>
    </div>
  )

  return (
    <div className="map site-map" ref={map} onKeyDown={(event) => moveFocus(event, map.current)}>
      <h2>Site map</h2>
      <div className="plan" role="group" aria-label="Units and rooms of the building, north at the top">
        {cell({ kind: 'coolers', n: 1 })}
        {cell({ kind: 'plant', n: 1 })}
        <div className="wings">{[1, 3].map(wing)}</div>
        <div className="middle">
          {cell({ kind: 'core', n: 1 })}
          {cell({ kind: 'spine', n: 1 })}
          {cell({ kind: 'core', n: 2 })}
        </div>
        <div className="wings">{[2, 4].map(wing)}</div>
        {cell({ kind: 'plant', n: 2 })}
        {cell({ kind: 'coolers', n: 2 })}
      </div>
      <div className="key">
        <span>
          <i className="key-gpu" />
          Unit, 1,152 GPUs
        </span>
        <span>
          <i className="key-switch" />
          Network
        </span>
        <span>
          <i className="key-cooling" />
          Cooling
        </span>
      </div>
      <h3>Places</h3>
      <div className="places">
        {PLACES.map(({ thing, name }) => (
          <button
            key={name}
            type="button"
            aria-pressed={state.mode === 'explore' && thing.kind === state.thing.kind}
            onClick={() => dispatch({ type: 'thing', thing })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
