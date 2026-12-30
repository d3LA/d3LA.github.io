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
    text: 'NIC 3 of Server 1 takes part in 2 of the 32 transfers. One comes in from Server 4 and one goes out to Server 2. Both of those servers are healthy. Both late transfers use leaf switch 3 and NIC 3 of Server 1 with its cable. Two other transfers on that leaf switch are on time, so the fault is on the side of Server 1.',
    mark: 'The thick red frame is the NIC with the fault. A box with a thin red frame is healthy, but one of its transfers is late.',
  },
  dead: {
    title: 'NIC 2 of Server 1 now works for two GPUs',
    text: 'The job started again without NIC 3. To send, GPU 3 of Server 1 hands its data to GPU 2 over NVLink. To receive, it gets its data from NIC 2 through CPU 0. Server 2 and Server 4 still use their own NIC 3, so this data also has to change rails in the spine. GPU 2 and GPU 3 share NIC 2, and that makes 4 of the 32 transfers late.',
    mark: 'The dashed red frame is the NIC with the fault. The thick red lines are the detour through the spine. A box with a thin red frame is healthy, but one of its transfers is late.',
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
  { name: 'NICs for storage and management, two ports each', server: 2, drawn: false },
  { name: 'Memory of the CPUs', server: 2, unit: 'TB', drawn: false },
  { name: 'Flash drives for data', server: 8, drawn: false },
  { name: 'Boot drives', server: 2, drawn: false },
  { name: 'Power supplies', server: 6, drawn: false },
  { name: 'Power at most', server: 10.2, unit: 'kW', drawn: false },
]
const amount = (value: number, unit?: string) => `${Math.round(value * 10) / 10}${unit ? ` ${unit}` : ''}`

type PlayerProps = { fault: Fault; full: boolean; only: number | null; onFollow: (server: number | null) => void; title: string }

/** The drawing with its own clock, so that a new frame redraws nothing else. */
function RackPlayer({ fault, full, only, onFollow, title }: PlayerProps) {
  const [clock, setClock] = useState(0)
  const layout = full ? FULL : fault === 'dead' ? SIMPLE_CPU : SIMPLE
  const transfers = useMemo(() => transfersFor(layout, fault), [layout, fault])
  const [lastTransfers, setLastTransfers] = useState(transfers)
  if (lastTransfers !== transfers) {
    setLastTransfers(transfers)
    setClock(0)
  }

  const end = Math.max(...transfers.map((transfer) => transfer.seconds))
  const { watch, moving, still, play } = useDrawingClock((seconds) => setClock((old) => (old > HOLD + end + REST ? 0 : old + seconds)))
  // Without motion the step is shown at the moment when the late transfers are still on their way.
  const now = still ? layout.trip : clock - HOLD
  const followed = useMemo(() => transfers.filter((transfer) => only === null || transfer.from === only), [transfers, only])
  const arrived = transfers.filter((transfer) => now >= transfer.seconds).length
  const late = transfers.length - arrived
  const status =
    now <= 0
      ? 'Every GPU has data for the next server.'
      : late === 0
        ? 'All 32 have arrived. The next step can start.'
        : arrived === 0
          ? 'All 32 transfers are on their way.'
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
            <li>{full ? 'NIC, PCIe switch and GPU with the same number belong together. This is one rail.' : 'Each small box is one GPU with its own NIC.'}</li>
            <li>The number and the color of a dot show which server sent it. A GPU takes that color when the data has arrived.</li>
            <li>{full ? 'Green is NVLink. It connects every GPU to all four NVSwitch chips.' : 'The green line in each server is NVLink with the NVSwitch chips.'}</li>
            {full ? <li>The dashed lines are the PCIe links to the CPUs. {fault === 'dead' ? 'Only the data that arrives for GPU 3 of Server 1 uses them.' : 'The data of this step does not use them.'}</li> : null}
            {full ? <li>The short line between CPU 1 and CPU 0 is the link between the two processors.</li> : null}
            {full && (fault === 'dead' || fault === 'cable') ? <li>Spine switch 2 is an example. The data can take any of the four spine switches.</li> : null}
            {full && fault === 'dead' ? <li>NVLink spreads the data over all four NVSwitch chips. We draw only one of them on the way.</li> : null}
            {fault === 'dead' && !full ? <li>The dashed lines are the PCIe links of CPU 0 in Server 1. Data that arrives for GPU 3 goes through this CPU. The other CPUs are not drawn in this view.</li> : null}
            {fault === 'healthy' ? null : <li>A dot with a red ring around it arrives late. {STORY[fault].mark}</li>}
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
            <span className="evidence-label is-inferred">inferred</span> Which transfers are late is our conclusion.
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
              We draw one PCIe switch for each GPU and NIC. Real servers differ.
              The one that Meta describes has four larger PCIe switches.
            </li>
          </ul>
          <p className="muted">
            <span className="evidence-label is-documented">documented</span> Parts of one server from the{' '}
            <a href="https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html">DGX H100 user guide</a>, switches and
            cables from <a href="https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/network-fabrics.html">DGX SuperPOD</a>, four
            PCIe switches from <a href="https://www.opencompute.org/documents/grand-teton-switch-tray-specification-v1-0-pdf/">Meta</a>. The rack column is four times one server.
          </p>
        </div>
      ) : null}
    </article>
  )
}
