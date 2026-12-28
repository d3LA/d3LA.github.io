import type { MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { projects, type Project } from '../data/projects'

function projectPath(project: Project): string | undefined {
  if (!project.href) return undefined
  return project.href.startsWith('#/') ? project.href.slice(1) : undefined
}

function ProjectTitle({ project }: { project: Project }) {
  if (!project.href) {
    return project.title
  }

  const internalPath = projectPath(project)
  if (internalPath) {
    return <Link to={internalPath}>{project.title}</Link>
  }

  return <a href={project.href}>{project.title}</a>
}

function hasTextSelection(): boolean {
  return Boolean(window.getSelection()?.toString())
}

function openProject(project: Project, newTab: boolean) {
  if (!project.href) return
  const internalPath = projectPath(project)
  const url = internalPath
    ? `${window.location.pathname}${window.location.search}#${internalPath}`
    : project.href

  if (newTab) {
    window.open(url, '_blank', 'noopener,noreferrer')
    return
  }

  if (internalPath) {
    return
  }

  window.location.assign(url)
}

function ProjectCard({ project }: { project: Project }) {
  const navigate = useNavigate()
  const clickable = Boolean(project.href)

  function activate(event: MouseEvent<HTMLElement>, newTab: boolean) {
    if (!project.href) return
    if (hasTextSelection()) return
    if (event.target instanceof Element && event.target.closest('a')) return

    const internalPath = projectPath(project)
    if (internalPath && !newTab) {
      navigate(internalPath)
      return
    }

    openProject(project, newTab)
  }

  function onCardClick(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0) return
    activate(event, event.metaKey || event.ctrlKey || event.shiftKey)
  }

  function onCardAuxClick(event: MouseEvent<HTMLElement>) {
    if (event.button !== 1) return
    event.preventDefault()
    activate(event, true)
  }

  return (
    <article
      className={`card${project.featured ? ' featured' : ''}${clickable ? ' project-card' : ''}`}
      onClick={clickable ? onCardClick : undefined}
      onAuxClick={clickable ? onCardAuxClick : undefined}
    >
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
        Personal open-source tools, interactive visualizers and public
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
      </div>
    </>
  )
}
