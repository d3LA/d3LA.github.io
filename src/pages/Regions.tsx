import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const RegionModel = lazy(() => import('../modules/region3d/RegionModel').then((mod) => ({ default: mod.RegionModel })))

export function Regions() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>AI regions</h1>
        <p className="lede">
          Four campuses with 1,769,472 GPUs, joined by fiber across an invented country. Follow a training run, a
          question or a new model from region to region, run it or break something. Every fact is marked documented,
          calculated or inferred.
        </p>
      </header>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the 3D model
          </p>
        }
      >
        <RegionModel />
      </Suspense>
    </>
  )
}
