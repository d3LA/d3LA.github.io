import { FactList, Text } from './Text'
import { VIEW_TEXT, partText, titleOf } from './facts'
import { SWITCH_TRAYS, TRAYS } from './layout'
import type { Label } from './plan'
import { superchipOf, type Action, type State } from './state'
import { Stepper } from './Pickers'

type Props = { state: State; dispatch: (action: Action) => void; labels: Label[]; isNarrow: boolean }

export function ExplorePanel({ state, dispatch, labels, isNarrow }: Props) {
  const { view, tray, switchTray, part } = state
  const { text, facts } = VIEW_TEXT[view]
  return (
    <>
      <h2>{titleOf(state)}</h2>
      <p>
        <Text>{text}</Text>
      </p>
      {part && (
        <div className="note">
          <strong>{part.replace(/^(NVLink cable cartridge|NVLink connector) \d$|, card \d$/, '$1')}</strong>
          <p>
            <Text>{partText(part)}</Text>
          </p>
        </div>
      )}
      <div className="rk-bar">
        <NextViews state={state} dispatch={dispatch} />
      </div>
      {view === 'tray' && (
        <Stepper
          label="Compute tray"
          value={tray}
          max={TRAYS}
          onChange={(next) => dispatch({ type: 'change tray', tray: next })}
        />
      )}
      {view === 'switch' && (
        <Stepper
          label="Switch tray"
          value={switchTray}
          max={SWITCH_TRAYS}
          onChange={(next) => dispatch({ type: 'change switch tray', tray: next })}
        />
      )}
      <FactList facts={facts} />
      {isNarrow && labels.length > 3 && <PinList labels={labels} part={part} dispatch={dispatch} />}
    </>
  )
}

/** The buttons that lead one level deeper. */
function NextViews({ state, dispatch }: Pick<Props, 'state' | 'dispatch'>) {
  const { view, gpu, platesLifted } = state
  const button = (text: string, action: Action, isMain: boolean) => (
    <button
      key={text}
      type="button"
      className={isMain ? 'rk-btn main' : 'rk-btn'}
      onClick={() => dispatch(action)}
    >
      {text}
    </button>
  )
  const lift = platesLifted ? 'Put the cold plates back' : 'Lift the cold plates'
  switch (view) {
    case 'tray':
      return [
        button('See the superchip', { type: 'open superchip', chip: superchipOf(gpu) }, true),
        button(lift, { type: 'lift plates' }, false),
      ]
    case 'switch':
      return button(lift, { type: 'lift plates' }, true)
    case 'chip':
      return [0, 1]
        .map((i) => superchipOf(gpu) * 2 + i)
        .map((n, i) => button(`Go into GPU ${n}`, { type: 'open GPU', gpu: n }, i === 0))
    case 'package':
      return button('Break this GPU', { type: 'break', fault: 'gpu' }, true)
    default:
      return [
        button('Open a compute tray', { type: 'open tray', tray: state.tray }, true),
        button('Open a switch tray', { type: 'open switch tray', tray: state.switchTray }, false),
      ]
  }
}

type PinListProps = { labels: Label[]; part: string | null; dispatch: (action: Action) => void }

/** On a phone the drawing shows numbers, and this list says what they are. */
function PinList({ labels, part, dispatch }: PinListProps) {
  return (
    <>
      <h3>On the drawing</h3>
      <ul className="rk-list">
        {labels.map(({ text, action }, i) => (
          <li key={`${i} ${text}`}>
            <button
              type="button"
              disabled={!action}
              aria-pressed={action?.type === 'select part' && action.name === part}
              onClick={() => action && dispatch(action)}
            >
              <span className="n">{i + 1}</span>
              <Text>{text}</Text>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
