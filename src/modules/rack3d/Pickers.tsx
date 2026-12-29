import { countOf, gpusPerTray, inOneRack, numberIn, rackAndNumber, type Layout, type SlotKind } from './layout'

type StepperProps = { label: string; value: number; max: number; onChange: (value: number) => void }

/** Previous and next buttons that go around at the ends. */
export function Stepper({ label, value, max, onChange }: StepperProps) {
  const name = label.toLowerCase()
  return (
    <div className="step">
      <span>{label}</span>
      <button
        type="button"
        className="rk-pill"
        aria-label={`Previous ${name}`}
        onClick={() => onChange(value > 1 ? value - 1 : max)}
      >
        −
      </button>
      <output>{value}</output>
      <button
        type="button"
        className="rk-pill"
        aria-label={`Next ${name}`}
        onClick={() => onChange(value < max ? value + 1 : 1)}
      >
        +
      </button>
    </div>
  )
}

type MachineProps = {
  layout: Layout
  kind: SlotKind
  label: string
  value: number
  onChange: (n: number) => void
}

/** Picks a tray or a shelf. With two racks, the rack comes first. */
export function MachinePicker({ layout, kind, label, value, onChange }: MachineProps) {
  if (layout.rackX.length === 1) {
    return <Stepper label={label} value={value} max={countOf(layout, kind)} onChange={onChange} />
  }
  const { rack, number } = rackAndNumber(layout, kind, value)
  return (
    <>
      <Choice
        label="Rack"
        options={layout.rackX.map((_, i) => ({ value: i + 1, text: String(i + 1) }))}
        value={rack}
        onChange={(next) => onChange(numberIn(layout, kind, next, number))}
      />
      <Stepper
        label={label}
        value={number}
        max={inOneRack(layout, kind)}
        onChange={(next) => onChange(numberIn(layout, kind, rack, next))}
      />
    </>
  )
}

type ChoiceProps<T> = {
  label: string
  options: { value: T; text: string }[]
  value: T
  onChange: (value: T) => void
}

/** A few buttons where one is on. */
export function Choice<T extends string | number>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div className="step" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="options">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="rk-pill"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  )
}

type GpuPickerProps = { layout: Layout; value: number; onChange: (gpu: number) => void }

export function GpuPicker({ layout, value, onChange }: GpuPickerProps) {
  const options = Array.from({ length: gpusPerTray(layout) }, (_, gpu) => ({ value: gpu, text: String(gpu) }))
  return <Choice label="GPU" options={options} value={value} onChange={onChange} />
}
