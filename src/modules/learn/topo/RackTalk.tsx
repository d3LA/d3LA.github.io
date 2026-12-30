import { useMemo, useState } from 'react'
import { FULL, HOLD, REST, SERVERS, SIMPLE, SIMPLE_CPU, transfersFor } from './rack'
import { RackDrawing } from './RackDrawing'
import type { Fault } from './traffic'
import { useDrawingClock } from './useDrawingClock'

const STORY: Record<Fault, { title: string; text: string; mark: string }> = {
  healthy: {
    title: '32 GPUs talk at once, and nobody needs the spine',
    text: 'Each GPU sends to the GPU with the same number in the next server. Server 4 sends to Server 1. Every transfer needs only its own leaf switch.',
    mark: '',
  },
  slow: {
    title: 'One slow link, and 32 GPUs wait',
    text: 'The PCIe link between NIC 3 and GPU 3 of Server 1 is slow. It takes part in 2 of the 32 transfers. One comes in from Server 4 and one goes out to Server 2. Both of those servers are healthy. Two other transfers on leaf switch 3 are on time, so the fault is on the side of Server 1.',
    mark: 'A box with a thin red frame is healthy, but one of its transfers is late.',
  },
  dead: {
    title: 'GPU 3 of Server 1 is lost, and the job stops',
    text: 'CPU 0 reaches GPU 3 only through NIC 3, so the server loses both. GPU 3 cannot send to Server 2, and the data from Server 4 cannot reach it. The other 30 transfers arrive, but the next step needs all 32. The job usually starts again without Server 1.',
    mark: 'A dashed red frame is a lost part. A box with a thin red frame is healthy, but one of its transfers never arrives.',
  },
  down: {
    title: 'NIC 2 of Server 1 now works for two GPUs',
    text: 'The job started again without the network link of NIC 3. To send, GPU 3 of Server 1 hands its data to GPU 2 over NVLink. To receive, it gets its data from NIC 2 through CPU 0 and NIC 3, because NIC 3 still passes PCIe data on. Server 2 and Server 4 still use their own NIC 3, so this data also has to change rails in the spine. GPU 2 and GPU 3 share NIC 2, and that makes 4 of the 32 transfers late.',
    mark: 'The dashed red line is the cable without a link. The thick red lines are the detour through the spine. A box with a thin red frame is healthy, but one of its transfers is late.',
  },
  cable: {
    title: 'Two swapped cables send 4 transfers through the spine',
    text: 'The other three servers are cabled correctly. Whoever talks to Server 1 on rail 2 or rail 3 still has to take the detour. How much time it costs depends on how busy the spine is.',
    mark: 'The thick red lines are the swapped cables and the detour. A box with a thin red frame is healthy, but one of its transfers is late.',
  },
}

/** Parts of one server. The rack has four of them. */
const PARTS: { name: string; server: number; unit?: string; drawn: boolean }[] = [
  { name: 'GPUs', server: 8, drawn: true },
  { name: 'NVSwitch chips', server: 4, drawn: true },
  { name: 'CPUs with 56 cores each', server: 2, drawn: true },
  { name: 'NICs for the GPUs, 400 Gb/s each', server: 8, drawn: true },
  { name: 'PCIe switches', server: 3, drawn: true },
  { name: 'NICs for storage and management, two ports each', server: 2, drawn: true },
  { name: 'Network card for management, 100 Gb/s', server: 1, drawn: false },
  { name: 'Memory of the CPUs', server: 2, unit: 'TB', drawn: false },
  { name: 'Flash drives for data', server: 8, drawn: true },
  { name: 'Boot drives', server: 2, drawn: false },
  { name: 'Power supplies', server: 6, drawn: false },
  { name: 'Power at most', server: 10.2, unit: 'kW', drawn: false },
]
const amount = (value: number, unit?: string) => `${Math.round(value * 10) / 10}${unit ? ` ${unit}` : ''}`

type PlayerProps = { fault: Fault; full: boolean; only: number | null; onFollow: (server: number | null) => void; title: string }

