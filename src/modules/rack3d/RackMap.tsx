import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import {
  LAYOUTS,
  capital,
  gpuIndex,
  gpusPerTray,
  isSameRack,
  laneChip,
  nameOf,
  rackAndNumber,
  switchTrayFor,
  type Slot,
} from './layout'
import type { Plan } from './plan'
import type { Action, State } from './state'

const FIRST_FOCUS = 8

type Props = { state: State; plan: Plan; dispatch: (action: Action) => void }

/** Every machine from the front, as buttons. It works without the 3D model. */
export function RackMap({ state, plan, dispatch }: Props) {
  // Tab stops once at the map. The arrow keys move inside it.
  const [focused, setFocused] = useState(FIRST_FOCUS)
  const rows = useRef<HTMLDivElement>(null)
  const layout = LAYOUTS[state.system]
  const racks = layout.rackX.map((_, i) => i + 1)

  const onKeyDown = (event: KeyboardEvent) => {
    if (!rows.current) return
    const all = [...rows.current.querySelectorAll('button')]
    // A phone hides everything that isn't a compute or switch tray.
    const visible = all.filter((row) => row.offsetParent)
    // With two racks, left and right go to the same place in the other one.
    const across = racks.length > 1 ? visible.length / racks.length : 1
    const step = { ArrowDown: 1, ArrowRight: across, ArrowUp: -1, ArrowLeft: -across }[event.key]
    if (!step) return
    event.preventDefault()
    const at = visible.findIndex((row) => row === document.activeElement)
    const next = visible[at + step]
    if (!next) return
    setFocused(all.indexOf(next))
    next.focus()
  }

  const onClick = (event: MouseEvent, i: number) => {
    const cell = event.target instanceof HTMLElement ? event.target.dataset.cell : undefined
    setFocused(i)
    const { kind, n } = layout.slots[i]
    dispatch({ type: 'choose', kind, n, cell: cell ? Number(cell) : null })
  }

  const row = (slot: Slot, i: number) => {
    const { kind, n } = slot
    const count = kind === 'compute' ? gpusPerTray(layout) : kind === 'switch' ? 2 : 1
    const cells = Array.from({ length: count }, (_, cell) => cellState(state, plan, slot, cell))
    const said = cells.find((cell) => cell?.says)?.says
    const words = nameOf(layout, kind, n)
    const name = kind === 'switch' ? `NVLink ${words}` : capital(words)
    const { number } = rackAndNumber(layout, kind, n)
    return (
      <button
        key={`${kind} ${n}`}
        type="button"
        className={`row ${kind}`}
        tabIndex={i === focused ? 0 : -1}
        aria-current={isOpen(state, plan, slot)}
        aria-label={said ? `${name}, ${said}` : name}
        onClick={(event) => onClick(event, i)}
      >
        <b>{kind === 'compute' ? number : kind === 'switch' ? `S${number}` : ''}</b>
        <span className="g">
          {cells.map((cell, at) => (
            <i key={at} data-cell={at} className={cell?.look} />
          ))}
        </span>
      </button>
    )
  }

  return (
    <section className="map" aria-label="Rack map">
      <h2>Rack map</h2>
      <div className={racks.length > 1 ? 'racks pair' : 'racks'} ref={rows} onKeyDown={onKeyDown}>
        {racks.map((rack) => (
          <div key={rack} className="rows" role="group" aria-label={`Rack ${rack}`}>
            {layout.slots.map((slot, i) => slot.rack === rack && row(slot, i))}
          </div>
        ))}
      </div>
      <MapKey plan={plan} gpus={gpusPerTray(layout)} />
    </section>
  )
}

function isOpen(state: State, plan: Plan, { kind, n }: Slot) {
  if (kind === 'switch') return n === plan.openSwitchTray
  if (kind !== 'compute') return false
  const isSendingLinks = state.mode === 'token' && plan.view === 'xray'
  return n === plan.openTray || (isSendingLinks && n === state.tray)
}

type Cell = { look: 'lost' | 'slower' | 'bad' | 'cable' | 'end' | 'off'; says?: string }

/** How one GPU or chip looks on the map, and what a screen reader says about it. */
function cellState(state: State, plan: Plan, { kind, n }: Slot, cell: number): Cell | undefined {
  if (plan.report) {
    const { fault, target } = state
    const isFailed =
      (fault === 'switch' && kind === 'switch' && n === target.switchTray) ||
      (fault === 'shelf' && kind === 'shelf' && n === target.shelf)
    if (isFailed) return { look: 'bad', says: 'failed' }
    if (kind === 'switch' && plan.cableEnds.some((end) => end.switchTray === n && end.chip === cell)) {
      return { look: 'cable', says: 'one end of the cable' }
    }
    const layout = LAYOUTS[state.system]
    const health = kind === 'compute' ? plan.report.gpus[gpuIndex(layout, n, cell)] : 'working'
    if (health === 'working') return undefined
    return { look: health, says: health === 'slower' ? (plan.report.amber?.toLowerCase() ?? health) : health }
  }
  if (state.mode === 'trace') {
    if (kind === 'compute') {
      const end = (['a', 'b'] as const).find((key) => state[key].tray === n && state[key].gpu === cell)
      if (end) return { look: 'end', says: `GPU ${end.toUpperCase()}` }
    }
    const layout = LAYOUTS[state.system]
    const stops = isSameRack(layout, state.a, state.b) ? [state.a] : [state.a, state.b]
    const isOnPath =
      kind === 'switch' &&
      cell === laneChip(state.lane) &&
      stops.some(({ tray }) => switchTrayFor(layout, tray, state.lane) === n)
    return isOnPath ? { look: 'end' } : { look: 'off' }
  }
  return undefined
}

function MapKey({ plan: { report, cableEnds }, gpus }: { plan: Plan; gpus: number }) {
  if (report) {
    return (
      <div className="key">
        <span>
          <i className="key-gpu" />
          Working
        </span>
        {report.slower > 0 && (
          <span>
            <i className="key-slower" />
            {report.amber ?? 'Slower'}
          </span>
        )}
        <span>
          <i className="key-lost" />
          Lost or failed
        </span>
        {cableEnds.length > 0 && (
          <span>
            <i className="key-cable" />
            Cable end
          </span>
        )}
      </div>
    )
  }
  return (
    <div className="key">
      <span>
        <i className="key-gpu" />
        Compute tray, {gpus} GPUs
      </span>
      <span>
        <i className="key-switch" />
        Switch tray, 2 chips
      </span>
      <span className="wide-only">
        <i className="key-other" />
        Power, management
      </span>
    </div>
  )
}
