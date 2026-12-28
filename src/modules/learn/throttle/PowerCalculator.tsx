import { useMemo, useState } from 'react'
import { FACTS, FULL_CLOCK, POWER_CAP } from '../../../data/faults'

const BASE_POWER = FACTS.max_power_limit_w.value

export function PowerCalculator() {
  const [pct, setPct] = useState(80)
  const result = useMemo(() => {
    const pNew = (BASE_POWER * pct) / 100
    const ratio = pNew / BASE_POWER
    const clockRatio = Math.cbrt(ratio)
    return {
      pNew,
      shed: BASE_POWER - pNew,
      clockRatio,
      clock: FULL_CLOCK * clockRatio,
    }
  }, [pct])

  return (
    <section className="section">
      <p className="kicker">Cube-law power scaling</p>
      <h2>Power shed vs clock retained</h2>
      <p className="muted">
        P = C · V² · f. When voltage tracks frequency, f_new / f_old ≈ (P_new /
        P_old)<sup>1/3</sup>. Slide the cap from 50% to 100% of {BASE_POWER} W.
        This is a best case. Memory and leakage power do not fall with the
        clock, so a real GPU can run slower. The lab sample above runs at{' '}
        {POWER_CAP.reading.clocks_sm_mhz} MHz with a {POWER_CAP.reading.power_limit_w} W cap.
      </p>
      <article className="card">
        <div className="calc-layout">
          <div>
            <label className="field">
              Power cap {pct}% · {result.pNew.toFixed(0)} W of {BASE_POWER} W
              <input
                type="range"
                min={50}
                max={100}
                value={pct}
                onChange={(event) => setPct(Number(event.target.value))}
              />
            </label>
            <div className="calc-readout" style={{ marginTop: 16 }}>
              <div>
                <span className="muted">Power shed</span>
                <strong>{result.shed.toFixed(0)} W</strong>
              </div>
              <div>
                <span className="muted">Clock retained</span>
                <strong>{(result.clockRatio * 100).toFixed(1)}%</strong>
              </div>
              <div>
                <span className="muted">Est. SM clock</span>
                <strong>{result.clock.toFixed(0)} MHz</strong>
              </div>
            </div>
          </div>
          <div>
            <p className="muted">Power remaining</p>
            <div className="bar">
              <span style={{ width: `${pct}%` }} />
            </div>
            <p className="muted" style={{ marginTop: 12 }}>
              Clock remaining · cube root of power
            </p>
            <div className="bar clock">
              <span style={{ width: `${result.clockRatio * 100}%` }} />
            </div>
            <p className="mono muted" style={{ marginTop: 12 }}>
              ({result.pNew.toFixed(0)} / {BASE_POWER})^(1/3) ={' '}
              {result.clockRatio.toFixed(3)}
            </p>
          </div>
        </div>
      </article>
    </section>
  )
}

export function FloorTriageTable() {
  return (
    <section className="section">
      <p className="kicker">Floor triage</p>
      <h2>Air-cooled vs liquid-cooled</h2>
      <div className="card table-scroll">
        <table>
          <thead>
            <tr>
              <th>Throttle state</th>
              <th>Air-cooled H100/H200</th>
              <th>Liquid-cooled GB200/GB300/VR200</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>THERMAL_SLOWDOWN</td>
              <td>
                Do not RMA the GPU first. Check fans (`ipmitool sdr type Fan`),
                intake, blanking panels, TIM and heatsink seating.
              </td>
              <td>
                Do not RMA the GPU first. Check CDU inlet/outlet delta-T,
                cold-plate sensors, quick-disconnect seating, loop flow, leak
                rope.
              </td>
            </tr>
            <tr>
              <td>SW_POWER_CAP</td>
              <td colSpan={2}>
                Fleet Power Manager / Redfish PowerLimit, Slurm job power
                profile (`nvidia-smi -pl`), PSU/PDB shelf policy. Confirm the
                cap is intentional for the SKU.
              </td>
            </tr>
            <tr>
              <td>HW_POWER_BRAKE</td>
              <td colSpan={2}>
                Two or more failed PSUs or a facility feed event. Check PSU
                redundancy, PDB rails and the BMC SEL for OCP or rail droop. PWR_BRK# is a hardware survival throttle state for the
                tray.
              </td>
            </tr>
            <tr>
              <td>Remap failure</td>
              <td colSpan={2}>
                Drain and RMA the GPU on either floor. Spare HBM rows exhausted
                is not a cooling ticket.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}
