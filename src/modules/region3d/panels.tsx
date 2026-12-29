import { Link } from 'react-router'
import { Ladder } from '../rack3d/Ladder'
import { Note, PinList, Slider, StepDots, Tabs } from '../rack3d/PanelParts'
import { EvidenceTag, FactList, Text } from '../rack3d/Text'
import { LoadBars, StepBars } from './charts'
import { FAULTS, GROUPS, faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { LADDERS } from './ladders'
import { CAMPUSES, CITIES, NORTH, type Thing, type ThingKind } from './layout'
import type { LinkSpeed, Method } from './numbers'
import { pageOf } from './places'
import type { Label } from './plan'
import { LONG_ROUTES } from './routes'
import { SOURCES } from './sources'
import type { Action, Journey, State, System } from './state'
import { LINKS, METHODS, SYSTEMS } from './systems'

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

const COUNTS: Partial<Record<ThingKind, number>> = { campus: CAMPUSES, route: LONG_ROUTES.length, entry: CITIES }

/** Ways to go on from here, so nobody has to hit a small target. */
function PlaceButtons({ thing: { kind, n }, dispatch }: { thing: Thing; dispatch: Props['dispatch'] }) {
  const count = COUNTS[kind]
  const show = (thing: Thing) => dispatch({ type: 'thing', thing })
  return (
    <div className="rk-bar">
      {kind === 'map' && (
        <>
          <button type="button" className="rk-btn main" onClick={() => dispatch({ type: 'mode', mode: 'follow' })}>
            Follow the training
          </button>
          <button type="button" className="rk-btn" onClick={() => show({ kind: 'campus', n: NORTH })}>
            Go to a campus
          </button>
        </>
      )}
      {kind === 'campus' && (
        <Link className="rk-btn main" to="/systems/ai-campus">
          Look inside a campus
        </Link>
      )}
      {count && (
        <button type="button" className="rk-btn" onClick={() => show({ kind, n: (n % count) + 1 })}>
          Next
        </button>
      )}
      {kind !== 'map' && (
        <button type="button" className="rk-btn" onClick={() => show({ kind: 'map', n: 1 })}>
          Whole map
        </button>
      )}
    </div>
  )
}

export function JourneyPanel({ state: { journey, step }, dispatch }: Props) {
  const { intro, steps } = JOURNEYS[journey]
  const { title, text, note, evidence, source, scale, rung, link } = steps[step]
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
  const { system, method, link, km, crowd } = state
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
      {system === 'sharing' && (
        <>
          <Choice
            name="How they share"
            options={(Object.keys(METHODS) as Method[]).map((value) => ({ value, text: METHODS[value] }))}
            value={method}
            onChange={(value) => dispatch({ type: 'method', method: value })}
          />
          <Choice
            name="The link between two sites"
            options={(['open', '30', '10'] satisfies LinkSpeed[]).map((value) => ({ value, text: LINKS[value] }))}
            value={link}
            onChange={(value) => dispatch({ type: 'link', link: value })}
          />
          <StepBars method={method} link={link} />
        </>
      )}
      {system === 'distance' && (
        <Slider
          name="Distance from Campus North"
          value={km}
          unit=" km"
          range={[100, 3000, 100]}
          onChange={(value) => dispatch({ type: 'km', km: value })}
        />
      )}
      {system === 'evening' && (
        <>
          <Slider
            name="Questions in the east"
            value={crowd}
            unit="%"
            range={[40, 220, 10]}
            onChange={(value) => dispatch({ type: 'crowd', crowd: value })}
          />
          <LoadBars crowd={crowd} />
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

export function FaultPanel({ state: { fault, target }, dispatch }: Props) {
  const { choice, report } = faultOf(fault)
  const { headline, summary, evidence, facts, note, noteEvidence, noteSource } = report(target)
  return (
    <>
      <h2>Break something</h2>
      <p>Choose what fails and see what keeps running. Red has failed and amber feels the effect.</p>
      {GROUPS.map((group) => (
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
          The country is invented and no place on it stands for a real one. Campuses, cities, huts and mountains are
          drawn much larger than they are. Distances between them are true to scale.
        </li>
        <li>The routes, the number of huts and the entry points are our choice. Lengths are measured in this model.</li>
        <li>
          Public tests of this kind of training are much smaller. Google’s test in four regions used a model with 12
          billion parameters, so a run on four campuses of this size is an example.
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
