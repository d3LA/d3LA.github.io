import { useEffect, useRef, useState } from 'react'
import { EvidencePanel } from '../../components/EvidencePanel'
import { FULL_CLOCK, HEALTHY, THERMAL, stepIncrease } from '../../data/faults'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { MONO, ModeToggle, NoteFigure } from './noteVizShared'

const healthyMs = HEALTHY.step.total_ms
const computeMs = HEALTHY.step.compute_ms
const slowMs = THERMAL.step.total_ms
const slowComputeMs = THERMAL.step.compute_ms
const slowClock = THERMAL.reading.clocks_sm_mhz
const AXIS_MAX = slowMs
const PLOT_X = 196
const PLOT_W = 820
const TRACK_H = 36

function xAt(ms: number): number {
  return PLOT_X + (ms / AXIS_MAX) * PLOT_W
}

type Mode = 'healthy' | 'throttled'

export function StragglerStepTimeline() {
  const [mode, setMode] = useState<Mode>('throttled')
  const reduced = usePrefersReducedMotion()
  const [playMs, setPlayMs] = useState(0)
  const playRef = useRef(0)
  const throttled = mode === 'throttled'
  const stepMs = throttled ? slowMs : healthyMs
  const stragglerComputeEnd = throttled ? slowComputeMs : computeMs
  const syncStart = stragglerComputeEnd
  const syncEnd = stepMs
  const shownMs = reduced ? stepMs : Math.min(playMs, stepMs)

  useEffect(() => {
    if (reduced) return
    playRef.current = 0
    let raf = 0
    let last = performance.now()
    const loopMs = stepMs + 18
    const tick = (now: number) => {
      const dt = now - last
      last = now
      playRef.current = (playRef.current + Math.max(0, dt) / 16) % loopMs
      setPlayMs(Math.min(playRef.current, stepMs))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduced, stepMs])

  const headX = xAt(shownMs)
  const ticks = [0, computeMs, healthyMs, slowComputeMs, slowMs]

  return (
    <NoteFigure
      kicker="Visual 01 · Straggler step timeline"
      title={`Healthy ${healthyMs} ms step vs GPU 7 throttled at ${slowClock} MHz`}
      controls={
        <ModeToggle
          value={mode}
          onChange={(id) => {
            setMode(id as Mode)
            playRef.current = 0
            setPlayMs(0)
          }}
          options={[
            { id: 'healthy', label: `Healthy (${healthyMs} ms step)` },
            {
              id: 'throttled',
              label: `GPU 7 Throttled at ${slowClock} MHz (${slowMs} ms step)`,
            },
          ]}
        />
      }
      caption={
        <>
          One throttled GPU stretches an {healthyMs} ms step to {slowMs} ms (
          {stepIncrease(THERMAL.step)}) while seven healthy GPUs sit idle at the
          All-Reduce sync barrier.
          <EvidencePanel state={throttled ? 'thermal' : 'healthy'} />
        </>
      }
    >
      <svg
        viewBox="0 0 1080 360"
        role="img"
        aria-label={
          throttled
            ? `GPU 7 throttled timeline stretching the training step to ${slowMs} ms`
            : `Healthy ${healthyMs} ms training step with all eight GPUs finishing compute together`
        }
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x="20" y="16" width="1040" height="328" rx="18" fill="var(--svg-panel)" stroke="var(--line)" />

        <text x="40" y="48" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          {throttled
            ? `GPU 7 at ${slowClock} MHz · ${slowMs} ms step`
            : `All 8 GPUs at ${FULL_CLOCK} MHz · ${healthyMs} ms step`}
        </text>
        <text x="1040" y="48" textAnchor="end" fill="var(--muted)" fontSize="12" fontFamily={MONO}>
          t = {shownMs.toFixed(0)} ms
        </text>

        {[
          {
            y: 78,
            label: 'GPU 0–6',
            clock: `${FULL_CLOCK} MHz`,
            computeEnd: computeMs,
            wait: throttled,
          },
          {
            y: 168,
            label: 'GPU 7',
            clock: `${throttled ? slowClock : FULL_CLOCK} MHz`,
            computeEnd: stragglerComputeEnd,
            wait: false,
          },
        ].map((track) => (
          <g key={track.label}>
            <text x="40" y={track.y + 16} fill="var(--text)" fontSize="13" fontFamily={MONO}>
              {track.label}
            </text>
            <text x="40" y={track.y + 34} fill="var(--muted)" fontSize="11" fontFamily={MONO}>
              {track.clock}
            </text>
            <rect
              x={PLOT_X}
              y={track.y}
              width={PLOT_W}
              height={TRACK_H}
              rx="10"
              fill="var(--chip)"
            />
            <rect
              x={xAt(0)}
              y={track.y}
              width={Math.max(0, xAt(track.computeEnd) - xAt(0))}
              height={TRACK_H}
              rx="10"
              fill="var(--accent)"
            />
            {track.wait ? (
              <rect
                x={xAt(computeMs)}
                y={track.y}
                width={xAt(slowComputeMs) - xAt(computeMs)}
                height={TRACK_H}
                fill="color-mix(in srgb, var(--amber) 78%, var(--red))"
              />
            ) : null}
            <rect
              x={xAt(syncStart)}
              y={track.y}
              width={xAt(syncEnd) - xAt(syncStart)}
              height={TRACK_H}
              rx="10"
              fill="var(--accent-2)"
            />
            <text
              x={(xAt(0) + xAt(track.computeEnd)) / 2}
              y={track.y + 23}
              textAnchor="middle"
              fill="var(--on-accent)"
              fontSize="11"
              fontFamily={MONO}
            >
              Compute
            </text>
            {track.wait ? (
              <text
                x={(xAt(computeMs) + xAt(slowComputeMs)) / 2}
                y={track.y + 23}
                textAnchor="middle"
                fill="var(--on-accent)"
                fontSize="10"
                fontFamily={MONO}
              >
                Idle waiting on GPU 7
              </text>
            ) : null}
            <text
              x={(xAt(syncStart) + xAt(syncEnd)) / 2}
              y={track.y + 23}
              textAnchor="middle"
              fill="var(--on-accent-2)"
              fontSize="11"
              fontFamily={MONO}
            >
              All-Reduce
            </text>
          </g>
        ))}

        <line
          x1={headX}
          y1="70"
          x2={headX}
          y2="214"
          stroke="var(--text)"
          strokeWidth="2"
        />

        <line x1={PLOT_X} y1="248" x2={PLOT_X + PLOT_W} y2="248" stroke="var(--line-strong)" />
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={xAt(tick)}
              y1="244"
              x2={xAt(tick)}
              y2="254"
              stroke="var(--line-strong)"
            />
            <text
              x={xAt(tick)}
              y="272"
              textAnchor="middle"
              fill="var(--muted)"
              fontSize="11"
              fontFamily={MONO}
            >
              {tick} ms
            </text>
          </g>
        ))}

        <g>
          <rect x="196" y="292" width="12" height="12" rx="3" fill="var(--accent)" />
          <text x="214" y="303" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
            Compute
          </text>
          <rect x="292" y="292" width="12" height="12" rx="3" fill="color-mix(in srgb, var(--amber) 78%, var(--red))" />
          <text x="310" y="303" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
            Idle wait · {THERMAL.step.wait_ms} ms
          </text>
          <rect x="456" y="292" width="12" height="12" rx="3" fill="var(--accent-2)" />
          <text x="474" y="303" fill="var(--muted)" fontSize="11" fontFamily={MONO}>
            All-Reduce Sync
          </text>
        </g>
      </svg>
    </NoteFigure>
  )
}
