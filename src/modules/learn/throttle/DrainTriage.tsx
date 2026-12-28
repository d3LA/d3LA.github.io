import { useState } from 'react'

type FaultId = 'gpu7' | 'gpu5'

export function DrainTriage() {
  const [active, setActive] = useState<FaultId>('gpu7')

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <p className="kicker">Module 02 worked scenario</p>
          <h2>Same node, two different drains</h2>
        </div>
      </div>
      <p className="muted">
        An 8-GPU H100 node audit returned two drain candidates at the same time.
        GPU 7 and GPU 5 both failed the keep check. nvidia-smi telemetry splits
        the two GPUs into DRAIN_THERMAL and DRAIN_RMA.
      </p>
      <div className="callout" style={{ marginTop: 14 }}>
        <button
          type="button"
          className={`card gpu-card thermal${active === 'gpu7' ? ' active' : ''}`}
          onClick={() => setActive('gpu7')}
        >
          <p className="module-tag">GPU 7 · DRAIN_THERMAL</p>
          <h3>88 °C · 488 / 700 W · SW+HW thermal slowdown</h3>
          <p className="muted">
            FAN 6 stalled and starved the right-hand lane. GPU 7 hit the
            slowdown line while power fell well below 700 W. Keep the node
            drained for a fan module swap and thermal validation before
            considering an RMA.
          </p>
        </button>
        <button
          type="button"
          className={`card gpu-card rma${active === 'gpu5' ? ' active' : ''}`}
          onClick={() => setActive('gpu5')}
        >
          <p className="module-tag">GPU 5 · DRAIN_RMA</p>
          <h3>61 °C · 658 / 700 W · remap failure</h3>
          <p className="muted">
            3 volatile / 12 aggregate uncorrectable ECC errors and Remapping
            Failure Occurred: Yes. Thermals and power looked healthy, while HBM
            spare rows were already exhausted.
          </p>
        </button>
      </div>
      <article className="card" style={{ marginTop: 12 }}>
        {active === 'gpu7' ? (
          <>
            <h3>GPU 7 reasoning: DRAIN_THERMAL</h3>
            <ol className="list">
              <li>
                Read temperature first. 88 °C sits on the slowdown line, so the
                silicon is already protecting itself from heat.
              </li>
              <li>
                Compare power against the 700 W limit. 488 / 700 W means the GPU
                backed clocks and voltage down. A healthy H100 under load would
                sit much closer to 700 W.
              </li>
              <li>
                Confirm the throttle mask. SW and HW thermal slowdown active
                points to cooling or airflow on the tray. FAN 6 stall starves
                GPU 7 behind warm upstream GPU 3.
              </li>
              <li>
                Keep the drain as DRAIN_THERMAL. GPU 7 is a thermal throttle
                event. Swap the FAN 6 module and run thermal validation before
                anyone opens an RMA.
              </li>
            </ol>
          </>
        ) : (
          <>
            <h3>GPU 5 reasoning: DRAIN_RMA</h3>
            <ol className="list">
              <li>
                Temperature and power look healthy: 61 °C and 658 / 700 W. The
                drain reason sits in the HBM path.
              </li>
              <li>
                Read the ECC counters. 3 volatile uncorrectable errors mean a
                live job already consumed bad HBM. 12 aggregate is the lifetime
                count.
              </li>
              <li>
                Check row remapping. Remapping Failure Occurred: Yes means spare
                HBM rows are exhausted and containment failed.
              </li>
              <li>
                Drain as DRAIN_RMA. A row remapping failure requires a GPU
                replacement on both air-cooled and liquid-cooled floors.
              </li>
            </ol>
          </>
        )}
      </article>
    </section>
  )
}
