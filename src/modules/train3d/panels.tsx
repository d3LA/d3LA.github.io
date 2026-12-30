import { Link } from 'react-router'
import { Ladder } from '../rack3d/Ladder'
import { Choice, Note, PinList, Slider, StepDots, Tabs } from '../rack3d/PanelParts'
import { EvidenceTag, FactList, Text } from '../rack3d/Text'
import { LineChart, MOST_MINUTES, SaveBars, StopChart } from './charts'
import { FAULTS, GROUPS, faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { TALK_SCALE } from './ladders'
import { OPEN_STAGE, PIECES, RACKS_PER_COPY, SERVERS_PER_RACK, STAGES, TEAM, rackOf, type Piece, type Thing, type ThingKind } from './layout'
import { PIECE_NAMES, pageOf } from './places'
import type { Label } from './plan'
import { SOURCES } from './sources'
import type { Action, Journey, State, System } from './state'
import { SIZES, SYSTEMS } from './systems'

type Props = { state: State; dispatch: (action: Action) => void }

export function ExplorePanel({ state, dispatch, labels, isNarrow }: Props & { labels: Label[]; isNarrow: boolean }) {
  const { title, text, facts } = pageOf(state.thing, state.stage)
  const { thing, stage } = state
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
          onChange={(id) => dispatch({ type: 'thing', thing: id === 'all' ? { kind: 'server', n: stage } : { kind: 'tray', n: PIECES.indexOf(id as Piece) + 1 } })}
        />
      )}
      <PlaceButtons state={state} dispatch={dispatch} />
      <FactList facts={facts} />
      {isNarrow && labels.length > 1 && <PinList labels={labels} dispatch={dispatch} />}
    </>
  )
}

/** The journey that starts at a place. */
const FOLLOW: Partial<Record<ThingKind, [string, Journey]>> = {
  job: ['Follow the text', 'data'],
  campus: ['Follow the text', 'data'],
  storage: ['Follow the text', 'data'],
  copy: ['Follow one step', 'step'],
  power: ['Follow the power', 'power'],
  air: ['Follow the air', 'air'],
}
/** Ways to go on from here, so nobody has to hit a small target. */
function PlaceButtons({ state: { thing, stage }, dispatch }: Props) {
  const { kind, n } = thing
  const show = (to: Thing) => dispatch({ type: 'thing', thing: to })
  const whole: [string, Thing] = ['Whole building', { kind: 'job', n: 1 }]
  const gpuTray: Thing = { kind: 'tray', n: PIECES.indexOf('gpus') + 1 }
  const inside: Partial<Record<ThingKind, [string, Thing]>> = {
    campus: ['See the building', { kind: 'building', n: 1 }],
    building: ['Open the roof', { kind: 'job', n: 1 }],
    hall: ['Go to one copy', { kind: 'copy', n: 1 }],
    job: ['Go to one copy', { kind: 'copy', n: 1 }],
    copy: ['Go to one rack', { kind: 'rack', n: rackOf(OPEN_STAGE) }],
    rack: ['Open a server', { kind: 'server', n: rackOf(stage) === n ? stage : n * SERVERS_PER_RACK }],
    server: ['Open the GPU tray', gpuTray],
    tray: ['Go to one GPU', { kind: 'gpu', n: 1 }],
  }
  const outside: Partial<Record<ThingKind, [string, Thing]>> = {
    building: ['Whole campus', { kind: 'campus', n: 1 }],
    job: ['Whole campus', { kind: 'campus', n: 1 }],
    storage: ['Whole campus', { kind: 'campus', n: 1 }],
    hall: whole,
    network: whole,
    power: whole,
    air: whole,
    people: whole,
    copy: ['Whole hall', { kind: 'hall', n: 1 }],
    rack: ['Whole copy', { kind: 'copy', n: 1 }],
    server: ['Whole rack', { kind: 'rack', n: rackOf(stage) }],
    tray: ['Whole server', { kind: 'server', n: stage }],
    gpu: ['GPU tray', gpuTray],
  }
  const count = { rack: RACKS_PER_COPY, server: STAGES, gpu: TEAM }[kind as string]
  const go = (way: [string, Thing] | undefined, look: string) =>
    way && (
      <button type="button" className={look} onClick={() => show(way[1])}>
        {way[0]}
      </button>
    )
  return (
    <div className="rk-bar">
      {FOLLOW[kind] && (
        <button type="button" className="rk-btn main" onClick={() => dispatch({ type: 'journey', journey: FOLLOW[kind]?.[1] ?? 'data' })}>
          {FOLLOW[kind][0]}
        </button>
      )}
      {go(inside[kind], FOLLOW[kind] ? 'rk-btn' : 'rk-btn main')}
      {count && go(['Next', { kind, n: (n % count) + 1 }], 'rk-btn')}
      {go(outside[kind], 'rk-btn')}
    </div>
  )
}

