import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { SLOTS, gpuIndex, laneChip, laneTray, type Slot, type SlotKind } from './layout'
import type { Plan } from './plan'
import type { Action, State } from './state'

const NAMES: Record<SlotKind, string> = {
  compute: 'Compute tray',
  switch: 'NVLink switch tray',
  shelf: 'Power shelf',
  management: 'Management switch',
}
/** GPUs in a compute tray, chips in a switch tray and one block for the rest. */
const CELLS: Record<SlotKind, number> = { compute: 4, switch: 2, shelf: 1, management: 1 }
const FIRST_FOCUS = 8

type Props = { state: State; plan: Plan; dispatch: (action: Action) => void }

/** The whole rack from the front as 37 buttons. It works without the 3D model. */
export function RackMap({ state, plan, dispatch }: Props) {
  // Tab stops once at the map. The arrow keys move inside it.
  const [focused, setFocused] = useState(FIRST_FOCUS)
  const rows = useRef<HTMLDivElement>(null)

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step || !rows.current) return
    event.preventDefault()
    const all = [...rows.current.querySelectorAll('button')]
    // A phone hides the power shelves and management switches.
    const visible = all.filter((row) => row.offsetParent)
    const at = visible.findIndex((row) => row === document.activeElement)
    const next = visible[Math.min(visible.length - 1, Math.max(0, at + step))]
    setFocused(all.indexOf(next))
    next.focus()
  }

  const onClick = (event: MouseEvent, i: number) => {
    const cell = event.target instanceof HTMLElement ? event.target.dataset.cell : undefined
    setFocused(i)
    const { kind, n } = SLOTS[i]
    dispatch({ type: 'choose', kind, n, cell: cell ? Number(cell) : null })
  }

  return (
    <section className="map" aria-label="Rack map">
      <h2>Rack map</h2>
      <div className="rows" ref={rows} onKeyDown={onKeyDown}>
        {SLOTS.map((slot, i) => {
          const cells = Array.from({ length: CELLS[slot.kind] }, (_, cell) => cellState(state, plan, slot, cell))
          const said = cells.find((cell) => cell?.says)?.says
          const name = `${NAMES[slot.kind]} ${slot.n}`
          return (
            <button
              key={name}
              type="button"
              className={`row ${slot.kind}`}
              tabIndex={i === focused ? 0 : -1}
              aria-current={isOpen(state, plan, slot)}
              aria-label={said ? `${name}, ${said}` : name}
              onClick={(event) => onClick(event, i)}
            >
              <b>{slot.kind === 'compute' ? slot.n : slot.kind === 'switch' ? `S${slot.n}` : ''}</b>
              <span className="g">
                {cells.map((cell, n) => (
                  <i key={n} data-cell={n} className={cell?.look} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <MapKey plan={plan} />
    </section>
  )
}

function isOpen(state: State, plan: Plan, { kind, n }: Slot) {
  if (kind === 'switch') return n === plan.openSwitchTray
  if (kind !== 'compute') return false
  const isSendingLinks = state.mode === 'token' && plan.view === 'xray'
  return n === plan.openTray || (isSendingLinks && n === state.tray)
}

type Cell = { look: 'lost' | 'slower' | 'bad' | 'end' | 'off'; says?: string }

/** How one GPU or chip looks on the map, and what a screen reader says about it. */
function cellState(state: State, plan: Plan, { kind, n }: Slot, cell: number): Cell | undefined {
  if (plan.report) {
    const { fault, target } = state
    const isFailed =
      (fault === 'switch' && kind === 'switch' && n === target.switchTray) ||
      (fault === 'shelf' && kind === 'shelf' && n === target.shelf)
    if (isFailed) return { look: 'bad', says: 'failed' }
    const health = kind === 'compute' ? plan.report.gpus[gpuIndex(n, cell)] : 'working'
    return health === 'working' ? undefined : { look: health, says: health }
  }
  if (state.mode === 'trace') {
    if (kind === 'compute') {
      const end = (['a', 'b'] as const).find((key) => state[key].tray === n && state[key].gpu === cell)
      if (end) return { look: 'end', says: `GPU ${end.toUpperCase()}` }
    }
    const isOnPath = kind === 'switch' && n === laneTray(state.lane) && cell === laneChip(state.lane)
    return isOnPath ? { look: 'end' } : { look: 'off' }
  }
  return undefined
}

function MapKey({ plan: { report } }: { plan: Plan }) {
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
            Slower
          </span>
        )}
        <span>
          <i className="key-lost" />
          Lost or failed
        </span>
      </div>
    )
  }
  return (
    <div className="key">
      <span>
        <i className="key-gpu" />
        Compute tray, 4 GPUs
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
