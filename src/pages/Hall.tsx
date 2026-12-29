import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const HallModel = lazy(() => import('../modules/hall3d/HallModel').then((mod) => ({ default: mod.HallModel })))

export function Hall() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>AI data hall</h1>
        <p className="lede">
          Walk through a hall with 3,456 GPUs. Follow data from one chip to the whole hall, watch power,
          coolant and air move or break something. Every fact is marked documented, calculated or inferred.
        </p>
      </header>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the 3D model
          </p>
        }
      >
        <HallModel />
      </Suspense>
    </>
  )
}
