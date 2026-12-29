import { EvidenceTag, Text } from './Text'
import { STEPS } from './facts'
import type { Action } from './state'

const BREAKS = { tray: 'this tray', gpu: 'this GPU', link: 'this link', switch: 'this switch tray' }

export function TokenPanel({ step, dispatch }: { step: number; dispatch: (action: Action) => void }) {
  const { title, text, note, evidence, source, breaks } = STEPS[step]
  const isLast = step === STEPS.length - 1
  const goTo = (next: number) => dispatch({ type: 'step', step: next })
  return (
    <>
      <div className="dots" role="group" aria-label="Steps">
        {STEPS.map((other, i) => (
          <button
            key={other.title}
            type="button"
            className={i < step ? 'done' : undefined}
            aria-current={i === step ? 'step' : undefined}
            aria-label={`Step ${i + 1}: ${other.title}`}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
      <h2>
        {step + 1}. {title}
      </h2>
      <p>
        <Text>{text}</Text>
      </p>
      <div className="note">
        <p>
          <Text>{note}</Text> <EvidenceTag evidence={evidence} source={source} />
        </p>
      </div>
      <div className="rk-bar">
        <button type="button" className="rk-btn" disabled={step === 0} onClick={() => goTo(step - 1)}>
          Back
        </button>
        <button type="button" className="rk-btn main" onClick={() => goTo(isLast ? 0 : step + 1)}>
          {isLast ? 'Next token' : 'Next'}
        </button>
      </div>
      {breaks && (
        <>
          <p className="ask">What if this part fails?</p>
          <button type="button" className="rk-btn" onClick={() => dispatch({ type: 'break', fault: breaks })}>
            Break {BREAKS[breaks]}
          </button>
        </>
      )}
    </>
  )
}
