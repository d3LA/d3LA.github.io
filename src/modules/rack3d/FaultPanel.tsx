import { EvidenceTag, FactList, Text } from './Text'
import { SOURCES } from './facts'
import { FAULTS, type Report } from './faults'
import { SWITCH_TRAYS, TRAYS } from './layout'
import { GpuPicker, Stepper } from './Pickers'
import type { Action, State } from './state'

type Props = { state: State; dispatch: (action: Action) => void }

export function FaultPanel({ state, dispatch, report }: Props & { report: Report }) {
  return (
    <>
      <h2>Break a part</h2>
      <p>Choose what fails. Red GPUs are lost and amber GPUs run slower.</p>
      <div className="faults" role="group" aria-label="What fails">
        {FAULTS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === state.fault}
            onClick={() => dispatch({ type: 'fault', fault: id })}
          >
            {name}
          </button>
        ))}
      </div>
      <TargetPicker state={state} dispatch={dispatch} />
      <Options state={state} dispatch={dispatch} />
      <div className={report.lost ? 'big lost' : report.slower ? 'big slower' : 'big'}>
        <Text>{report.headline}</Text>
      </div>
      <p>
        <Text>{report.summary}</Text>{' '}
        <EvidenceTag evidence={report.evidence} source={report.sources[0]} />
      </p>
      <h3>From silicon to tokens</h3>
      <FactList facts={report.rows} />
      {report.note && (
        <div className="note after-facts">
          <strong>Worth knowing</strong>
          <p>
            <Text>{report.note}</Text>
          </p>
        </div>
      )}
      <p className="small after-facts">
        Read:{' '}
        {report.sources.map((id, i) => (
          <span key={id}>
            {i > 0 && ', '}
            <a href={SOURCES[id].url} target="_blank" rel="noopener">
              {SOURCES[id].title}
            </a>
          </span>
        ))}
      </p>
    </>
  )
}

/** Which part breaks: a GPU, a tray, a cartridge or a shelf. */
function TargetPicker({ state: { fault, target }, dispatch }: Props) {
  const change = (next: Partial<typeof target>) => dispatch({ type: 'target', change: next })
  const trayStepper = (
    <Stepper label="Compute tray" value={target.tray} max={TRAYS} onChange={(tray) => change({ tray })} />
  )
  switch (fault) {
    case 'link':
    case 'gpu':
      return (
        <>
          {trayStepper}
          <GpuPicker value={target.gpu} onChange={(gpu) => change({ gpu })} />
        </>
      )
    case 'tray':
    case 'leak':
      return trayStepper
    case 'switch':
      return (
        <Stepper
          label="Switch tray"
          value={target.switchTray}
          max={SWITCH_TRAYS}
          onChange={(switchTray) => change({ switchTray })}
        />
      )
    case 'cartridge':
      return (
        <Stepper
          label="Cartridge"
          value={target.cartridge}
          max={4}
          onChange={(cartridge) => change({ cartridge })}
        />
      )
    case 'shelf':
      return (
        <Stepper label="Power shelf" value={target.shelf} max={8} onChange={(shelf) => change({ shelf })} />
      )
  }
}

/** Choices that change how far a fault reaches. */
function Options({ state: { fault, options }, dispatch }: Props) {
  const change = (next: Partial<typeof options>) => dispatch({ type: 'options', change: next })
  if (fault === 'leak') {
    return (
      <Check checked={options.isolateRack} onChange={(isolateRack) => change({ isolateRack })}>
        The leak response shuts off the whole rack
      </Check>
    )
  }
  if (fault !== 'switch') return null
  return (
    <>
      <div className="step" role="group" aria-label="Software">
        <span>Software</span>
        <button
          type="button"
          className="rk-pill"
          aria-pressed={options.software === 'before 2.0'}
          onClick={() => change({ software: 'before 2.0' })}
        >
          Before 2.0
        </button>
        <button
          type="button"
          className="rk-pill"
          aria-pressed={options.software === '2.0'}
          onClick={() => change({ software: '2.0' })}
        >
          2.0 or newer
        </button>
      </div>
      {options.software === '2.0' && (
        <Check
          checked={options.primaryController}
          onChange={(primaryController) => change({ primaryController })}
        >
          This tray runs the primary NMX Controller
        </Check>
      )}
    </>
  )
}

type CheckProps = { checked: boolean; onChange: (checked: boolean) => void; children: string }

function Check({ checked, onChange, children }: CheckProps) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {children}
    </label>
  )
}
