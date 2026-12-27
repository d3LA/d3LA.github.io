import { Link } from 'react-router-dom'
import { projects, type Project } from '../data/projects'

function ProjectTitle({ project }: { project: Project }) {
  if (!project.href) {
    return project.title
  }

  if (project.href.startsWith('#/')) {
    return <Link to={project.href.slice(1)}>{project.title}</Link>
  }

  return <a href={project.href}>{project.title}</a>
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <article className={`card${project.featured ? ' featured' : ''}`}>
      {project.featured ? (
        <p className="module-tag">Featured open-source toolkit</p>
      ) : null}
      <h2>
        <ProjectTitle project={project} />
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
  )
}

export function Projects() {
  return (
    <>
      <p className="kicker">Public builds</p>
      <h1>Projects</h1>
      <p className="lede">
        Personal open-source tools, interactive visualizers, and public
        engineering notes.
      </p>

      <div className="section" style={{ display: 'grid', gap: 14 }}>
        {projects
          .filter((project) => project.featured)
          .map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        <div className="grid-2 project-grid">
          {projects
            .filter((project) => !project.featured)
            .map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
        </div>
        <p className="muted" style={{ margin: '4px 2px 0' }}>
          More public builds in progress.
        </p>
      </div>
    </>
  )
}
