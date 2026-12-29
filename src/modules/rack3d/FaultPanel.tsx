import { EvidenceTag, FactList, Text } from './Text'
import { SOURCES } from './facts'
import { FAULTS, faultReport, type FaultOptions, type Report } from './faults'
import { LAYOUTS, type System } from './layout'
import { Choice, GpuPicker, MachinePicker, Stepper } from './Pickers'
import { START, type Action, type State } from './state'

type Props = { state: State; dispatch: (action: Action) => void }

export function FaultPanel({ state, dispatch, report }: Props & { report: Report }) {
  return (
    <>
      <h2>Break a part</h2>
      <p>
        {state.system === 'nvl72'
          ? 'Choose what fails. Red GPUs are lost and amber GPUs run slower.'
          : 'Choose what fails. Red GPUs are lost. Amber GPUs still work, with less speed or with a warning.'}
      </p>
      <div className="faults" role="group" aria-label="What fails">
        {FAULTS[state.system].map(({ id, name }) => (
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
      <Comparison state={state} dispatch={dispatch} />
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

const SYSTEM_NAMES: Record<System, string> = { nvl72: 'one rack', catalina: 'two racks' }

/** The same fault in the other system. */
function Comparison({ state: { system, fault }, dispatch }: Props) {
  const other = system === 'nvl72' ? 'catalina' : 'nvl72'
  if (!FAULTS[other].some(({ id }) => id === fault)) {
    if (system === 'nvl72') return null
    return (
      <p className="small">
        One rack has no cables between racks, so this fault can’t happen in an NVL72.
      </p>
    )
  }
  const { headline } = faultReport(other, fault, START.target, START.options)
  return (
    <div className="compare">
      <p>
        The same fault with {SYSTEM_NAMES[other]}:{' '}
        <b>
          <Text>{headline}</Text>
        </b>
      </p>
      <button type="button" className="rk-btn" onClick={() => dispatch({ type: 'system', system: other })}>
        Compare with {SYSTEM_NAMES[other]}
      </button>
    </div>
  )
}

/** Which part breaks: a GPU, a tray, a cable, a cartridge or a shelf. */
function TargetPicker({ state: { system, fault, target }, dispatch }: Props) {
  const change = (next: Partial<typeof target>) => dispatch({ type: 'target', change: next })
  const layout = LAYOUTS[system]
  const trayPicker = (
    <MachinePicker
      layout={layout}
      kind="compute"
      label="Compute tray"
      value={target.tray}
      onChange={(tray) => change({ tray })}
    />
  )
  const switchPicker = (
    <MachinePicker
      layout={layout}
      kind="switch"
      label="Switch tray"
      value={target.switchTray}
      onChange={(switchTray) => change({ switchTray })}
    />
  )
  switch (fault) {
    case 'link':
    case 'gpu':
      return (
        <>
          {trayPicker}
          <GpuPicker layout={layout} value={target.gpu} onChange={(gpu) => change({ gpu })} />
        </>
      )
    case 'tray':
    case 'leak':
      return trayPicker
    case 'switch':
      return switchPicker
    case 'trunk':
    case 'miswire':
      return (
        <>
          {switchPicker}
          <Stepper label="Cage" value={target.cage} max={18} onChange={(cage) => change({ cage })} />
        </>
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
        <MachinePicker
          layout={layout}
          kind="shelf"
          label="Power shelf"
          value={target.shelf}
          onChange={(shelf) => change({ shelf })}
        />
      )
  }
}

const SOFTWARE: { value: FaultOptions['software']; text: string }[] = [
  { value: 'before 2.0', text: 'Before 2.0' },
  { value: '2.0', text: '2.0 or newer' },
]
const RESILIENCY: { value: FaultOptions['resiliency']; text: string }[] = [
  { value: 'adaptive', text: 'Adaptive' },
  { value: 'full', text: 'Full speed' },
  { value: 'user', text: 'Wait for me' },
]
const MISTAKES: { value: FaultOptions['mistake']; text: string }[] = [
  { value: 'tray', text: 'Wrong tray' },
  { value: 'half', text: 'Wrong half' },
]
const LEAKS: { value: FaultOptions['leak']; text: string }[] = [
  { value: 'plate', text: 'Cold plate' },
  { value: 'tray', text: 'Tray' },
  { value: 'rack', text: 'Rack' },
]

/** Choices that change how far a fault reaches. */
function Options({ state: { system, fault, options }, dispatch }: Props) {
  const change = (next: Partial<FaultOptions>) => dispatch({ type: 'options', change: next })
  if (system === 'catalina') {
    switch (fault) {
      case 'trunk':
        return (
          <>
            <Check checked={options.hasSpare} onChange={(hasSpare) => change({ hasSpare })}>
              A spare cable is free
            </Check>
            {!options.hasSpare && (
              <Choice
                label="Partition mode"
                options={RESILIENCY}
                value={options.resiliency}
                onChange={(resiliency) => change({ resiliency })}
              />
            )}
          </>
        )
      case 'miswire':
        return (
          <Choice
            label="Mistake"
            options={MISTAKES}
            value={options.mistake}
            onChange={(mistake) => change({ mistake })}
          />
        )
      case 'leak':
        return (
          <Choice
            label="Sensor"
            options={LEAKS}
            value={options.leak}
            onChange={(leak) => change({ leak })}
          />
        )
      default:
        return null
    }
  }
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
      <Choice
        label="Software"
        options={SOFTWARE}
        value={options.software}
        onChange={(software) => change({ software })}
      />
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
