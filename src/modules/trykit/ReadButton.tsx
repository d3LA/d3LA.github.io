import type { KitReader } from './useKitReader'

type Props = { reader: KitReader; disabled: boolean; done: boolean; onRead: () => void; onShow: () => void }

/** The button that sends a log to the kit, with the state of the download next to it. */
export function ReadButton({ reader, disabled, done, onRead, onShow }: Props) {
  const { phase, percent, busy } = reader
  return (
    <div className="toolbar ff-read">
      <button type="button" className="btn primary needs-kit" disabled={busy || disabled} onClick={onRead}>
        Read this log
      </button>
      {phase === 'loading' ? (
        <label className="ff-progress">
          {percent < 99 ? `Loading the kit, ${percent}%` : 'Starting the kit'}
          <progress max={100} value={percent} />
        </label>
      ) : phase === 'reading' ? (
        <span className="muted">Reading the log</span>
      ) : phase === 'failed' ? (
        <span role="alert">The kit did not load. Check your connection and press again.</span>
      ) : done ? (
        <button type="button" className="btn" onClick={onShow}>
          See it on the drawing
        </button>
      ) : (
        <span className="muted">The first time, your browser downloads about 6 MB.</span>
      )}
    </div>
  )
}
