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
          Follow text from the web until it is a finished model. 16,384 GPUs do the work here, after the published
          Llama 3 training run, in a data center drawn from what Meta wrote about its own. Every fact is marked
          documented, calculated or inferred.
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
