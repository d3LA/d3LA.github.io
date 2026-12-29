import { Suspense, lazy } from 'react'
import { SystemLinks } from '../components/SystemLinks'
import '../modules/rack3d/head.css'

// The 3D code loads with this page only.
const TrainModel = lazy(() => import('../modules/train3d/TrainModel').then((mod) => ({ default: mod.TrainModel })))

export function Training() {
  return (
    <>
      <header className="rack3d-head">
        <SystemLinks />
        <h1>AI training</h1>
        <p className="lede">
          One model on 16,384 GPUs, after the published Llama 3 training run. See how the GPUs share the work, follow
          one step, watch a failure stop everything or find the one GPU that is slow. Every fact is marked documented,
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
        <TrainModel />
      </Suspense>
    </>
  )
}
