import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { systems } from '../data/systems'
import './systems.css'

export function Systems() {
  return (
    <>
      <p className="kicker">Interactive 3D models</p>
      <h1>AI systems in 3D</h1>
      <p className="lede">
        One rack, the hall it stands in, the data center around it, the campus that joins four of them, the regions
        that work together, a training run on 16,384 GPUs and the way of one question to a GPU and back. Every model
        is built from public documents, and every fact in it is marked documented, calculated or inferred.
      </p>
      <div className="systems-list">
        {systems.map(({ path, short, title, text, facts, next, picture, button }) => (
          <Fragment key={path}>
            <article className="system-row">
              <Link className="system-picture" to={path} tabIndex={-1} aria-hidden="true">
                <img className="on-light" src={picture.light} alt="" width={1440} height={912} loading="lazy" />
                <img className="on-dark" src={picture.dark} alt="" width={1440} height={912} loading="lazy" />
              </Link>
              <div className="system-text">
                <h2>
                  <Link to={path}>{title}</Link>
                </h2>
                <dl>
                  {facts.map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <p>{text}</p>
                <Link className="btn primary" to={path}>
                  {button ?? `Open the ${short.toLowerCase()}`}
                </Link>
              </div>
            </article>
            {next && <p className="system-next">{next}</p>}
          </Fragment>
        ))}
      </div>
      <p className="system-more">
        Want to see what a fault does on its way up? <Link to="/stack">Silicon → Tokens</Link> traces one from the chip
        to the answer.
      </p>
    </>
  )
}
