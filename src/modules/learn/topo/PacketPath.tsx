import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'

type Props = {
  d: string
  color: string
  duration?: number
}

export function PacketPath({ d, color, duration = 1600 }: Props) {
  const pathRef = useRef<SVGPathElement>(null)
  const reduced = usePrefersReducedMotion()
  const [point, setPoint] = useState({ x: 0, y: 0 })
  const [trail, setTrail] = useState({ x: 0, y: 0 })

  useEffect(() => {
    const path = pathRef.current
    if (!path || !d) return
    if (reduced) {
      const mid = path.getPointAtLength(path.getTotalLength() * 0.5)
      setPoint({ x: mid.x, y: mid.y })
      setTrail({ x: mid.x, y: mid.y })
      return
    }

    let raf = 0
    const start = performance.now()

    const tick = (now: number) => {
      const length = path.getTotalLength()
      const t = ((now - start) % duration) / duration
      const head = path.getPointAtLength(t * length)
      const tail = path.getPointAtLength(((t + 0.92) % 1) * length)
      setPoint({ x: head.x, y: head.y })
      setTrail({ x: tail.x, y: tail.y })
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [d, duration, reduced])

  return (
    <>
      <path
        ref={pathRef}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="3.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={trail.x} cy={trail.y} r="4" fill={color} opacity="0.35" />
      <circle cx={point.x} cy={point.y} r="6.5" fill={color} />
      <circle cx={point.x} cy={point.y} r="11" fill={color} opacity="0.18" />
    </>
  )
}
