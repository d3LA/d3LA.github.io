import { useState } from 'react'
import { JobTimelines } from './JobTimelines'
import { RackTalk } from './RackTalk'
import { TrafficMap } from './TrafficMap'
import type { Fault } from './traffic'

type Reading = { button: string; title: string; text: string; label: string; width: string; leaf: string }

const FAULTS: Record<Fault, Reading> = {
  healthy: {
    button: 'Nothing, it is healthy',
    title: 'GPU 3 has its own way out',
    text: 'One GPU, one PCIe switch, one NIC and one leaf switch. This path is called a rail.',
    label: 'PIX',
    width: '16',
    leaf: 'Leaf 3',
  },
  slow: {
    button: 'Its PCIe link runs slow',
    title: 'The same label, but slow',
    text: 'The path is the same, so the label is the same. Only the link width shows the problem.',
    label: 'PIX',
    width: '8',
    leaf: 'Leaf 3',
  },
  dead: {
    button: 'Its PCIe link is dead',
    title: 'Nothing in the server can reach NIC 3',
    text: 'That link was its only connection to the server. GPU 3 can still use NIC 2, and there are two ways to get there.',
    label: 'No PIX NIC for GPU 3',
    width: 'Missing, or another NIC now has this name',
    leaf: 'Not confirmed',
  },
  cable: {
    button: 'Its cable is in the wrong port',
    title: 'Everything inside the server looks healthy',
    text: 'The cables of NIC 2 and NIC 3 are swapped. The job runs, but the data of GPU 3 has to change rails in the spine. You only see it when you check which leaf switch is at the other end.',
    label: 'PIX',
    width: '16',
    leaf: 'Leaf 2',
  },
}
const CHECKS: { name: keyof Pick<Reading, 'label' | 'width' | 'leaf'>; title: string; command: string; note?: string }[] = [
  { name: 'label', title: 'GPU 3 to NIC 3', command: 'nvidia-smi topo -m' },
  { name: 'width', title: 'PCIe link width', command: 'cat /sys/class/infiniband/mlx5_3/device/current_link_width' },
  { name: 'leaf', title: 'Other end of the cable', command: 'iblinkinfo', note: ' (InfiniBand)' },
]

