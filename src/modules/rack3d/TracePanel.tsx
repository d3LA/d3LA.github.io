import { EvidenceTag } from './Text'
import { LAYOUTS, isSameRack, laneChip, laneTray, rackAndNumber } from './layout'
import { GpuPicker, MachinePicker } from './Pickers'
import type { Action, State } from './state'

/** Chip a of all nine switch trays, then chip b. */
const LANES = [0, 1].flatMap((chip) => Array.from({ length: 9 }, (_, tray) => tray * 2 + chip))

type Props = { state: State; dispatch: (action: Action) => void }

export function TracePanel({ state, dispatch }: Props) {
  const { a, b, lane, system } = state
  const layout = LAYOUTS[system]
  const isPair = system === 'catalina'
  const crosses = !isSameRack(layout, a, b)
  return (
    <>
      <h2>Trace NVLink between two GPUs</h2>
      <p>
        {isPair
          ? 'Eighteen links leave each GPU, one to every switch chip in its rack. Inside a rack, a path crosses one switch chip. To the other rack it crosses two, with a cable in between.'
          : 'Eighteen links leave each GPU, one to every switch chip. So there are 18 paths between any two GPUs, and each path crosses one switch chip.'}{' '}
        Select a GPU on the map or the model to move A, then B.
      </p>
      {(['a', 'b'] as const).map((end) => (
        <section key={end} aria-label={`GPU ${end.toUpperCase()}`}>
          <h3>GPU {end.toUpperCase()}</h3>
          <MachinePicker
            layout={layout}
            kind="compute"
            label="Compute tray"
            value={state[end].tray}
            onChange={(tray) => dispatch({ type: 'move end', end, to: { tray } })}
          />
          <GpuPicker
            layout={layout}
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
            {isPair ? <PairPath state={state} /> : <OneRackPath state={state} />}{' '}
            <EvidenceTag evidence="inferred" source={isPair ? 'partitionGuide' : 'superPod'} />
          </dd>
        </div>
        {isPair && (
          <div>
            <dt>Switch chips</dt>
            <dd>
              {crosses ? '2, because A and B sit in different racks' : '1, because A and B share a rack'}{' '}
              <EvidenceTag evidence="documented" source="semiAnalysis" />
            </dd>
          </div>
        )}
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

function OneRackPath({ state: { a, b, lane } }: { state: State }) {
  return (
    <>
      Tray {a.tray} GPU {a.gpu}, cartridge {a.gpu + 1}, switch tray {laneTray(lane)} chip{' '}
      {laneChip(lane) + 1}, cartridge {b.gpu + 1}, tray {b.tray} GPU {b.gpu}
    </>
  )
}

function PairPath({ state: { system, a, b, lane } }: { state: State }) {
  const layout = LAYOUTS[system]
  const [from, to] = [a, b].map(({ tray }) => rackAndNumber(layout, 'compute', tray))
  const stop = `switch tray ${laneTray(lane)} chip ${laneChip(lane) + 1}`
  const half = laneChip(lane) ? 'cages 10 to 18' : 'cages 1 to 9'
  return (
    <>
      Rack {from.rack} tray {from.number} GPU {a.gpu}, {stop},{' '}
      {from.rack !== to.rack && `a cable in ${half}, ${stop} in rack ${to.rack}, `}
      {from.rack === to.rack ? 'tray' : 'then tray'} {to.number} GPU {b.gpu}
    </>
  )
}
