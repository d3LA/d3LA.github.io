import { useRef } from 'react'
import { moveFocus } from '../rack3d/moveFocus'
import { ALL_SERVERS, GPUS, HERO, RACKS, isArea, isStop, numbersTo, rackOf, type Thing, type ThingKind } from './layout'
import { BUILDING_PLACES, PLACES, WAY_STOPS } from './places'
import type { InferPlan } from './plan'
import type { Action, State } from './state'

type Props = { state: State; plan: InferPlan; dispatch: (action: Action) => void }

/** The servers as they stand in the two rows, and the GPUs of one of them. */
export function InferMap({ state, plan, dispatch }: Props) {
  const map = useRef<HTMLDivElement>(null)
  const { mode, thing, server } = state
  const toneOf = (key: string, part: string) =>
    [...plan.paint].reverse().find((paint) => paint.tone !== 'highlight' && paint.amount > 0 && (paint.key === key || paint.key === key.split(' ')[0]) && (!paint.parts || paint.parts.test(part)))?.tone
  /** A server also stands out when one of its parts has a problem. On a journey the colors mean something else. */
  const serverTone = (n: number) => {
    if (mode === 'follow') return undefined
    const tones = [toneOf(`server ${n}`, 'Server'), ...(mode === 'fault' ? numbersTo(GPUS).map((gpu) => toneOf(`server ${n}`, `GPU ${gpu}`)) : [])]
    const isFull = mode === 'fault' && state.fault === 'full' && n === HERO
    return isFull || tones.includes('broken') ? 'broken' : tones.includes('slower') ? 'slower' : undefined
  }
  const cell = (to: Thing, text: string, name: string, tone?: string) => (
    <button
      key={text}
      type="button"
      className={['cell', tone].filter(Boolean).join(' ')}
      aria-label={name + (tone === 'broken' ? ', failed' : tone === 'slower' ? ', affected' : '')}
      aria-current={mode === 'explore' && to.kind === thing.kind && to.n === thing.n ? 'true' : undefined}
      tabIndex={text === '1' ? 0 : -1}
      onClick={() => dispatch({ type: 'thing', thing: to })}
    >
      {text}
    </button>
  )
  const row = (name: string, from: number) => (
    <div className="plan servers" role="group" aria-label={name}>
      {ALL_SERVERS.slice(from, from + RACKS).map((n) => cell({ kind: 'server', n }, `${n}`, `Server ${n}`, serverTone(n)))}
    </div>
  )
  /** The place that has a problem. */
  const broken: ThingKind | undefined = mode === 'fault' ? ({ cut: 'fiber', door: 'edge', names: 'carrier', grid: 'yard', line: 'power', fan: 'air' } as Partial<Record<string, ThingKind>>)[state.fault] : undefined
  const list = (places: typeof PLACES) => (
    <div className="places">
      {places.map(({ kind, name }) => (
        <button
          key={kind}
          type="button"
          className={kind === broken ? 'has-problem' : undefined}
          aria-label={kind === broken ? `${name}, has a problem` : undefined}
          aria-pressed={mode === 'explore' && kind === (thing.kind === 'tray' ? 'server' : thing.kind)}
          onClick={() => dispatch({ type: 'thing', thing: { kind, n: kind === 'server' ? server : kind === 'rack' ? rackOf(server) : 1 } })}
        >
          {name}
        </button>
      ))}
    </div>
  )
  return (
    <div className="map site-map infer-map" ref={map} onKeyDown={(event) => moveFocus(event, map.current)}>
      <section className={isStop(thing.kind) ? 'near' : undefined}>
        <h2>On the way</h2>
        {list(WAY_STOPS)}
      </section>
      <section className={isArea(thing.kind) ? 'near' : undefined}>
        <h2>In the building</h2>
        {list(BUILDING_PLACES)}
      </section>
      <section className={isStop(thing.kind) || isArea(thing.kind) ? undefined : 'near'}>
        <h2>In our block</h2>
        {list(PLACES)}
        <h2>32 servers in two rows</h2>
        {row('The servers of the back row', 0)}
        {row('The servers of the front row', RACKS)}
        <h2>GPUs in server {server}</h2>
        <div className="plan gpus" role="group" aria-label={`The GPUs of server ${server}`}>
          {numbersTo(GPUS).map((n) => cell({ kind: 'gpu', n }, `${n}`, `GPU ${n}`, mode === 'follow' ? undefined : toneOf(`server ${server}`, `GPU ${n}`)))}
        </div>
      </section>
    </div>
  )
}
