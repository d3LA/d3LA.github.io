import { Suspense, lazy } from 'react'

// The logs and the kit's code load with this page only.
const FaultFinder = lazy(() =>
  import('../modules/trykit/FaultFinder').then((mod) => ({ default: mod.FaultFinder })),
)

export function TryKit() {
  return (
    <>
      <p className="kicker">Open-source toolkit</p>
      <h1>Try the kit</h1>
      <p className="lede">
        This server holds eight GPUs, the chips that train AI models. When a part goes bad, the server prints long lists of
        numbers called logs. The kit reads them. Pick a problem and see where it sits, what it does to the job and what to check first.
      </p>
      <Suspense
        fallback={
          <p className="muted" data-loading>
            Loading the server
          </p>
        }
      >
        <FaultFinder />
      </Suspense>
    </>
  )
}
