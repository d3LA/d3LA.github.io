import { Link } from 'react-router-dom'
import { profile } from '../data/profile'

export function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-panel">
          <div>
            <p className="kicker">AI Infrastructure Engineering</p>
            <h1>
              {profile.name}{' '}
              <span className="mono muted" style={{ fontSize: '0.42em' }}>
                {profile.handle}
              </span>
            </h1>
            <p className="lede">{profile.headline}</p>
            <div className="hero-meta" style={{ marginTop: 16 }}>
              {profile.focusAreas.map((area) => (
                <span className="pill" key={area}>
                  {area}
                </span>
              ))}
            </div>
            <div className="actions" style={{ marginTop: 18 }}>
              <Link className="btn primary" to="/learn">
                Open the visualizers
              </Link>
              <a className="btn" href={profile.github}>
                GitHub
              </a>
              <a className="btn" href={profile.x}>
                X
              </a>
              <a className="btn" href={profile.linkedin}>
                LinkedIn
              </a>
            </div>
          </div>
          <aside className="card telemetry">
            <p className="kicker">Floor snapshot</p>
            <div className="telemetry-row">
              <span>Platforms</span>
              <span>H100/H200 · GB200 NVL72</span>
            </div>
            <div className="telemetry-row">
              <span>Also</span>
              <span>AWS Trainium</span>
            </div>
            <div className="telemetry-row">
              <span>Next</span>
              <span>GB300 · VR200</span>
            </div>
            <div className="telemetry-row">
              <span>Prior</span>
              <span>Intel · 3+ years</span>
            </div>
            <div className="telemetry-row">
              <span>Certs</span>
              <span>NVIDIA AIO · Networking</span>
            </div>
          </aside>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Experience</h2>
        </div>
        <div className="grid-2">
          <article className="card">
            <p className="module-tag">Intel · 3+ years</p>
            <h3>Reliability & quality engineering</h3>
            <p className="muted">
              Package assembly and test, plus technical escalations for Xeon
              server processors.
            </p>
          </article>
          <article className="card">
            <p className="module-tag">Data center technical operations</p>
            <h3>Senior technician, AI accelerator infrastructure</h3>
            <p className="muted">
              Hands-on with NVIDIA H100/H200, GB200 NVL72, and AWS Trainium.
              Preparing for GB300 and VR200 / Vera Rubin.
            </p>
          </article>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Hands-on engineering</h2>
        </div>
        <article className="card">
          <ul className="list">
            <li>
              Built and piloted a hardware troubleshooting tool turning
              diagnostic data and repair history into a one-screen fault view.
            </li>
            <li>
              Co-developed a hardware map tool for AWS Trainium servers
              identifying failed physical cards.
            </li>
            <li>
              Diagnosed long-down accelerator servers and root-caused repeat
              failures from event logs and repair history.
            </li>
            <li>
              Repaired and validated NVIDIA GB200 NVL72 and H200 AI servers.
            </li>
          </ul>
        </article>
      </section>

      <section className="section grid-2">
        <article className="card">
          <h2>Certifications</h2>
          <ul className="cert-list">
            {profile.certifications.map((cert) => (
              <li key={cert.name}>
                {cert.href ? (
                  <a href={cert.href}>{cert.name}</a>
                ) : (
                  cert.name
                )}
                <span className="cert-meta">
                  {cert.issuer} · {cert.issued}
                </span>
              </li>
            ))}
          </ul>
        </article>
        <article className="card">
          <h2>Focus</h2>
          <ul className="list">
            {profile.focusAreas.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </article>
      </section>
    </>
  )
}
