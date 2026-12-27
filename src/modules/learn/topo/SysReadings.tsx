import { useState } from 'react'

type ReadingId = 'expected' | 'faulted'

export function SysReadings() {
  const [active, setActive] = useState<ReadingId>('expected')

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <p className="kicker">Module 01 worked scenario</p>
          <h2>Same node, two different SYS readings</h2>
        </div>
      </div>
      <p className="muted">
        An engineer runs nvidia-smi topo -m on an 8-GPU H100/H200 host after
        multi-node NCCL bandwidth drops and sees SYS in two entries. One SYS
        cell is expected cross-socket traffic. The other is a faulted primary
        rail.
      </p>
      <div className="callout" style={{ marginTop: 14 }}>
        <button
          type="button"
          className={`card gpu-card${active === 'expected' ? ' active' : ''}`}
          onClick={() => setActive('expected')}
        >
          <p className="module-tag">GPU 0 ↔ NIC 4 = SYS · EXPECTED</p>
          <h3>Cross-socket pair on NUMA 0 and NUMA 1</h3>
          <p className="muted">
            GPU 0 sits on NUMA 0 (CPU Socket 0) and NIC 4 sits on NUMA 1 (CPU
            Socket 1). Cross-socket traffic naturally traverses UPI/xGMI, so SYS
            on a non-matching pair is healthy.
          </p>
        </button>
        <button
          type="button"
          className={`card gpu-card rma${active === 'faulted' ? ' active' : ''}`}
          onClick={() => setActive('faulted')}
        >
          <p className="module-tag">GPU 3 ↔ NIC 3 = SYS · FAULTED RAIL</p>
          <h3>Matched primary pair that must read PIX</h3>
          <p className="muted">
            GPU 3 and NIC 3 are a matched primary pair on NUMA 0 that must read
            PIX (shared PCIe Gen5 switch). Reading SYS means GPUDirect RDMA is
            detouring through the CPU and UPI. Check riser/slot seating, PCIe
            switch health, BIOS ACS settings or cable seating before touching
            NCCL config.
          </p>
        </button>
      </div>
      <article className="card" style={{ marginTop: 12 }}>
        {active === 'expected' ? (
          <>
            <h3>Why GPU 0 ↔ NIC 4 = SYS is healthy</h3>
            <p>
              GPU 0 and NIC 4 sit on opposite CPU sockets. Packets have to leave
              NUMA 0, cross UPI/xGMI and enter NUMA 1. nvidia-smi labels that
              hop SYS. Multi-node NCCL should still use the local PIX rail GPU 0
              ↔ NIC 0 for GPUDirect RDMA.
            </p>
          </>
        ) : (
          <>
            <h3>Why GPU 3 ↔ NIC 3 = SYS is a rail fault</h3>
            <p>
              GPU 3 and NIC 3 share a PCIe Gen5 switch on NUMA 0, so the healthy
              cell is PIX. SYS on that primary pair means GPUDirect RDMA left
              the local switch and hairpinned through the CPU. Treat it as a
              physical or firmware topology fault and keep the matrix with the
              ticket.
            </p>
          </>
        )}
      </article>
    </section>
  )
}
