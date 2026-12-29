import { useEffect, useRef, useSyncExternalStore, type Ref } from 'react'

type Props = {
  step: number
  /** How many steps the journey has. */
  count: number
  title: string
  /** What the number on the drawing counts. */
  counts?: string
  isPlaying: boolean
  onStep: (step: number) => void
  onPlay: () => void
  /** The scene writes the number here while the light spreads. */
  counter: Ref<HTMLElement>
}

const calm = matchMedia('(prefers-reduced-motion: reduce)')
const watchCalm = (changed: () => void) => {
  calm.addEventListener('change', changed)
  return () => calm.removeEventListener('change', changed)
}

/** The title, the counter and the buttons on the drawing, so nobody has to scroll on a phone. */
export function Player({ step, count, title, counts, isPlaying, onStep, onPlay, counter }: Props) {
  const buttons = useRef<HTMLDivElement>(null)
  // On a phone the buttons can start below the edge of the screen.
  useEffect(() => {
    buttons.current?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' })
  }, [])
  const isLast = step === count - 1
  return (
    <>
      <div className="caption">
        <p>
          {step + 1}. {title}
        </p>
        {counts && (
          <p className="count" key={counts}>
            {counts}: <b ref={counter} />
          </p>
        )}
      </div>
      <div className="player" role="group" aria-label="Play the journey" ref={buttons}>
        <button
          type="button"
          className="rk-pill z"
          aria-label="Previous step"
          aria-disabled={step === 0}
          onClick={() => step > 0 && onStep(step - 1)}
        >
          <Icon path="M15 5 8 12l7 7" />
        </button>
        <button type="button" className="rk-pill play" onClick={onPlay}>
          <Icon path={isPlaying ? 'M8 5v14M16 5v14' : 'M8 5v14l11-7z'} isSolid={!isPlaying} />
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          className="rk-pill z"
          aria-label="Next step"
          aria-disabled={isLast}
          onClick={() => !isLast && onStep(step + 1)}
        >
          <Icon path="m9 5 7 7-7 7" />
        </button>
      </div>
    </>
  )
}

/** For devices that ask for less motion: the pictures change without a flight until the visitor wants it. */
export function MotionOffer({ onAccept }: { onAccept: () => void }) {
  const isCalm = useSyncExternalStore(watchCalm, () => calm.matches)
  if (!isCalm) return null
  return (
    <div className="motion">
      <p>Your device asks for less motion, so one picture fades into the next.</p>
      <button type="button" className="rk-pill" onClick={onAccept}>
        Show the camera flight
      </button>
    </div>
  )
}

function Icon({ path, isSolid = false }: { path: string; isSolid?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d={path}
        fill={isSolid ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
