import { useRef, type CSSProperties } from 'react'
import { moveFocus } from '../rack3d/moveFocus'
import type { Tone } from '../rack3d/plan'
import { ALL_CAMPUSES, ALL_CITIES, MAP, campusPlace, entryPlace, keyOf, type Thing } from './layout'
import { coastAt } from './land'
import { cutOf } from './faults'
import { PLACES, thingName } from './places'
import type { RegionPlan } from './plan'
import { ALL_STRETCHES, stretchPath } from './routes'
import type { Action, State } from './state'

type Props = { state: State; plan: RegionPlan; dispatch: (action: Action) => void }

const WIDTH = 2 * MAP.halfX
const DEPTH = 2 * MAP.halfZ
/** A place on the map in percent. */
const spot = ({ x, z }: { x: number; z: number }): CSSProperties => ({
  left: `${(100 * (x + MAP.halfX)) / WIDTH}%`,
  top: `${(100 * (z + MAP.halfZ)) / DEPTH}%`,
})
const line = (points: number[][]) => points.map(([x, z], i) => `${i ? 'L' : 'M'}${(x + MAP.halfX).toFixed(0)} ${(z + MAP.halfZ).toFixed(0)}`).join('')
const COAST = `${line(
  Array.from({ length: 180 }, (_, i) => {
    const angle = (i / 180) * 2 * Math.PI
    return [Math.cos(angle) * coastAt(angle), Math.sin(angle) * coastAt(angle)]
  }),
)}Z`
const ROUTES = ALL_STRETCHES.map((n) => {
  // Every third point is enough at this size.
  const points = stretchPath(n).filter((_, i, all) => i % 3 === 0 || i === all.length - 1)
  return { n, d: line(points.map(([x, , z]) => [x, z])) }
})

const SPOTS: { thing: Thing; at: CSSProperties; text?: string }[] = [
  ...ALL_CAMPUSES.map((n) => ({ thing: { kind: 'campus', n } as Thing, at: spot(campusPlace(n)), text: campusPlace(n).name })),
  ...ALL_CITIES.map((n) => ({ thing: { kind: 'entry', n } as Thing, at: spot(entryPlace(n)) })),
]

/** The country from above, with north at the top. */
export function RegionMap({ state, plan, dispatch }: Props) {
  const map = useRef<HTMLDivElement>(null)
  const tones = new Map<string, Tone>()
  for (const { key, tone } of plan.paint) tones.set(key, tone)
  const chosen = state.mode === 'explore' ? keyOf(state.thing) : ''
  const cut = state.mode === 'fault' && state.fault === 'cut' ? cutOf(state.target).closed : state.mode === 'fault' && state.fault === 'hut' ? 2 : 0
  return (
    <div className="map site-map" ref={map} onKeyDown={(event) => moveFocus(event, map.current)}>
      <h2>Map of the regions</h2>
      <div className="plan region-plan" role="group" aria-label="The country from above, north at the top">
        <svg viewBox={`0 0 ${WIDTH} ${DEPTH}`} aria-hidden="true">
          <path className="coast" d={COAST} />
          {ROUTES.map(({ n, d }) => (
            <path key={n} className={n === cut ? 'fiber broken' : 'fiber'} d={d} />
          ))}
        </svg>
        {SPOTS.map(({ thing, at, text }, i) => {
          const key = keyOf(thing)
          const tone = tones.get(key) ?? tones.get(thing.kind)
          const isOff = state.mode !== 'explore' && !!plan.lit && !tone && !plan.lit.has(key) && !plan.lit.has(thing.kind)
          const name = thingName(thing) + (tone === 'broken' ? ', failed' : tone === 'slower' ? ', affected' : '')
          return (
            <button
              key={key}
              type="button"
              className={['cell', thing.kind, tone, isOff && 'off'].filter(Boolean).join(' ')}
              style={at}
              aria-label={name}
              aria-current={key === chosen ? 'true' : undefined}
              title={name}
              // One stop for the Tab key. The arrow keys move inside the map.
              tabIndex={i ? -1 : 0}
              onClick={() => dispatch({ type: 'thing', thing })}
            >
              {text}
            </button>
          )
        })}
      </div>
      <div className="key">
        <span>
          <i className="key-gpu" />
          Campus, 442,368 GPUs
        </span>
        <span>
          <i className="key-switch" />
          Entry point in a city
        </span>
        <span>
          <i className="key-fiber" />
          Fiber route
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
