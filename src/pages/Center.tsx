import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const CenterModel = lazy(() => import('../modules/center3d/CenterModel').then((mod) => ({ default: mod.CenterModel })))

export function Center() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>AI data center</h1>
        <p className="lede">
          One site with 110,592 GPUs, seen from the substation down to a rack. Follow a training step, a question,
          a watt or the heat across it, run it or break something. Every fact is marked documented, calculated or
          inferred.
        </p>
      </header>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the 3D model
          </p>
        }
      >
        <CenterModel />
      </Suspense>
    </>
  )
}