export function JourneyPanel({ state: { journey, step }, dispatch }: Props) {
  const { intro, steps } = JOURNEYS[journey]
  const { title, text, note, evidence, source, group, go } = steps[step]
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
      {go && (
        <div className="rk-bar go-on">
          {go.to ? (
            <Link className="rk-btn" to={go.to}>
              {go.text}
            </Link>
          ) : (
            <button type="button" className="rk-btn" onClick={() => dispatch({ type: 'journey', journey: go.journey ?? journey })}>
              {go.text}
            </button>
          )}
        </div>
      )}
      {group && <Ladder scale={TALK_SCALE} now={group} />}
    </>
  )
}

export function RunPanel({ state, dispatch }: Props) {
  const { system, texts, rounds, minutes, gpus } = state
  const { title, text, now, small, note, evidence, source } = SYSTEMS[system]
  const set = (values: Partial<Pick<State, 'texts' | 'rounds' | 'minutes' | 'gpus'>>) => dispatch({ type: 'set', values })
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
      {system === 'waiting' && (
        <>
          <Choice
            name="Texts for each copy"
            options={[4, 8, 16, 32].map((value) => ({ value, text: `${value}` }))}
            value={texts}
            onChange={(value) => set({ texts: value })}
          />
          <Choice
            name="Slices of the model on each server"
            options={[1, 2, 4, 8].map((value) => ({ value, text: `${value}` }))}
            value={rounds}
            onChange={(value) => set({ rounds: value })}
          />
          <LineChart texts={texts} rounds={rounds} />
        </>
      )}
      {system === 'saving' && (
        <>
          <Slider name="Time between two saves" value={minutes} unit=" min" range={[2, MOST_MINUTES, 2]} onChange={(value) => set({ minutes: value })} />
          <SaveBars minutes={minutes} />
        </>
      )}
      {system === 'size' && (
        <>
          <Choice name="GPUs in one job" options={SIZES.map(({ gpus: value, name }) => ({ value, text: name }))} value={gpus} onChange={(value) => set({ gpus: value })} />
          <StopChart gpus={gpus} />
        </>
      )}
      <FactList facts={now(state)} />
      <p className="small after-facts">{small}</p>
      <Note title="Worth knowing" evidence={evidence} source={source}>
        {note}
      </Note>
      {system === 'size' && (
        <div className="rk-bar">
          <Link className="rk-btn" to="/systems/ai-regions">
            Go to the regions
          </Link>
        </div>
      )}
    </>
  )
}

export function FaultPanel({ state, dispatch }: Props) {
  const { headline, summary, evidence, facts, note, noteEvidence, noteSource } = faultOf(state.fault)
  return (
    <>
      <h2>Break something</h2>
      <p>Choose what goes wrong and see what the rest of the job feels. Red has failed and amber feels the effect.</p>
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
          The numbers of GPUs, layers and stops come from Meta’s paper about Llama 3 405B. The building follows what
          Meta wrote about its data centers between 2014 and 2026. Meta publishes no floor plan, so the shape, the
          places of the rooms and the way of the cables are our own drawing.
        </li>
        <li>
          The power boards come from a paper of 2016 and the racks from 2023. That both stood in one building is our
          assumption. The numbers fit together: one panel can feed the eight racks of one copy.
        </li>
        <li>
          The way of the text through the storage follows an article of 2026. The paper about this run does not describe it.
        </li>
        <li>
          Not drawn: the switches of the second network for text and checkpoints, sprinklers, lights, cameras and the
          water supply of the mist. The other three halls have the same cooling floor. It shows only on hall 1.
        </li>
        <li>
          The servers follow the pictures in Meta’s public specification of Grand Teton, the server of this run. We
          measured sizes that the text does not give. The racks for storage, switches and ordinary servers only show a picture
          of their front.
        </li>
        <li>
          Meta changed the setup during the run. This page shows the published one for texts of 8,192 tokens on{' '}
          16,384 GPUs.
        </li>
        <li>The light shows who talks to whom. It is far slower than the real thing.</li>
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
