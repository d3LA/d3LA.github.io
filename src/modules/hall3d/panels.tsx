import { Link } from 'react-router'
import { EvidenceTag, FactList, Text } from '../rack3d/Text'
import { SpeedLadder } from './SpeedLadder'
import { FAULTS, faultOf } from './faults'
import { JOURNEYS } from './journeys'
import { PLACES, type Machine } from './layout'
import type { Label } from './plan'
import { SOURCES } from './sources'
import type { Action, Journey, State, Utility } from './state'
import { UTILITIES } from './utilities'
import { VIEWS, machinePage } from './views'

type Props = { state: State; dispatch: (action: Action) => void }

export function ExplorePanel({ state, dispatch, labels, isNarrow }: Props & { labels: Label[]; isNarrow: boolean }) {
  const { machine, view } = state
  const { title, text, facts } = machine ? machinePage(machine) : VIEWS[view]
  return (
    <>
      <h2>{title}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      {machine ? (
        <MachineButtons machine={machine} dispatch={dispatch} />
      ) : (
        view === 'hall' && (
          <div className="rk-bar">
            <button type="button" className="rk-btn main" onClick={() => dispatch({ type: 'view', view: 'cold' })}>
              Walk into the hall
            </button>
            <button type="button" className="rk-btn" onClick={() => dispatch({ type: 'mode', mode: 'data' })}>
              Follow the data
            </button>
          </div>
        )
      )}
      <FactList facts={facts} />
      {isNarrow && labels.length > 3 && <PinList labels={labels} dispatch={dispatch} />}
    </>
  )
}

/** The next machine of the same kind, so nobody has to hit a small target. */
function MachineButtons({ machine: { kind, n }, dispatch }: { machine: Machine; dispatch: Props['dispatch'] }) {
  const count = kind === 'cdu' ? 9 : kind === 'fan' ? 6 : PLACES.filter((place) => place.kind === kind).length
  const go = (by: number) =>
    dispatch({ type: 'machine', machine: { kind, n: ((n - 1 + by + count) % count) + 1 } })
  return (
    <div className="rk-bar">
      {kind === 'gpu' && (
        <Link className="rk-btn main" to="/systems/gb200-nvl72">
          Open this rack
        </Link>
      )}
      <button type="button" className="rk-btn" onClick={() => go(-1)}>
        Previous
      </button>
      <button type="button" className="rk-btn" onClick={() => go(1)}>
        Next
      </button>
      <button type="button" className="rk-btn" onClick={() => dispatch({ type: 'view', view: 'hall' })}>
        Whole hall
      </button>
    </div>
  )
}

/** On a phone the drawing shows numbers, and this list says what they are. */
export function PinList({ labels, dispatch }: { labels: Label[]; dispatch: Props['dispatch'] }) {
  return (
    <>
      <h3>On the drawing</h3>
      <ul className="rk-list">
        {labels.map(({ text, action, isAlert }, i) => (
          <li key={`${i} ${text}`}>
            <button type="button" disabled={!action} onClick={() => action && dispatch(action)}>
              <span className="n">{isAlert ? '!' : i + 1}</span>
              <Text>{text}</Text>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function JourneyPanel({ state: { journey, step }, dispatch }: Props) {
  const { intro, steps } = JOURNEYS[journey]
  const { title, text, note, evidence, source, level, scene } = steps[step]
  const isLast = step === steps.length - 1
  const goTo = (next: number) => dispatch({ type: 'step', step: next })
  return (
    <>
      <Tabs
        label="Which data to follow"
        options={(Object.keys(JOURNEYS) as Journey[]).map((id) => ({ id, name: JOURNEYS[id].name }))}
        value={journey}
        onChange={(id) => dispatch({ type: 'journey', journey: id })}
      />
      <div className="dots" role="group" aria-label="Steps">
        {steps.map((other, i) => (
          <button
            key={other.title}
            type="button"
            className={i < step ? 'done' : undefined}
            aria-current={i === step ? 'step' : undefined}
            aria-label={`Step ${i + 1}: ${other.title}`}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
      {step === 0 && <p className="small">{intro}</p>}
      <h2>
        {step + 1}. {title}
      </h2>
      <p>
        <Text>{text}</Text>
      </p>
      <div className="note">
        <p>
          <Text>{note}</Text> <EvidenceTag evidence={evidence} source={source} />
        </p>
      </div>
      <div className="rk-bar">
        <button type="button" className="rk-btn" disabled={step === 0} onClick={() => goTo(step - 1)}>
          Back
        </button>
        <button type="button" className="rk-btn main" onClick={() => goTo(isLast ? 0 : step + 1)}>
          {isLast ? 'Start again' : 'Next'}
        </button>
        {(scene === 'nvlink' || scene === 'tray in') && (
          <Link className="rk-btn" to="/systems/gb200-nvl72">
            Open this rack
          </Link>
        )}
      </div>
      <SpeedLadder level={level} />
    </>
  )
}

export function RunPanel({ state: { utility, load }, dispatch }: Props) {
  const { title, text, path, now, note, evidence, source } = UTILITIES[utility]
  const hasLoad = utility !== 'network'
  return (
    <>
      <Tabs
        label="What to watch"
        options={(Object.keys(UTILITIES) as Utility[]).map((id) => ({ id, name: UTILITIES[id].name }))}
        value={utility}
        onChange={(id) => dispatch({ type: 'utility', utility: id })}
      />
      <h2>{title}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      {hasLoad ? (
        <label className="load">
          <span>
            How hard the hall works <output>{load}%</output>
          </span>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={load}
            onChange={(event) => dispatch({ type: 'load', load: Number(event.target.value) })}
          />
        </label>
      ) : (
        <h3>Four networks in one hall</h3>
      )}
      <FactList facts={now(load / 100)} />
      {hasLoad && (
        <p className="small after-facts">
          Worked out from the design load. All racks are set to the same level. A real hall changes all the time.
        </p>
      )}
      <h3>{utility === 'network' ? 'The management network' : 'On the way'}</h3>
      <FactList facts={path} />
      <div className="note after-facts">
        <strong>Worth knowing</strong>
        <p>
          <Text>{note}</Text> <EvidenceTag evidence={evidence} source={source} />
        </p>
      </div>
    </>
  )
}

export function FaultPanel({ state: { fault, target }, dispatch }: Props) {
  const { choice, report } = faultOf(fault)
  const { headline, summary, evidence, facts, note } = report(target)
  return (
    <>
      <h2>Break something</h2>
      <p>Choose what fails and see what keeps running. Red has failed and amber feels the effect.</p>
      {(['Cooling', 'Power', 'Network'] as const).map((group) => (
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
      <div className="note after-facts">
        <strong>Worth knowing</strong>
        <p>
          <Text>{note}</Text>
        </p>
      </div>
    </>
  )
}

type TabsProps<T extends string> = {
  label: string
  options: { id: T; name: string }[]
  value: T
  onChange: (id: T) => void
}

function Tabs<T extends string>({ label, options, value, onChange }: TabsProps<T>) {
  return (
    <div className="systems tabs" role="group" aria-label={label}>
      {options.map(({ id, name }) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {name}
        </button>
      ))}
    </div>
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
          The hall follows one public design by Schneider Electric for GB200 NVL72 racks. The networks follow
          NVIDIA’s public reference architecture. Both place 18 racks in a row in the same order.
        </li>
        <li>
          The documents give no row length, ceiling height or cable routes. Those are read from the drawings or
          chosen for this model.
        </li>
        <li>Row, rack, pod and rail numbers are this page’s own.</li>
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
