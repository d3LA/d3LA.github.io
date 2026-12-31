import type { ReactNode } from 'react'
import type { useOneStep } from '../hooks/useOneStep'

type Props = {
  step: ReturnType<typeof useOneStep>
  disabled?: boolean
  children?: ReactNode
}

const TEXT = { done: 'Play', playing: 'Pause', paused: 'Continue' }

/** The Play button below a drawing, with a short note about what moves. */
export function PlayRow({ step, disabled, children = 'The dot shows the way, not the speed.' }: Props) {
  return (
    <div className="toolbar play-row">
      <button className="btn" type="button" onClick={step.toggle} disabled={disabled}>
        {TEXT[step.run]}
      </button>
      <span className="muted">{children}</span>
    </div>
  )
}
