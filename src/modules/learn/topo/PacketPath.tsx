import type { CSSProperties } from 'react'

type Props = {
  d: string
  color: string
  /** How long one trip takes on the screen. Without it, every dot moves at the same speed. */
  ms?: number
  /** Set on the trip that ends the run when more than one dot moves. */
  last?: boolean
}

function lengthOf(d: string): number {
  const at = d.match(/[\d.]+/g)?.map(Number) ?? []
  let length = 0
  for (let i = 2; i < at.length; i += 2) length += Math.hypot(at[i] - at[i - 2], at[i + 1] - at[i - 1])
  return length
}

/**
 * The way the data takes, with a dot that goes along it once. It waits at the end of the way until
 * the drawing plays (see useOneStep). The dot is a very short dash with round ends, moved by CSS.
 */
export function PacketPath({ d, color, ms, last = true }: Props) {
  const length = lengthOf(d)
  // The speed is for the eye and is not a measurement. The dot stops just before the last part.
  const style = {
    '--end': 9 / length - 1,
    animationDuration: `${ms ?? Math.max(900, Math.round(length * 1.6))}ms`,
  } as CSSProperties
  const dot = { d, pathLength: 1, fill: 'none', stroke: color, className: 'path-dot', style }
  return (
    <>
      <path d={d} fill="none" stroke={color} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
      <path {...dot} strokeWidth="22" opacity="0.18" />
      <path {...dot} strokeWidth="13" data-last={last ? '' : undefined} />
    </>
  )
}
