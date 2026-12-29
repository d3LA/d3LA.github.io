import { Link } from 'react-router'
import type { ReactNode } from 'react'
import { Ladder } from '../rack3d/Ladder'
import { PinList, StepDots, Tabs } from '../rack3d/PanelParts'
import { EvidenceTag, FactList, Text } from '../rack3d/Text'
import { SwingChart } from './SwingChart'
import { FAULTS, faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { LADDERS, weatherScale } from './ladders'
import {
  BLOCKS_PER_HALL,
  HALLS,
  UNITS,
  UNITS_PER_BLOCK,
  hallOf,
  unitsOf,
  type Thing,
  type ThingKind,
} from './layout'
import { needsChillers } from './numbers'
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

/** How many there are of the places that come in numbers. */
const COUNTS: Partial<Record<ThingKind, number>> = {
  hall: HALLS,
  unit: UNITS,
  block: HALLS * BLOCKS_PER_HALL,
  core: 2,
  plant: 2,
  coolers: 2,
  basin: 2,
}
/** One step out: from a unit to its hall, from a hall to the building and then to the site. */
function around({ kind, n }: Thing): { thing: Thing; name: string } | null {
  switch (kind) {
    case 'site':
      return null
    case 'unit':
      return { thing: { kind: 'hall', n: hallOf(n) }, name: 'Whole hall' }
    case 'block':
      return { thing: { kind: 'hall', n: hallOf(n * UNITS_PER_BLOCK) }, name: 'Whole hall' }
    case 'hall':
    case 'spine':
    case 'core':
    case 'offices':
    case 'loading':
      return { thing: { kind: 'building', n: 1 }, name: 'Whole building' }
    default:
      return { thing: { kind: 'site', n: 1 }, name: 'Whole site' }
  }
}

/** Ways to go on from here, so nobody has to hit a small target. */
function PlaceButtons({ thing, dispatch }: { thing: Thing; dispatch: Props['dispatch'] }) {
  const { kind, n } = thing
  const count = COUNTS[kind]
  const out = around(thing)
  const show = (next: Thing) => dispatch({ type: 'thing', thing: next })
  const go = (by: number) => count && show({ kind, n: ((n - 1 + by + count) % count) + 1 })
  return (
    <div className="rk-bar">
      {kind === 'site' && (
        <>
          <button type="button" className="rk-btn main" onClick={() => dispatch({ type: 'mode', mode: 'follow' })}>
            Follow one training step
          </button>
          <button type="button" className="rk-btn" onClick={() => show({ kind: 'building', n: 1 })}>
            Look into the building
          </button>
        </>
      )}
      {kind === 'building' && (
        <button type="button" className="rk-btn main" onClick={() => show({ kind: 'hall', n: 4 })}>
          Go into hall 4
        </button>
      )}
      {kind === 'hall' && (
        <button type="button" className="rk-btn main" onClick={() => show({ kind: 'unit', n: unitsOf(n)[7] })}>
          Go to a unit
        </button>
      )}
      {kind === 'unit' && (
        <>
          <Link className="rk-btn main" to="/systems/gb200-nvl72">
            Open one rack
          </Link>
          <Link className="rk-btn" to="/systems/gb200-data-hall">
            See a smaller hall up close
          </Link>
        </>
      )}
      {count && (
        <>
          <button type="button" className="rk-btn" onClick={() => go(-1)}>
            Previous
          </button>
          <button type="button" className="rk-btn" onClick={() => go(1)}>
            Next
          </button>
        </>
      )}
      {out && (
        <button type="button" className="rk-btn" onClick={() => show(out.thing)}>
          {out.name}
        </button>
      )}
    </div>
  )
}

export function JourneyPanel({ state: { journey, step }, dispatch }: Props) {
  const { intro, steps, scale } = JOURNEYS[journey]
  const { title, text, note, evidence, source, rung, scene } = steps[step]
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
        {(scene === 'rack' || scene === 'reply') && (
          <Link className="rk-btn" to="/systems/gb200-nvl72">
            Open this rack
          </Link>
        )}
      </div>
      <Ladder scale={LADDERS[scale]} now={rung} />
    </>
  )
}

