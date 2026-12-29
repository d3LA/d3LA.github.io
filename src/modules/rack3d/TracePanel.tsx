import { EvidenceTag } from './Text'
import { TRAYS, laneChip, laneTray } from './layout'
import { GpuPicker, Stepper } from './Pickers'
import type { Action, State } from './state'

/** Chip a of all nine switch trays, then chip b. */
const LANES = [0, 1].flatMap((chip) => Array.from({ length: 9 }, (_, tray) => tray * 2 + chip))

type Props = { state: State; dispatch: (action: Action) => void }

export function TracePanel({ state, dispatch }: Props) {
  const { a, b, lane } = state
  return (
    <>
      <h2>Trace NVLink between two GPUs</h2>
      <p>
        Eighteen links leave each GPU, one to every switch chip. So there are 18 paths between any two
        GPUs, and each path crosses one switch chip. Select a GPU on the map or the model to move A,
        then B.
      </p>
      {(['a', 'b'] as const).map((end) => (
        <section key={end} aria-label={`GPU ${end.toUpperCase()}`}>
          <h3>GPU {end.toUpperCase()}</h3>
          <Stepper
            label="Compute tray"
            value={state[end].tray}
            max={TRAYS}
            onChange={(tray) => dispatch({ type: 'move end', end, to: { tray } })}
          />
          <GpuPicker
            value={state[end].gpu}
            onChange={(gpu) => dispatch({ type: 'move end', end, to: { gpu } })}
          />
        </section>
      ))}
      <h3>Switch chip on the bright path</h3>
      <div className="lanes">
        {LANES.map((other) => (
          <button
            key={other}
            type="button"
            aria-pressed={other === lane}
            aria-label={`Switch tray ${laneTray(other)}, chip ${laneChip(other) + 1}`}
            onClick={() => dispatch({ type: 'lane', lane: other })}
          >
            {laneTray(other)}
            {laneChip(other) ? 'b' : 'a'}
          </button>
        ))}
      </div>
      <p className="small">Each number is a switch tray. Its two chips are a and b.</p>
      <dl className="facts">
        <div>
          <dt>Path</dt>
          <dd>
            Tray {a.tray} GPU {a.gpu}, cartridge {a.gpu + 1}, switch tray {laneTray(lane)} chip{' '}
            {laneChip(lane) + 1}, cartridge {b.gpu + 1}, tray {b.tray} GPU {b.gpu}{' '}
            <EvidenceTag evidence="inferred" source="superPod" />
          </dd>
        </div>
        <div>
          <dt>One link</dt>
          <dd>
            100 GB/s, both directions added together{' '}
            <EvidenceTag evidence="documented" source="nvl72Blog" />
          </dd>
        </div>
        <div>
          <dt>All 18 links</dt>
          <dd>
            1.8 TB/s <EvidenceTag evidence="documented" source="nvl72Blog" />
          </dd>
        </div>
        <div>
          <dt>Cables</dt>
          <dd>
            72 pairs per GPU ÷ 18 links = 4 pairs per link{' '}
            <EvidenceTag evidence="calculated" source="semiAnalysis" />
          </dd>
        </div>
      </dl>
    </>
  )
}
