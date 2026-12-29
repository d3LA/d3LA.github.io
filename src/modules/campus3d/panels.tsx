import { Link } from 'react-router'
import { Ladder } from '../rack3d/Ladder'
import { Note, PinList, Slider, StepDots, Tabs } from '../rack3d/PanelParts'
import { EvidenceTag, FactList, Text } from '../rack3d/Text'
import { CampusSwing, SupplyBar } from './charts'
import { FAULTS, faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { LADDERS } from './ladders'
import { ALL_SITES, SITES, type Thing, type ThingKind } from './layout'
import { pageOf } from './places'
import type { Label } from './plan'
import { SOURCES } from './sources'
import type { Action, Journey, State, System } from './state'
import { SYSTEMS } from './systems'

type Props = { state: State; dispatch: (action: Action) => void }

export function ExplorePanel({ state, dispatch, labels, isNarrow }: Props & { labels: Label[]; isNarrow: boolean }) {
  const { title, text, facts } = pageOf(state.thing)
  return (
    <>
      <h2>{title}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      <PlaceButtons thing={state.thing} dispatch={dispatch} />
      <FactList facts={facts} />
      {isNarrow && labels.length > 1 && <PinList labels={labels} dispatch={dispatch} />}
    </>
  )
}

const COUNTS: Partial<Record<ThingKind, number>> = { site: SITES, hub: 2 }

/** Ways to go on from here, so nobody has to hit a small target. */
function PlaceButtons({ thing: { kind, n }, dispatch }: { thing: Thing; dispatch: Props['dispatch'] }) {
  const count = COUNTS[kind]
  const show = (thing: Thing) => dispatch({ type: 'thing', thing })
  return (
    <div className="rk-bar">
      {kind === 'campus' && (
        <>
          <button type="button" className="rk-btn main" onClick={() => dispatch({ type: 'mode', mode: 'follow' })}>
            Follow one training step
          </button>
          <button type="button" className="rk-btn" onClick={() => show({ kind: 'site', n: 4 })}>
            Go to a data center
          </button>
          <Link className="rk-btn" to="/systems/ai-regions">
            See the regions
          </Link>
        </>
      )}
      {kind === 'site' && (
        <Link className="rk-btn main" to="/systems/ai-data-center">
          Look inside a data center
        </Link>
      )}
      {count && (
        <button type="button" className="rk-btn" onClick={() => show({ kind, n: (n % count) + 1 })}>
          Next
        </button>
      )}
      {kind !== 'campus' && (
        <button type="button" className="rk-btn" onClick={() => show({ kind: 'campus', n: 1 })}>
          Whole campus
        </button>
      )}
    </div>
  )
}

export function JourneyPanel({ state: { journey, step }, dispatch }: Props) {
  const { intro, steps, scale } = JOURNEYS[journey]
  const { title, text, note, evidence, source, rung, link } = steps[step]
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
        {link && (
          <Link className="rk-btn" to={link.to}>
            {link.name}
          </Link>
        )}
      </div>
      <Ladder scale={LADDERS[scale]} now={rung} />
    </>
  )
}

type ChoiceProps<T> = { name: string; options: { value: T; text: string }[]; value: T; onChange: (value: T) => void }
function Choice<T extends string | number | boolean>({ name, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div className="step" role="group" aria-label={name}>
      <span>{name}</span>
      <div className="options">
        {options.map((option) => (
          <button
            key={option.text}
            type="button"
            className="rk-pill"
            aria-pressed={option.value === value}
            aria-label={`${name}: ${option.text}`}
            onClick={() => onChange(option.value)}
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  )
}

export function RunPanel({ state, dispatch }: Props) {
  const { system, load, hasGas, isStaggered, built } = state
  const { title, text, now, small, note, evidence, source } = SYSTEMS[system]
  return (
    <>
      <Tabs
        label="What to watch"
        options={(Object.keys(SYSTEMS) as System[]).map((id) => ({ id, name: SYSTEMS[id].name }))}
        value={system}
        onChange={(id) => dispatch({ type: 'system', system: id })}
      />
      <h2>{title}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      {system === 'power' && (
        <>
          <Slider
            name="Load of the campus"
            value={load}
            unit="%"
            range={[10, 100, 5]}
            onChange={(value) => dispatch({ type: 'load', load: value })}
          />
          <Choice
            name="Gas turbines"
            options={[{ value: true, text: 'On' }, { value: false, text: 'Off' }]}
            value={hasGas}
            onChange={(isOn) => dispatch({ type: 'gas', isOn })}
          />
          <SupplyBar load={load} hasGas={hasGas} />
        </>
      )}
      {system === 'swings' && (
        <>
          <Choice
            name="What the campus trains"
            options={[{ value: false, text: 'One job' }, { value: true, text: 'Four jobs' }]}
            value={isStaggered}
            onChange={(isOn) => dispatch({ type: 'stagger', isOn })}
          />
          <CampusSwing isStaggered={isStaggered} />
        </>
      )}
      {system === 'growth' && (
        <Choice
          name="Data centers ready"
          options={ALL_SITES.map((n) => ({ value: n, text: String(n) }))}
          value={built}
          onChange={(value) => dispatch({ type: 'built', built: value })}
        />
      )}
      <FactList facts={now(state)} />
      <p className="small after-facts">{small}</p>
      <Note title="Worth knowing" evidence={evidence} source={source}>
        {note}
      </Note>
    </>
  )
}

export function FaultPanel({ state: { fault, target }, dispatch }: Props) {
  const { choice, report } = faultOf(fault)
  const { headline, summary, evidence, facts, note, noteEvidence, noteSource } = report(target)
  return (
    <>
      <h2>Break something</h2>
      <p>Choose what fails and see what keeps running. Red has failed and amber feels the effect.</p>
      {(['Computers', 'Network', 'Power'] as const).map((group) => (
        <div key={group}>
          <h3 className="fault-group">{group}</h3>
          <div className="faults" role="group" aria-label={group}>
            {FAULTS.filter((other) => other.group === group).map(({ id, name }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === fault}
                onClick={() => dispatch({ type: 'fault', fault: id })}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      ))}
      {choice && (
        <Choice
          name={choice.name}
          options={choice.options.map((text, value) => ({ value, text }))}
          value={target}
          onChange={(value) => dispatch({ type: 'target', target: value })}
        />
      )}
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
          This campus is our own arrangement and not a real address. It joins four copies of NVIDIA’s public example
          for one data center the way Meta describes for its cluster in Ohio.
        </li>
        <li>The places of the buildings, lines and fibers are our choice. Lengths are measured in this model.</li>
        <li>
          Some numbers come from different campuses. They show the usual size of things and do not describe one site.
        </li>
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
