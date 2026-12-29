import { Suspense, lazy } from 'react'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const RackModel = lazy(() => import('../modules/rack3d/RackModel').then((mod) => ({ default: mod.RackModel })))

export function Rack() {
  return (
    <>
      <header className="rack3d-head">
        <p className="kicker">Interactive 3D model</p>
        <h1>GB200 NVL72 rack</h1>
        <p className="lede">
          Open a tray, follow one token from prompt to answer or break a part and see which of the 72 GPUs
          it reaches. Every fact is marked documented, calculated or inferred.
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
