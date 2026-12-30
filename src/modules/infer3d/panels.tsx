import { Link } from 'react-router'
import { Choice, Note, PinList, Slider, StepDots, Tabs } from '../rack3d/PanelParts'
import { EvidenceTag, FactList, Text } from '../rack3d/Text'
import { MOST_RATE, MemoryBars, RushChart, SpeedBars, TripBars } from './charts'
import { FAULTS, GROUPS, faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { GPUS, HERO, PIECES, RACKS, SERVERS, STOPS, isStop, rackOf, upperIn, type Piece, type Thing, type ThingKind } from './layout'
import { CHIPS, LINES, WAYS, whole, type Bits, type Chip, type Line } from './numbers'
import { PIECE_NAMES, pageOf } from './places'
import type { Label } from './plan'
import { SOURCES } from './sources'
import type { Action, Journey, State, System, Values } from './state'
import { LENGTHS, SYSTEMS } from './systems'

type Props = { state: State; dispatch: (action: Action) => void }

export function ExplorePanel({ state, dispatch, labels, isNarrow }: Props & { labels: Label[]; isNarrow: boolean }) {
  const { title, text, facts } = pageOf(state.thing, state.server)
  const { thing, server } = state
  return (
    <>
      <h2>{title}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      {(thing.kind === 'server' || thing.kind === 'tray') && (
        <Tabs
          label="Parts of the server"
          options={[{ id: 'all', name: 'All' }, ...PIECES.map((id) => ({ id, name: PIECE_NAMES[id] }))]}
          value={thing.kind === 'server' ? 'all' : PIECES[thing.n - 1]}
          onChange={(id) => dispatch({ type: 'thing', thing: id === 'all' ? { kind: 'server', n: server } : { kind: 'tray', n: PIECES.indexOf(id as Piece) + 1 } })}
        />
      )}
      <PlaceButtons state={state} dispatch={dispatch} />
      <FactList facts={facts} />
      {isNarrow && labels.length > 1 && <PinList labels={labels} dispatch={dispatch} />}
    </>
  )
}

/** Ways to go on from here, so nobody has to hit a small target. */
function PlaceButtons({ state: { thing, server }, dispatch }: Props) {
  const { kind, n } = thing
  const show = (to: Thing) => dispatch({ type: 'thing', thing: to })
  const block: [string, Thing] = ['Whole block', { kind: 'block', n: 1 }]
  const hall: [string, Thing] = ['Our hall', { kind: 'hall', n: 1 }]
  const building: [string, Thing] = ['Whole building', { kind: 'building', n: 1 }]
  const trip: [string, Thing] = ['Whole trip', { kind: 'trip', n: 1 }]
  /** The next stop on the way. After the last one comes the building. */
  const next = STOPS[STOPS.findIndex((stop) => stop === kind) + 1]
  const gpuTray: Thing = { kind: 'tray', n: PIECES.indexOf('gpus') + 1 }
  const inside: Partial<Record<ThingKind, [string, Thing]>> = {
    center: ['Look inside', building[1]],
    building: ['Go to our hall', hall[1]],
    gate: ['Go to our hall', hall[1]],
    hall: ['Go to our block', block[1]],
    block: ['Go to one rack', { kind: 'rack', n: rackOf(HERO) }],
    rack: ['Open a server', { kind: 'server', n: rackOf(server) === n ? server : upperIn(n) }],
    server: ['Open the GPU tray', gpuTray],
    tray: ['Go to one GPU', { kind: 'gpu', n: 1 }],
  }
  const outside: Partial<Record<ThingKind, [string, Thing]>> = {
    building: trip,
    gate: building,
    hall: building,
    air: hall,
    power: building,
    yard: building,
    dock: building,
    people: building,
    block: hall,
    network: block,
    rack: block,
    server: ['Whole rack', { kind: 'rack', n: rackOf(server) }],
    tray: ['Whole server', { kind: 'server', n: server }],
    gpu: ['GPU tray', gpuTray],
  }
  const count = { rack: RACKS, server: SERVERS, gpu: GPUS }[kind as string]
  const go = (way: [string, Thing] | undefined, look: string) =>
    way && (
      <button type="button" className={look} onClick={() => show(way[1])}>
        {way[0]}
      </button>
    )
  const follow = (journey: Journey, text: string) => (
    <button type="button" className="rk-btn main" onClick={() => dispatch({ type: 'journey', journey })}>
      {text}
    </button>
  )
  return (
    <div className="rk-bar">
      {(kind === 'trip' || kind === 'phone') && follow('question', 'Follow a question')}
      {go(inside[kind], 'rk-btn main')}
      {kind === 'block' && go(['See the switches', { kind: 'network', n: 1 }], 'rk-btn')}
      {kind === 'air' && follow('air', 'Follow the air')}
      {(kind === 'power' || kind === 'yard') && follow('power', 'Follow the power')}
      {count && go(['Next', { kind, n: (n % count) + 1 }], 'rk-btn')}
      {isStop(kind) && kind !== 'trip' && next && go(['Next stop', { kind: next, n: 1 }], 'rk-btn main')}
      {isStop(kind) && kind !== 'trip' ? go(trip, 'rk-btn') : go(outside[kind], 'rk-btn')}
    </div>
  )
}

export function JourneyPanel({ state: { journey, step }, dispatch }: Props) {
  const { intro, steps } = JOURNEYS[journey]
  const { title, text, note, evidence, source } = steps[step]
  const isLast = step === steps.length - 1
  const goTo = (next: number) => dispatch({ type: 'step', step: next })
  return (
    <>
      <Tabs
        label="What to follow"
        options={(Object.keys(JOURNEYS) as Journey[]).map((id) => ({ id, name: JOURNEYS[id].name }))}
        value={journey}
        onChange={(id) => dispatch({ type: 'journey', journey: id })}
      />
      <StepDots titles={steps.map((other) => other.title)} step={step} onStep={goTo} />
      {step === 0 && <p className="small">{intro}</p>}
      <h2>
        {step + 1}. {title}
      </h2>
      <p>
        <Text>{text}</Text>
      </p>
      <Note evidence={evidence} source={source}>
        {note}
      </Note>
      <div className="rk-bar">
        <button type="button" className="rk-btn" disabled={step === 0} onClick={() => goTo(step - 1)}>
          Back
        </button>
        <button type="button" className="rk-btn main" onClick={() => goTo(isLast ? 0 : step + 1)}>
          {isLast ? 'Start again' : 'Next'}
        </button>
      </div>
      {journey === 'memory' && (
        <p className="swing-key value-key">
          <span>
            <i className="data" /> Model
          </span>
          <span>
            <i className="moved" /> Notes
          </span>
          <span>
            <i className="rest" /> Free
          </span>
        </p>
      )}
    </>
  )
}

export function RunPanel({ state, dispatch }: Props) {
  const { system, chip, bits, tokens, rate, line, km, hasDoor } = state
  const { title, text, now, small, note, evidence, source } = SYSTEMS[system]
  const set = (values: Values) => dispatch({ type: 'set', values })
  const length = (name: string) => (
    <Choice name={name} options={LENGTHS.map((value) => ({ value, text: whole(value) }))} value={tokens} onChange={(value) => set({ tokens: value })} />
  )
  return (
    <>
      <Tabs
        label="What to try"
        options={(Object.keys(SYSTEMS) as System[]).map((id) => ({ id, name: SYSTEMS[id].name }))}
        value={system}
        onChange={(id) => dispatch({ type: 'system', system: id })}
      />
      <h2>{title}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      {system === 'trip' && (
        <>
          <Choice name="Connection" options={(Object.keys(LINES) as Line[]).map((value) => ({ value, text: LINES[value].name }))} value={line} onChange={(value) => set({ line: value })} />
          <Choice name="Distance to the data center" options={WAYS.map((way) => ({ value: way.km, text: `${whole(way.km)} km` }))} value={km} onChange={(value) => set({ km: value })} />
          <p className="small">{WAYS.find((way) => way.km === km)?.name}</p>
          <Choice name="Front door near the person" options={[{ value: true, text: 'Yes' }, { value: false, text: 'No' }]} value={hasDoor} onChange={(value) => set({ hasDoor: value })} />
          <TripBars line={line} km={km} hasDoor={hasDoor} />
        </>
      )}
      {system === 'memory' && (
        <>
          <Choice name="GPU" options={(['h200', 'h100'] as Chip[]).map((value) => ({ value, text: CHIPS[value].name }))} value={chip} onChange={(value) => set({ chip: value })} />
          <Choice name="Numbers in the model" options={([8, 16] as Bits[]).map((value) => ({ value, text: `${value} bits` }))} value={bits} onChange={(value) => set({ bits: value })} />
          {length('Tokens in one conversation')}
          <MemoryBars chip={chip} bits={bits} tokens={tokens} />
        </>
      )}
      {system === 'speed' && (
        <>
          {length('Tokens in the question')}
          <SpeedBars tokens={tokens} />
        </>
      )}
      {system === 'rush' && (
        <>
          <Slider name="Questions" value={rate} unit=" per second" range={[10, MOST_RATE, 10]} onChange={(value) => set({ rate: value })} />
          <RushChart rate={rate} />
        </>
      )}
      <FactList facts={now(state)} />
      <p className="small after-facts">{small}</p>
      <Note title="Worth knowing" evidence={evidence} source={source}>
        {note}
      </Note>
    </>
  )
}

export function FaultPanel({ state, dispatch }: Props) {
  const { headline, summary, evidence, facts, note, noteEvidence, noteSource } = faultOf(state.fault)
  return (
    <>
      <h2>Break something</h2>
      <p>Choose what goes wrong and see what the people who ask feel. Red is where it starts and amber feels the effect.</p>
      {GROUPS.map((group) => (
        <div key={group}>
          <h3 className="fault-group">{group}</h3>
          <div className="faults" role="group" aria-label={group}>
            {FAULTS.filter((other) => other.group === group).map(({ id, name }) => (
              <button key={id} type="button" aria-pressed={id === state.fault} onClick={() => dispatch({ type: 'fault', fault: id })}>
                {name}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="big">
        <Text>{headline}</Text>
      </div>
      <p>
        <Text>{summary}</Text> <EvidenceTag evidence={evidence} />
      </p>
      <FactList facts={facts} />
      <Note title="Worth knowing" evidence={noteEvidence} source={noteSource}>
        {note}
      </Note>
      {state.fault === 'slow' && (
        <div className="rk-bar">
          <Link className="rk-btn" to="/systems/ai-training">
            See it in training
          </Link>
        </div>
      )}
    </>
  )
}

export function Sources() {
  return (
    <details>
      <summary>Sources and how to read this</summary>
      <ul>
        <li>
          <b>Documented</b>: a public source says it. <b>Calculated</b>: worked out from sourced numbers.{' '}
          <b>Inferred</b>: reasoned from the sources, open to correction.
        </li>
        <li>
          The servers follow the pictures in NVIDIA’s user guide for DGX H200, and the racks follow the pictures in
          its SuperPOD design. We measured sizes that the text does not give.
        </li>
        <li>
          Meta, NVIDIA and MLCommons all published numbers for this model. They tested different versions and lengths, so
          their speeds cannot be compared directly. Newer software is faster.
        </li>
        <li>
          The city, the land and all buildings are invented. What stands in the data center follows NVIDIA’s guide for
          such a hall and Vertiv’s plan for one block. The phone, the racks and the houses share one scale.
        </li>
        <li>The light shows where data goes. It is far slower than the real thing.</li>
        {Object.values(SOURCES).map(({ title, url }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener">
              {title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}
