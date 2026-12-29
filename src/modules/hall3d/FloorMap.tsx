import { useRef, type KeyboardEvent } from 'react'
import type { Tone } from '../rack3d/plan'
import { CDUS, FAN_WALLS, PLACES, ROWS, keyOf, machineName, type Machine } from './layout'
import type { HallPlan } from './plan'
import type { Action, State } from './state'

type Props = { state: State; plan: HallPlan; dispatch: (action: Action) => void }

const ROW_NUMBERS = Array.from({ length: ROWS }, (_, i) => i + 1)
const PODS = [1, 2, 3]
/** The racks of each row from the fan walls 1 to 3 toward the coolant units. */
const RACKS = ROW_NUMBERS.map((row) => PLACES.filter((place) => place.row === row).sort((a, b) => a.x - b.x))
const list = (kind: 'cdu' | 'fan', from: number, to: number): Machine[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ kind, n: from + i }))

/** The hall from above. A click on a machine takes the camera there. */
export function FloorMap({ state, plan, dispatch }: Props) {
  const map = useRef<HTMLDivElement>(null)
  const tones = new Map<string, Tone>()
  for (const { key, tone, amount } of plan.paint) if (amount >= 0.5) tones.set(key, tone)
  const chosen = state.machine && keyOf(state.machine)

  const cell = (machine: Machine) => {
    const key = keyOf(machine)
    const tone = tones.get(key)
    const isOff = !!plan.lit && !plan.lit.has(key) && !plan.lit.has(machine.kind) && !chosen
    const name = machineName(machine)
    const suffix = tone === 'broken' ? ', failed' : tone === 'slower' ? ', affected' : ''
    return (
      <button
        key={key}
        type="button"
        className={['cell', machine.kind, tone, isOff && 'off'].filter(Boolean).join(' ')}
        aria-label={name + suffix}
        aria-current={key === chosen ? 'true' : undefined}
        title={name}
        // One stop for the Tab key. The arrow keys move inside the map.
        tabIndex={key === (chosen ?? 'gpu 1') ? 0 : -1}
        onClick={() => dispatch({ type: 'machine', machine })}
      />
    )
  }

  return (
    <div className="map floor-map" ref={map} onKeyDown={(event) => moveFocus(event, map.current)}>
      <h2>Floor plan</h2>
      <div className="floor" role="group" aria-label="Machines in the hall">
        <div className="ends">{list('fan', 1, 3).map(cell)}</div>
        <div className="pods">
          {PODS.map((pod) => (
            <div className="pod" key={pod}>
              <div className="lane">{RACKS[pod * 2 - 2].map(cell)}</div>
              <div className="lane">{RACKS[pod * 2 - 1].map(cell)}</div>
            </div>
          ))}
        </div>
        <div className="ends">{list('fan', 4, FAN_WALLS).map(cell)}</div>
        <div className="ends units">{list('cdu', 1, CDUS).map(cell)}</div>
      </div>
      <Key hasFailure={tones.size > 0} />
    </div>
  )
}

function Key({ hasFailure }: { hasFailure: boolean }) {
  return (
    <div className="key">
      {hasFailure && (
        <>
          <span>
            <i className="key-lost" />
            Failed
          </span>
          <span>
            <i className="key-slower" />
            Affected
          </span>
        </>
      )}
      <span>
        <i className="key-gpu" />
        GPU rack
      </span>
      <span>
        <i className="key-switch" />
        Network, storage
      </span>
      <span>
        <i className="key-cooling" />
        Cooling
      </span>
    </div>
  )
}

const DIRECTIONS: Record<string, [x: number, y: number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

/** Moves to the nearest cell in the direction of the arrow. The map turns on a phone, so measure it. */
function moveFocus(event: KeyboardEvent, map: HTMLElement | null) {
  const direction = DIRECTIONS[event.key]
  const from = event.target as HTMLElement
  if (!direction || !map || !from.classList.contains('cell')) return
  event.preventDefault()
  const middle = (element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    return [left + width / 2, top + height / 2]
  }
  const [x, y] = middle(from)
  let best: HTMLElement | null = null
  let least = Infinity
  for (const cell of map.querySelectorAll<HTMLElement>('.cell')) {
    const [cx, cy] = middle(cell)
    const ahead = (cx - x) * direction[0] + (cy - y) * direction[1]
    const aside = Math.abs((cx - x) * direction[1]) + Math.abs((cy - y) * direction[0])
    const cost = ahead + aside * 3
    if (ahead > 2 && cost < least) {
      least = cost
      best = cell
    }
  }
  best?.focus()
}
