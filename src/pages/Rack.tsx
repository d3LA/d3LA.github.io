import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const RackModel = lazy(() => import('../modules/rack3d/RackModel').then((mod) => ({ default: mod.RackModel })))

export function Rack() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>GB200 NVL72 rack</h1>
        <p className="lede">
          Open a tray, follow a token or break a part, in one rack or in the two-rack version Meta runs.
          Every fact is marked documented, calculated or inferred.
        </p>
      </header>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the 3D model
          </p>
        }
      >
        <RackModel />
      </Suspense>
    </>
  )
}
