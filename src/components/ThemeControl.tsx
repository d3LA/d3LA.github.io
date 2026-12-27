import type { ThemePreference } from '../theme'

const OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

type Props = {
  value: ThemePreference
  onChange: (next: ThemePreference) => void
}

export function ThemeControl({ value, onChange }: Props) {
  return (
    <div className="theme-switch" role="group" aria-label="Color theme">
      {OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          className={value === option.id ? 'active' : undefined}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