export function TrafficPaths() {
  const [fault, setFault] = useState<Fault>('healthy')

  return (
    <section className="section traffic">
      <div className="section-head">
        <div>
          <p className="kicker">Module 01 · Follow the data</p>
          <h2>What happens when NIC 3 has a problem?</h2>
        </div>
      </div>
      <p className="muted">
        GPU 3 in Server 1 sends data to GPU 3 in Server 2 through its own network card, NIC 3. Pick a
        problem and see where the data goes, what the tools show and which jobs stop. A leaf switch is the first network
        switch after the server. Spine switches connect the leaf switches. Two servers are only an example. The last
        drawing shows four servers at once, and a real job can use many more.
      </p>
      <div className="preset-row" role="group" aria-label="What is wrong with NIC 3">
        {(Object.keys(FAULTS) as Fault[]).map((id) => (
          <button key={id} type="button" aria-pressed={fault === id} className={fault === id ? 'active' : undefined} onClick={() => setFault(id)}>
            {FAULTS[id].button}
          </button>
        ))}
      </div>

      <TrafficMap fault={fault} title={FAULTS[fault].title} text={FAULTS[fault].text} />

      <article className="card traffic-block">
        <h3>What the tools show</h3>
        <p className="muted">
          In topo -m, a slow link and a wrong cable look the same as a healthy NIC 3. A dead link takes
          the card out of the list. The other cards can then get new names, so mlx5_3 can be a healthy card.
          Count the NICs first. None of these three problems turns PIX into another label.
        </p>
        <div className="table-scroll traffic-table" tabIndex={0} role="region" aria-label="Readings for each problem">
          <table>
            <thead>
              <tr>
                <th>NIC 3</th>
                {CHECKS.map((check) => (
                  <th key={check.name}>{check.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(FAULTS) as Fault[]).map((id) => (
                <tr key={id} className={fault === id ? 'is-now' : undefined}>
                  <th scope="row">{FAULTS[id].button}</th>
                  {CHECKS.map((check) => (
                    <td key={check.name} data-label={check.title} className={`mono${FAULTS[id][check.name] === FAULTS.healthy[check.name] ? '' : ' is-odd'}`}>
                      {FAULTS[id][check.name]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="traffic-commands">
          {CHECKS.map((check) => (
            <li key={check.name}>
              {check.title}: <code>{check.command}</code>
              {check.note}
            </li>
          ))}
        </ul>
        <p className="muted">
          <span className="evidence-label is-inferred">inferred</span> We worked these readings out from
          how the tools work. We could not confirm what iblinkinfo shows when the PCIe link of a NIC is dead.
        </p>
      </article>

      <JobTimelines />
      <RackTalk fault={fault} names={FAULTS} onPick={setFault} />

      <article className="card traffic-block">
        <h3>How do we know?</h3>
        <ul className="traffic-proof">
          <li>
            <span className="evidence-label is-documented">documented</span> On its own rail, data is one
            hop away from the other servers of its group. Between rails it goes through the spine.{' '}
            <a href="https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/network-fabrics.html">DGX SuperPOD with H100</a>
          </li>
          <li>
            <span className="evidence-label is-documented">documented</span> A rack can hold one, two or four
            DGX H100 servers, and 32 of them form one group.{' '}
            <a href="https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/dgx-superpod-components.html">DGX SuperPOD components</a>
          </li>
          <li>
            <span className="evidence-label is-documented">documented</span> In a ring or a tree, NCCL tries to
            use the same NIC number on both servers, so the data stays on its rail. It can choose another NIC when
            that is faster.{' '}
            <a href="https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/env.html">NCCL settings</a>
          </li>
          <li>
            <span className="evidence-label is-documented">documented</span> Four NVSwitch chips connect the
            eight GPUs of the server.{' '}
            <a href="https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html">DGX H100 user guide</a>
          </li>
          <li>
            <span className="evidence-label is-documented">documented</span> A cable in the wrong port is a
            known mistake. NVIDIA has a tool that looks for it.{' '}
            <a href="https://networking-docs.nvidia.com/cablevalidationtool/140/introduction">Cable Validation Tool</a>
          </li>
          <li>
            <span className="evidence-label is-documented">documented</span> By default, NCCL retries an InfiniBand
            transfer for about 30 seconds. It can also send data through the NIC of another GPU, over NVLink.{' '}
            <a href="https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/env.html">NCCL settings</a>
          </li>
          <li>
            <span className="evidence-label is-documented">documented</span> When one GPU sends directly to
            another, the receiving GPU uses its own NIC. Arriving data cannot take the way over NVLink yet.{' '}
            <a href="https://github.com/NVIDIA/nccl/blob/master/src/transport/net.cc">NCCL source code</a>
          </li>
          <li>
            <span className="evidence-label is-inferred">inferred</span> The readings for a slow, a dead and a
            swapped link, that a dead PCIe link leads to the same 30 seconds, what each job does then and which
            transfers in the rack are late. Nothing here was tested on a real server.
          </li>
          <li>
            <span className="evidence-label is-inferred">inferred</span> The drawing is simplified. It leaves
            out CPU 1 with GPU 4 to GPU 7, which are on the same NVSwitch chips, and it draws the four chips
            as one bar. Speeds are not to scale. Server 2 stands for any
            server on the same leaf switches. Real servers can share one PCIe switch between several GPUs and NICs.
            Which GPU takes over for GPU 3 is an example. The order in the rack, from each server to the next one, is an example too.
          </li>
        </ul>
      </article>
    </section>
  )
}
