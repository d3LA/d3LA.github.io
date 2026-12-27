import { Link, useParams } from 'react-router-dom'
import { notes } from '../data/notes'

export function NotesIndex() {
  return (
    <>
      <p className="kicker">Build in public</p>
      <h1>Notes</h1>
      <p className="lede">
        Short technical write-ups from GPU node triage and throttle diagnostics.
        New days land in <span className="mono">src/data/notes.ts</span>.
      </p>
      <div className="section" style={{ display: 'grid', gap: 12 }}>
        {notes.map((note) => (
          <Link
            key={note.slug}
            to={`/notes/${note.slug}`}
            className="card note-link"
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            <p className="module-tag">{note.day}</p>
            <h2>{note.title}</h2>
            <p className="muted">{note.summary}</p>
          </Link>
        ))}
      </div>
    </>
  )
}

export function NoteDetail() {
  const { slug } = useParams()
  const note = notes.find((entry) => entry.slug === slug)

  if (!note) {
    return (
      <>
        <h1>Note not found</h1>
        <p>
          <Link to="/notes">Back to notes</Link>
        </p>
      </>
    )
  }

  return (
    <article className="note-body">
      <p className="kicker">{note.day}</p>
      <h1>{note.title}</h1>
      <p className="lede">{note.summary}</p>
      {note.sections.map((section, index) => (
        <section key={`${note.slug}-${index}`}>
          {section.heading ? <h2>{section.heading}</h2> : null}
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.bullets ? (
            <ul className="list">
              {section.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          {section.code ? <pre>{section.code}</pre> : null}
        </section>
      ))}
      <p>
        <Link to="/notes">All notes</Link>
      </p>
    </article>
  )
}
