import { useRef } from 'react'
import { moveFocus } from '../rack3d/moveFocus'
import { ALL_COPIES, ALL_STAGES, HERO, TEAM, numbersTo, rackOf, type Thing } from './layout'
import { PLACES } from './places'
import type { TrainPlan } from './plan'
import type { Action, State } from './state'

type Props = { state: State; plan: TrainPlan; dispatch: (action: Action) => void }

/** The three groups, one inside the other: all copies, the servers of our copy and the GPUs of one server. */
export function TrainMap({ state, plan, dispatch }: Props) {
  const map = useRef<HTMLDivElement>(null)
  const { mode, thing, stage } = state
  const toneOf = (key: string, part?: string) =>
    [...plan.paint].reverse().find((paint) => paint.tone !== 'highlight' && (paint.key === key || paint.key === key.split(' ')[0]) && (!part || !paint.parts || paint.parts.test(part)))?.tone
  const isOff = (n: number) => mode !== 'explore' && !!plan.lit && !plan.lit.has(n === HERO ? 'hero' : `copy ${n}`) && ![...plan.lit].some((key) => n === HERO && key.startsWith('server'))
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
  return (
    <div className="map site-map train-map" ref={map} onKeyDown={(event) => moveFocus(event, map.current)}>
      <h2>128 copies</h2>
      <button type="button" className="copies" aria-label="Our copy, one of 128" onClick={() => dispatch({ type: 'thing', thing: { kind: 'copy', n: 1 } })}>
        {ALL_COPIES.map((n) => (
          <i key={n} className={[n === HERO && 'ours', isOff(n) && 'off', toneOf(n === HERO ? 'hero 1' : `copy ${n}`)].filter(Boolean).join(' ')} />
        ))}
      </button>
      <h2>Our 16 servers</h2>
      <div className="plan servers" role="group" aria-label="The servers of our copy">
        {ALL_STAGES.map((n) => cell({ kind: 'server', n }, `${n}`, `Server ${n}`, toneOf(`server ${n}`)))}
      </div>
      <h2>GPUs in server {stage}</h2>
      <div className="plan gpus" role="group" aria-label={`The GPUs of server ${stage}`}>
        {numbersTo(TEAM).map((n) => cell({ kind: 'gpu', n }, `${n}`, `GPU ${n}`, toneOf(`server ${stage}`, `GPU ${n}`)))}
      </div>
      <h3>Places</h3>
      <div className="places">
        {PLACES.map(({ kind, name }) => (
          <button
            key={kind}
            type="button"
            aria-pressed={mode === 'explore' && kind === (thing.kind === 'tray' ? 'server' : thing.kind)}
            onClick={() => dispatch({ type: 'thing', thing: { kind, n: kind === 'server' ? stage : kind === 'rack' ? rackOf(stage) : 1 } })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
