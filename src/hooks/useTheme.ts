import { useEffect, useState } from 'react'
import {
  applyTheme,
  persistThemePreference,
  readThemePreference,
  type ThemePreference,
} from '../theme'

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    typeof window === 'undefined' ? 'auto' : readThemePreference(),
  )

  useEffect(() => {
    applyTheme(preference)
    persistThemePreference(preference)

    if (preference !== 'auto') return

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      applyTheme('auto')
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [preference])

  function setPreference(next: ThemePreference) {
    setPreferenceState(next)
  }

  return { preference, setPreference }
}
