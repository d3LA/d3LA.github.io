import { Suspense, lazy } from 'react'

// The samples and the kit's code load with this page only.
const KitLab = lazy(() => import('../modules/trykit/KitLab').then((mod) => ({ default: mod.KitLab })))

export function TryKit() {
  return (
    <>
      <p className="kicker">Open-source toolkit</p>
      <h1>Try the kit</h1>
      <p className="lede">
        Run the GPU triage kit in your browser. Pick a server, change what the tools printed and see if
        the kit would keep it, watch it or drain it.
      </p>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the samples
          </p>
        }
      >
        <KitLab />
      </Suspense>
    </>
  )
}
