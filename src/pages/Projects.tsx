import { projects } from '../data/projects'

export function Projects() {
  return (
    <>
      <p className="kicker">Work</p>
      <h1>Projects</h1>
      <p className="lede">
        Open-source triage tooling and hardware engineering work from the data
        center floor.
      </p>

      <div className="section" style={{ display: 'grid', gap: 14 }}>
        {projects.map((project) => (
          <article
            className={`card${project.featured ? ' featured' : ''}`}
            key={project.id}
          >
            {project.featured ? (
              <p className="module-tag">Featured open-source toolkit</p>
            ) : null}
            <h2>
              {project.href ? (
                <a href={project.href}>{project.title}</a>
              ) : (
                project.title
              )}
            </h2>
            <p className="muted">{project.summary}</p>
            {project.modules ? (
              <div className="grid-2" style={{ marginTop: 14 }}>
                {project.modules.map((mod) => (
                  <div className="card" key={mod.name} style={{ boxShadow: 'none' }}>
                    <h3>{mod.name}</h3>
                    <p className="muted">{mod.detail}</p>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="hero-meta" style={{ marginTop: 12 }}>
              {project.tags.map((tag) => (
                <span className="chip" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
