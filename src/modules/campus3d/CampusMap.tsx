import { useRef, type CSSProperties } from 'react'
import { moveFocus } from '../rack3d/moveFocus'
import type { Tone } from '../rack3d/plan'
import { CAMPUS, GAS, HUB, SOLAR, SUBSTATION, ALL_SITES, hubZ, keyOf, sitePlace, thingName, type Thing } from './layout'
import { PLACES } from './places'
import type { CampusPlan } from './plan'
import type { Action, State } from './state'

type Props = { state: State; plan: CampusPlan; dispatch: (action: Action) => void }

/** A place on the map in percent, from meters on the campus. */
function box(x: number, z: number, halfX: number, halfZ: number): CSSProperties {
  const [width, depth] = [2 * CAMPUS.halfX, CAMPUS.south - CAMPUS.north]
  const share = (value: number, all: number) => `${((100 * value) / all).toFixed(2)}%`
  return {
    left: share(x - halfX + CAMPUS.halfX, width),
    top: share(z - halfZ - CAMPUS.north, depth),
    width: share(2 * halfX, width),
    height: share(2 * halfZ, depth),
  }
}
const SPOTS: { thing: Thing; at: CSSProperties; text?: string }[] = [
  ...ALL_SITES.map((n) => ({ thing: { kind: 'site', n } as Thing, at: box(sitePlace(n).x, sitePlace(n).z, 385, 385), text: String(n) })),
  // The hubs are larger than on the land, so a finger can hit them.
  ...[1, 2].map((n) => ({ thing: { kind: 'hub', n } as Thing, at: box(0, hubZ(n), HUB.halfX * 2.9, HUB.halfZ * 3) })),
  { thing: { kind: 'substation', n: 1 }, at: box(0, (SUBSTATION.north + SUBSTATION.south) / 2, SUBSTATION.halfX, 150) },
  { thing: { kind: 'gas', n: 1 }, at: box(GAS.x, GAS.z, GAS.halfX + 40, 130) },
  { thing: { kind: 'solar', n: 1 }, at: box(SOLAR.x, SOLAR.z, SOLAR.halfX, 130) },
]

/** The campus from above, with north at the top. */
export function CampusMap({ state, plan, dispatch }: Props) {
  const map = useRef<HTMLDivElement>(null)
  const tones = new Map<string, Tone>()
  // One failed turbine only weakens its plant.
  for (const { key, tone, amount } of plan.paint) if (amount >= 0.5) tones.set(key, key === 'gas' ? 'slower' : tone)
  const chosen = state.mode === 'explore' ? keyOf(state.thing) : ''
  return (
    <div className="map site-map" ref={map} onKeyDown={(event) => moveFocus(event, map.current)}>
      <h2>Campus map</h2>
      <div className="plan campus-plan" role="group" aria-label="The campus from above, north at the top">
        {SPOTS.map(({ thing, at, text }, i) => {
          const key = keyOf(thing)
          const tone = tones.get(key) ?? tones.get(thing.kind)
          const isOff = plan.hidden.has(key) || (state.mode !== 'explore' && !!plan.lit && !tone && !plan.lit.has(key) && !plan.lit.has(thing.kind))
          const name = thingName(thing) + (tone === 'broken' ? ', failed' : tone === 'slower' ? ', affected' : plan.hidden.has(key) ? ', not built yet' : '')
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
          Data center, 110,592 GPUs
        </span>
        <span>
          <i className="key-switch" />
          Network hub
        </span>
        <span>
          <i className="key-power" />
          Power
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
