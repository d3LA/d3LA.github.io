// Pieces that the panels of the hall and of the data center share.
import { Text } from './Text'

type TabsProps<T extends string> = {
  label: string
  options: { id: T; name: string }[]
  value: T
  onChange: (id: T) => void
}

export function Tabs<T extends string>({ label, options, value, onChange }: TabsProps<T>) {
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

type PinListProps<A> = {
  labels: { text: string; action: A | null; isAlert?: boolean }[]
  dispatch: (action: A) => void
}

/** On a phone the drawing shows numbers, and this list says what they are. */
export function PinList<A>({ labels, dispatch }: PinListProps<A>) {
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

type DotsProps = { titles: string[]; step: number; onStep: (step: number) => void }

export function StepDots({ titles, step, onStep }: DotsProps) {
  return (
    <div className="dots" role="group" aria-label="Steps">
      {titles.map((title, i) => (
        <button
          key={title}
          type="button"
          className={i < step ? 'done' : undefined}
          aria-current={i === step ? 'step' : undefined}
          aria-label={`Step ${i + 1}: ${title}`}
          onClick={() => onStep(i)}
        />
      ))}
    </div>
  )
}
