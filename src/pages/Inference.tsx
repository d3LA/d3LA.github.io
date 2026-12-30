import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const InferModel = lazy(() => import('../modules/infer3d/InferModel').then((mod) => ({ default: mod.InferModel })))

export function Inference() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>AI inference</h1>
        <p className="lede">
          Follow one question from a phone in a city to eight GPUs across the country and all the way back. Open every
          stop, see where the time goes, send a rush of questions or cut a fiber. Every fact is marked documented,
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
        <InferModel />
      </Suspense>
    </>
  )
}
