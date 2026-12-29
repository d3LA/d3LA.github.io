import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { profile } from '../data/profile'

export function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-panel">
          <div>
            <p className="kicker">AI Infrastructure Engineering</p>
            <h1>{profile.name}</h1>
            <p className="lede">{profile.headline}</p>
            <div className="actions" style={{ marginTop: 18 }}>
              <Link className="btn primary" to="/try">
                Try the triage kit
              </Link>
              <Link className="btn" to="/systems">
                3D systems
              </Link>
              <a className="btn" href={profile.resume}>
                Resume (PDF)
              </a>
              <a className="btn" href={profile.linkedin}>
                LinkedIn
              </a>
              <a className="btn" href={profile.github}>
                GitHub
              </a>
              <a className="btn" href={profile.x}>
                X
              </a>
            </div>
          </div>
          <aside className="card" aria-label="At a glance">
            <dl className="glance">
              {profile.jobs.map((job) => (
                <Fragment key={job.label}>
                  <dt>{job.label}</dt>
                  <dd>
                    <strong>{job.company}</strong>
                    <span>{job.title}</span>
                    <span>{job.short}</span>
                    <span className="muted">{job.dates}</span>
                  </dd>
                </Fragment>
              ))}
              <dt>Degree</dt>
              <dd>
                <strong>{profile.degree.name}</strong>
                <span className="muted">{profile.degree.school}</span>
              </dd>
              <dt>Focus</dt>
              <dd>
                {profile.focusAreas.map((area) => (
                  <span key={area}>{area}</span>
                ))}
              </dd>
            </dl>
          </aside>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Experience</h2>
        </div>
        <div className="grid-2">
          {profile.jobs.map((job) => (
            <article className="card" key={job.label}>
              <p className="module-tag">
                {job.company} · {job.dates}
              </p>
              <h3>{job.title}</h3>
              <p className="muted">{job.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Hands-on engineering</h2>
        </div>
        <article className="card">
          <ul className="list">
            <li>
              Open-source GPU node triage kit for nvidia-smi dumps and throttle
              telemetry.
            </li>
            <li>
              Interactive Learn visualizers for NVLink and PCIe topology, plus
              power and thermal throttling.
            </li>
          </ul>
        </article>
      </section>

      <section className="section">
        <article className="card cert-card">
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
      </section>
    </>
  )
}