/** The drawing with its own clock, so that a new frame redraws nothing else. */
function RackPlayer({ fault, full, only, onFollow, title }: PlayerProps) {
  const [clock, setClock] = useState(0)
  const layout = full ? FULL : fault === 'down' ? SIMPLE_CPU : SIMPLE
  const transfers = useMemo(() => transfersFor(layout, fault), [layout, fault])
  const [lastTransfers, setLastTransfers] = useState(transfers)
  if (lastTransfers !== transfers) {
    setLastTransfers(transfers)
    setClock(0)
  }

  const lost = transfers.filter((transfer) => transfer.seconds === Infinity).length
  const end = Math.max(...transfers.map((transfer) => transfer.seconds).filter(Number.isFinite))
  const { watch, moving, still, play } = useDrawingClock((seconds) => setClock((old) => (old > HOLD + end + REST ? 0 : old + seconds)))
  // Without motion the step is shown at the moment when the late transfers are still on their way.
  const now = still ? layout.trip : clock - HOLD
  const followed = useMemo(() => transfers.filter((transfer) => only === null || transfer.from === only), [transfers, only])
  const arrived = transfers.filter((transfer) => now >= transfer.seconds).length
  const late = transfers.length - arrived
  const status =
    now <= 0
      ? lost
        ? 'GPU 3 of Server 1 is lost. The other 31 GPUs have data for the next server.'
        : 'Every GPU has data for the next server.'
      : late === 0
        ? 'All 32 have arrived. The next step can start.'
        : arrived === 0
          ? `${lost ? '31' : 'All 32'} transfers are on their way.`
          : late === lost
            ? `${arrived} have arrived. The other ${lost} never will, so the job stops.`
            : `${arrived} have arrived. All 32 GPUs wait for the last ${late}.`

  function nextMoment() {
    const next = [0.2, 0.5, 0.8].map((part) => part * layout.trip).concat(layout.trip, end).find((moment) => moment > now + 0.01)
    play(false)
    setClock(next === undefined ? 0 : HOLD + next)
  }

  return (
    <>
      <RackDrawing layout={layout} fault={fault} title={title} followed={followed} colorTheWay={only !== null} now={now} watch={watch} />
      <div className="preset-row" role="group" aria-label="Which transfers to follow">
        <button type="button" aria-pressed={only === null} className={only === null ? 'active' : undefined} onClick={() => onFollow(null)}>
          All
        </button>
        {SERVERS.map((server) => (
          <button key={server} type="button" aria-pressed={only === server} className={only === server ? 'active' : undefined} onClick={() => onFollow(server)}>
            <i className="rack-swatch" aria-hidden="true" style={{ background: `var(--sender-${server + 1})`, color: `var(--sender-ink-${server + 1})` }}>{server + 1}</i>
            Server {server + 1} to {((server + 1) % SERVERS.length) + 1}
          </button>
        ))}
      </div>
      <p className="traffic-now rack-now" aria-live={moving ? 'off' : 'polite'}><strong>{status}</strong></p>
      <div className="preset-row">
        <button type="button" aria-label={`${moving ? 'Pause' : 'Play'} the rack`} onClick={() => play(!moving)}>{moving ? 'Pause' : 'Play'}</button>
        <button type="button" onClick={nextMoment}>Next moment</button>
      </div>
    </>
  )
}

