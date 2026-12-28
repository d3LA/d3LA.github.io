import { Link, useParams } from 'react-router-dom'
import { LayerBadges } from '../components/StackLayerFilter'
import { learnModules } from '../modules/learn/registry'
import { NotFound } from './NotFound'

export function Learn() {
  const { slug } = useParams()
  const current = slug
    ? learnModules.find((mod) => mod.slug === slug)
    : learnModules[0]

  if (!current) return <NotFound />

  return (
    <>
      <div className="learn-hero">
        <p className="kicker">Educational visualizers</p>
        <h1>Learn</h1>
        <p className="lede">
          Interactive maps of NVLink versus PCIe topology, then thermal
          slowdown, rack power caps and PWR_BRK#. The field scenarios let you make
          the call yourself.
        </p>
      </div>
      <nav className="learn-nav" aria-label="Learn sections">
        {learnModules.map((mod) => (
          <Link
            key={mod.id}
            to={`/learn/${mod.slug}`}
            className={current.id === mod.id ? 'active' : undefined}
            aria-current={current.id === mod.id ? 'page' : undefined}
          >
            <strong>{mod.title}</strong>
            <LayerBadges layers={mod.layers} lead={false} />
            <span className="muted">{mod.blurb}</span>
          </Link>
        ))}
      </nav>
      <current.View />
    </>
  )
}
