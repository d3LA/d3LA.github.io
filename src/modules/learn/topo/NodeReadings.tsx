import { useState } from 'react'
import { RAIL, RAIL_LINK } from '../../../data/faults'

type ReadingId = 'expected' | 'faulted'

const NIC_CASES = [
  {
    cause: 'The link runs slow',
    reads: 'Still PIX',
    check: 'PCIe link speed and width',
  },
  {
    cause: 'The link is dead',
    reads: 'No PIX NIC for GPU 3',
    check: 'Count the NICs, then compare lspci with a healthy copy',
  },
  {
    cause: 'The card is in the wrong slot',
    reads: RAIL_LINK,
    check: 'The slot against the slot map for that server',
  },
]

export function NodeReadings() {
  const [active, setActive] = useState<ReadingId>('expected')

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <p className="kicker">Module 01 worked scenario</p>
          <h2>Same compute node, two different {RAIL_LINK} readings</h2>
        </div>
      </div>
      <p className="muted">
        This server is wired like the drawing at the top of the page. An engineer runs nvidia-smi topo -m after
        multi-node NCCL bandwidth drops. Two entries both read {RAIL_LINK}. One is the normal path between devices on
        the same CPU. The other is a matched pair that should read PIX.
      </p>
      <div className="callout" style={{ marginTop: 14 }}>
        <button
          type="button"
          aria-pressed={active === 'expected'}
          className={`card gpu-card${active === 'expected' ? ' active' : ''}`}
          onClick={() => setActive('expected')}
        >
          <p className="module-tag">GPU 0 ↔ NIC 1 = NODE · EXPECTED</p>
          <h3>Two devices on the same CPU that are not a pair</h3>
          <p className="muted">
            GPU 0 and NIC 1 both sit on NUMA 0 (CPU Socket 0) behind different
            PCIe switches. NODE is the healthy reading for them.
          </p>
        </button>
        <button
          type="button"
          aria-pressed={active === 'faulted'}
          className={`card gpu-card rma${active === 'faulted' ? ' active' : ''}`}
          onClick={() => setActive('faulted')}
        >
          <p className="module-tag">GPU 3 ↔ NIC 3 = {RAIL_LINK} · FAULTED RAIL</p>
          <h3>Matched pair that should read PIX in this server</h3>
          <p className="muted">
            GPU 3 and NIC 3 should share one PCIe Gen5 switch. Here the card
            for NIC 3 was plugged into another slot on the same CPU.
          </p>
        </button>
      </div>
      <article className="card" style={{ marginTop: 12 }}>
        {active === 'expected' ? (
          <>
            <h3>Why GPU 0 ↔ NIC 1 = NODE is healthy</h3>
            <p>
              Traffic between them leaves one PCIe switch, goes through the
              host bridges of CPU 0 and enters another switch. Multi-node NCCL
              should still use the local PIX rail GPU 0 ↔ NIC 0 for GPUDirect
              RDMA.
            </p>
          </>
        ) : (
          <>
            <h3>Why GPU 3 ↔ NIC 3 = {RAIL_LINK} is a rail fault</h3>
            <p>
              GPUDirect RDMA from GPU 3 now takes the longer path through CPU 0
              to reach its own NIC. The pair cannot read SYS here, because both
              devices are still on CPU 0. {RAIL.expected.next_action}
            </p>
          </>
        )}
      </article>
      <article className="card" style={{ marginTop: 12 }}>
        <h3>A broken link does not change the label</h3>
        <p className="muted">
          The label describes which switches and CPUs sit between two devices.
          It does not measure how well the link works. The label changes when a
          card is moved to another slot. When a NIC disappears, the others can be
          renumbered, so look for the GPU with no PIX partner.
        </p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="What GPU 3 to NIC 3 reads for each cause">
          <table>
            <thead>
              <tr>
                <th>What happened to NIC 3</th>
                <th>What topo -m shows</th>
                <th>What to check</th>
              </tr>
            </thead>
            <tbody>
              {NIC_CASES.map((item) => (
                <tr key={item.cause}>
                  <td>{item.cause}</td>
                  <td className="mono">{item.reads}</td>
                  <td>{item.check}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          <span className="evidence-label is-inferred">inferred</span> Reasoned from the label
          definitions in{' '}
          <a href="https://github.com/NVIDIA/go-nvml/blob/main/gen/nvml/nvml.h">nvml.h</a>. These
          cases were not tested on a real compute node.
        </p>
      </article>
    </section>
  )
}