export function RackTalk({ fault, names, onPick }: { fault: Fault; names: Record<Fault, { button: string }>; onPick: (fault: Fault) => void }) {
  const [only, setOnly] = useState<number | null>(null)
  const [full, setFull] = useState(false)

  return (
    <article className="card traffic-block">
      <h3>Now the whole rack talks at once</h3>
      <p className="muted">
        So far, one GPU sent to one other server. That was only an example. In a real training job many
        servers talk to each other in the same moment. Here are four servers in one rack, 32 GPUs in
        total.
      </p>
      <p><strong>What is wrong with NIC 3 of Server 1?</strong></p>
      <div className="preset-row" role="group" aria-label="What is wrong with NIC 3 of Server 1">
        {(Object.keys(names) as Fault[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={fault === id}
            className={fault === id ? 'active' : undefined}
            onClick={() => onPick(id)}
          >
            {names[id].button}
          </button>
        ))}
      </div>
      <div className="viz-stage">
        <div className="traffic-map rack-map">
          <div className="preset-row" role="group" aria-label="How much to show">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={full === value}
                className={full === value ? 'active' : undefined}
                onClick={() => setFull(value)}
              >
                {value ? 'All parts' : 'Simple'}
              </button>
            ))}
          </div>
          <RackPlayer fault={fault} full={full} only={only} onFollow={setOnly} title={STORY[fault].title} />
          <ul className="traffic-key rack-key muted">
            <li>{full ? 'Each NIC connects straight to the GPU with the same number. This is one rail.' : 'Each small box is one GPU with its own NIC.'}</li>
            <li>The number and the color of a dot show which server sent it. A GPU takes that color when the data has arrived.</li>
            <li>{full ? 'Green is NVLink. It connects every GPU to all four NVSwitch chips.' : 'The green line in each server is NVLink with the NVSwitch chips.'}</li>
            {full ? <li>The dashed lines are the PCIe links of the CPUs. A CPU reaches a GPU only through the NIC of that GPU. {fault === 'down' ? 'Only the data that arrives for GPU 3 of Server 1 uses them.' : 'The data of this step does not use them.'}</li> : null}
            {full ? <li>A, B and C are PCIe switches. A and B each connect four data drives (D) and one network card for storage and management (S). C connects CPU 0 to the NVSwitch chips.</li> : null}
            {full && fault === 'slow' ? <li>The thick red line is the slow PCIe link.</li> : null}
            {!full && fault === 'slow' ? <li>The thick red frame is the GPU with the slow PCIe link.</li> : null}
            {full && fault === 'dead' ? <li>The red cross is the dead PCIe link.</li> : null}
            {full ? <li>The short line between CPU 0 and CPU 1 is the link between the two processors.</li> : null}
            {full && (fault === 'down' || fault === 'cable') ? <li>Spine switch 2 is an example. The data can take any of the four spine switches.</li> : null}
            {full && fault === 'down' ? <li>NVLink spreads the data over all four NVSwitch chips. We draw only one of them on the way.</li> : null}
            {fault === 'down' && !full ? <li>The dashed lines are the PCIe links of CPU 0 in Server 1. Data that arrives for GPU 3 goes through this CPU. The other CPUs are not drawn in this view.</li> : null}
            {fault === 'healthy' ? null : <li>A dot with a red ring around it {fault === 'dead' ? 'never arrives' : 'arrives late'}. {STORY[fault].mark}</li>}
          </ul>
        </div>
        <aside className="card">
          <h3>{STORY[fault].title}</h3>
          <p className="muted">{STORY[fault].text}</p>
          <p className="muted">
            A rack is still small. In NVIDIA&apos;s DGX H100 design, 32 servers share the same leaf switches. Larger
            clusters add more of these groups and connect them through the spine.
          </p>
          <p className="muted">
            <span className="evidence-label is-inferred">inferred</span> Which transfers are late or lost is our conclusion.
          </p>
        </aside>
      </div>
      {full ? (
        <div className="rack-parts">
          <h3>What is inside</h3>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Parts of one server and of the rack">
            <table>
              <thead>
                <tr>
                  <th>DGX H100</th>
                  <th>One server</th>
                  <th>This rack</th>
                </tr>
              </thead>
              <tbody>
                {PARTS.map((part) => (
                  <tr key={part.name}>
                    <td>
                      {part.name}
                      {part.drawn ? null : <span className="muted"> (not drawn)</span>}
                    </td>
                    <td className="mono">{amount(part.server, part.unit)}</td>
                    <td className="mono">{amount(part.server * SERVERS.length, part.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="traffic-commands">
            <li>
              One group has 8 leaf switches and 4 spine switches, with 256 cables between them. So each thin
              line from a leaf to a spine switch stands for 8 cables.
            </li>
            <li>A group is made for 32 servers. NVIDIA leaves one out to make room for the cables of the network manager.</li>
            <li>
              The wiring follows NVIDIA&apos;s drawing of the DGX H100. Servers from other makers can differ. The one that
              Meta describes has four large PCIe switches.
            </li>
          </ul>
          <p className="muted">
            <span className="evidence-label is-documented">documented</span> Parts and wiring of one server from the{' '}
            <a href="https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html">DGX H100 user guide</a>, switches and
            cables from <a href="https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/network-fabrics.html">DGX SuperPOD</a>, four
            PCIe switches from <a href="https://www.opencompute.org/documents/grand-teton-switch-tray-specification-v1-0-pdf/">Meta</a>. The rack column is four times one server.
          </p>
        </div>
      ) : null}
    </article>
  )
}
