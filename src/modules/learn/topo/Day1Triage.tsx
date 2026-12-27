import { useState } from 'react'

type FaultId = 'gpu3' | 'gpu5'

export function Day1Triage() {
  const [active, setActive] = useState<FaultId>('gpu3')

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <p className="kicker">Day 1 callout</p>
          <h2>Same node, two different drains</h2>
        </div>
      </div>
      <p className="muted">
        Compact triage from the 8-GPU H100 lab: GPU 3 is a cooling clamp. GPU 5
        looks thermally healthy and still needs a drain and RMA.
      </p>
      <div className="callout" style={{ marginTop: 14 }}>
        <button
          type="button"
          className={`card gpu-card thermal${active === 'gpu3' ? ' active' : ''}`}
          onClick={() => setActive('gpu3')}
        >
          <p className="module-tag">GPU 3 · DRAIN_THERMAL</p>
          <h3>86 °C · 492 W thermal slowdown</h3>
          <p className="muted">
            SW and HW Thermal Slowdown Active. Power is well below the 700 W
            limit. Cooling check first: fans, intake, TIM / heatsink seating.
          </p>
        </button>
        <button
          type="button"
          className={`card gpu-card rma${active === 'gpu5' ? ' active' : ''}`}
          onClick={() => setActive('gpu5')}
        >
          <p className="module-tag">GPU 5 · DRAIN_RMA</p>
          <h3>61 °C · 658 W · remap failure</h3>
          <p className="muted">
            3 volatile / 12 aggregate uncorrectable ECC and Remapping Failure
            Occurred: Yes. Spare HBM rows are exhausted. Drain and RMA.
          </p>
        </button>
      </div>
      <article className="card" style={{ marginTop: 12 }}>
        {active === 'gpu3' ? (
          <>
            <h3>GPU 3 giveaway</h3>
            <p>
              Temperature is at the 85 °C slowdown line, clocks clamp, and power
              drops because the silicon is being protected from heat. Keep the
              node drained until airflow and seating check out. Thermal
              slowdown alone is not an automatic GPU RMA.
            </p>
          </>
        ) : (
          <>
            <h3>GPU 5 giveaway</h3>
            <p>
              61 °C and 658 W look like a healthy H100. The memory path is not
              trustworthy: volatile uncorrectable ECC means a live job already
              consumed bad HBM, aggregate 12 is a lifetime count, and remap
              failure means containment failed. Clear counters or “see if the
              next job survives” puts silent corruption back into training.
            </p>
          </>
        )}
      </article>
    </section>
  )
}