type NoteProps = {
  title?: string
  children: string
  evidence?: Parameters<typeof EvidenceTag>[0]['evidence']
  source?: Parameters<typeof EvidenceTag>[0]['source']
}
function Note({ title, children, evidence, source }: NoteProps) {
  return (
    <div className={title ? 'note after-facts' : 'note'}>
      {title && <strong>{title}</strong>}
      <p>
        <Text>{children}</Text> {evidence && <EvidenceTag evidence={evidence} source={source} />}
      </p>
    </div>
  )
}

export function RunPanel({ state, dispatch }: Props) {
  const { system, load, outdoor, hasBattery } = state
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
        <Slider
          name="How hard the GPUs work"
          value={load}
          unit="%"
          range={[10, 100, 5]}
          onChange={(value) => dispatch({ type: 'load', load: value })}
        />
      )}
      {system === 'cooling' && (
        <>
          <Slider
            name="Air outside"
            value={outdoor}
            unit=" °C"
            range={[-15, 48, 1]}
            onChange={(value) => dispatch({ type: 'outdoor', outdoor: value })}
          />
          <div className="big">{needsChillers(outdoor) ? 'The chillers help' : 'The chillers rest'}</div>
          <Ladder scale={weatherScale(outdoor)} now="coolant" />
        </>
      )}
      {system === 'swings' && (
        <>
          <div className="step" role="group" aria-label="Batteries in the yard">
            <span>Batteries in the yard</span>
            <div className="options">
              {[true, false].map((isOn) => (
                <button
                  key={String(isOn)}
                  type="button"
                  className="rk-pill"
                  aria-pressed={hasBattery === isOn}
                  onClick={() => dispatch({ type: 'battery', isOn })}
                >
                  {isOn ? 'On' : 'Off'}
                </button>
              ))}
            </div>
          </div>
          <SwingChart hasBattery={hasBattery} />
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

type SliderProps = {
  name: ReactNode
  value: number
  unit: string
  range: [min: number, max: number, step: number]
  onChange: (value: number) => void
}
function Slider({ name, value, unit, range: [min, max, step], onChange }: SliderProps) {
  return (
    <label className="load">
      <span>
        {name}{' '}
        <output>
          {value}
          {unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value}${unit}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

export function FaultPanel({ state: { fault, target }, dispatch }: Props) {
  const { choice, report } = faultOf(fault)
  const { headline, summary, evidence, facts, note } = report(target)
  return (
    <>
      <h2>Break something</h2>
      <p>Choose what fails and see what keeps running. Red has failed and amber feels the effect.</p>
      {(['Power', 'Cooling', 'Network'] as const).map((group) => (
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
        <div className="step" role="group" aria-label={choice.name}>
          <span>{choice.name}</span>
          <div className="options">
            {choice.options.map((option, i) => (
              <button
                key={option}
                type="button"
                className="rk-pill"
                aria-pressed={i === target}
                aria-label={`${choice.name} ${option}`}
                onClick={() => dispatch({ type: 'target', target: i })}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="big">
        <Text>{headline}</Text>
      </div>
      <p>
        <Text>{summary}</Text> <EvidenceTag evidence={evidence} />
      </p>
      <FactList facts={facts} />
      <Note title="Worth knowing" {...(fault === 'grid' && { evidence: 'documented', source: SOURCES.nerc })}>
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
          The site follows one public example by NVIDIA for 250 megawatts. It is a design and not a real address.
        </li>
        <li>
          The example gives counts, areas and a picture. It gives no plan with measurements. Positions are read from
          the picture and lengths are measured in this model.
        </li>
        <li>Hall, block and unit numbers are this page’s own.</li>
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
