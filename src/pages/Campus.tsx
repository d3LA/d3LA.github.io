import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const CampusModel = lazy(() => import('../modules/campus3d/CampusModel').then((mod) => ({ default: mod.CampusModel })))

export function Campus() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>AI campus</h1>
        <p className="lede">
          Four data centers with 442,368 GPUs that work as one. Follow a training step, a question or a gigawatt across
          the campus, run it or break something. Every fact is marked documented, calculated or inferred.
        </p>
      </header>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the 3D model
          </p>
        }
      >
        <CampusModel />
      </Suspense>
    </>
  )
}
