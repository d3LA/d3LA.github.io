// Pieces that the panels of the hall, the data center and the campus share.
import type { ReactNode } from 'react'
import { EvidenceTag, Text } from './Text'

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

type NoteProps = {
  title?: string
  children: string
  evidence?: Parameters<typeof EvidenceTag>[0]['evidence']
  source?: Parameters<typeof EvidenceTag>[0]['source']
}
export function Note({ title, children, evidence, source }: NoteProps) {
  return (
    <div className={title ? 'note after-facts' : 'note'}>
      {title && <strong>{title}</strong>}
      <p>
        <Text>{children}</Text> {evidence && <EvidenceTag evidence={evidence} source={source} />}
      </p>
    </div>
  )
}

type SliderProps = {
  name: ReactNode
  value: number
  unit: string
  range: [min: number, max: number, step: number]
  onChange: (value: number) => void
}
export function Slider({ name, value, unit, range: [min, max, step], onChange }: SliderProps) {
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

type ChoiceProps<T> = { name: string; options: { value: T; text: string }[]; value: T; onChange: (value: T) => void }
/** A few options in a row, with one of them chosen. */
export function Choice<T extends string | number | boolean>({ name, options, value, onChange }: ChoiceProps<T>) {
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
