import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  LayerBadges,
  StackEmptyState,
  StackLayerFilter,
} from '../components/StackLayerFilter'
import { layerCounts, matchesLayer, type StackFilter } from '../data/layers'
import { notes } from '../data/notes'
import { NoteVisual } from '../modules/notes/NoteVisual'

function visualIds(visual?: string | string[]): string[] {
  if (!visual) return []
  return Array.isArray(visual) ? visual : [visual]
}

function NoteProse({ text }: { text: string }) {
  const parts = text.split('¹')
  return (
    <>
      {parts.map((part, index) => (
        <span key={`${index}-${part.slice(0, 24)}`}>
          {part}
          {index < parts.length - 1 ? (
            <sup>
              <a href="#note-footnote">1</a>
            </sup>
          ) : null}
        </span>
      ))}
    </>
  )
}

export function NotesIndex() {
  const [filter, setFilter] = useState<StackFilter>('All')
  const counts = useMemo(() => layerCounts(notes), [])
  const visible = notes.filter((note) => matchesLayer(note.layers, filter))

  return (
    <>
      <p className="kicker">Build in public</p>
      <h1>Notes</h1>
      <p className="lede">
        Short technical write-ups from GPU node triage and throttle diagnostics.
      </p>
      <StackLayerFilter value={filter} counts={counts} onChange={setFilter} />
      <div className="section" style={{ display: 'grid', gap: 12 }}>
        {visible.length === 0 ? (
          <StackEmptyState />
        ) : (
          visible.map((note) => (
            <Link
              key={note.slug}
              to={`/notes/${note.slug}`}
              className="card note-link"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <p className="module-tag">{note.day}</p>
              <LayerBadges layers={note.layers} />
              <h2>{note.title}</h2>
              <p className="muted">{note.summary}</p>
            </Link>
          ))
        )}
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
      <LayerBadges layers={note.layers} />
      <h1>{note.title}</h1>
      <p className="lede">{note.summary}</p>
      {note.sections.map((section, index) => (
        <section key={`${note.slug}-${index}`}>
          {section.heading ? <h2>{section.heading}</h2> : null}
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph}>
              <NoteProse text={paragraph} />
            </p>
          ))}
          {section.code ? <pre>{section.code}</pre> : null}
          {section.bullets ? (
            <ul className="list">
              {section.bullets.map((item) => (
                <li key={item}>
                  <NoteProse text={item} />
                </li>
              ))}
            </ul>
          ) : null}
          {section.steps ? (
            <ol className="list">
              {section.steps.map((item) => (
                <li key={item}>
                  <NoteProse text={item} />
                </li>
              ))}
            </ol>
          ) : null}
          {section.callout ? (
            <>
              {section.calloutTitle ? <h3>{section.calloutTitle}</h3> : null}
              <div
                className={`note-callouts${section.callout.length === 2 ? ' pair' : ''}`}
              >
                {section.callout.map((item) => (
                  <aside
                    className={`note-callout${item.tone ? ` ${item.tone}` : ''}`}
                    key={item.title}
                  >
                    <h3>{item.title}</h3>
                    <p>
                      <NoteProse text={item.body} />
                    </p>
                  </aside>
                ))}
              </div>
            </>
          ) : null}
          {visualIds(section.visual).map((id) => (
            <NoteVisual key={id} id={id} />
          ))}
        </section>
      ))}
      {note.footnote ? (
        <p className="note-footnote" id="note-footnote">
          {note.footnote}
        </p>
      ) : null}
      <p>
        <Link to="/notes">All notes</Link>
      </p>
    </article>
  )
}
