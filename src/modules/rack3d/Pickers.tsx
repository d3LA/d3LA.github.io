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

export function GpuPicker({ value, onChange }: { value: number; onChange: (gpu: number) => void }) {
  return (
    <div className="step" role="group" aria-label="GPU">
      <span>GPU</span>
      {[0, 1, 2, 3].map((gpu) => (
        <button
          key={gpu}
          type="button"
          className="rk-pill"
          aria-pressed={gpu === value}
          onClick={() => onChange(gpu)}
        >
          {gpu}
        </button>
      ))}
    </div>
  )
}
