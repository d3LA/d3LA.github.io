import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const STORAGE_KEY = 'd3la-scroll-positions'

function readStoredPositions(): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, number>
  } catch {
    return {}
  }
}

function writeStoredPosition(key: string, y: number) {
  try {
    const positions = readStoredPositions()
    positions[key] = y
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions))
  } catch {
    // Ignore quota or private-mode storage failures.
  }
}

function scrollToY(y: number) {
  window.scrollTo({ top: y, left: 0, behavior: 'auto' })
}

export function ScrollManager() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positionsRef = useRef<Record<string, number>>(readStoredPositions())
  const previousKeyRef = useRef(location.key)

  useLayoutEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual'
    }
  }, [])

  useLayoutEffect(() => {
    const key = location.key
    const save = () => {
      const y = window.scrollY
      positionsRef.current[key] = y
      writeStoredPosition(key, y)
    }

    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
    }
  }, [location.key])

  useLayoutEffect(() => {
    const previousKey = previousKeyRef.current
    if (previousKey !== location.key) {
      // After the route swap the document may already be shorter, so the
      // browser can clamp scrollY. Keep the last in-page value in that case.
      const currentY = window.scrollY
      const savedY = positionsRef.current[previousKey]
      if (savedY === undefined || currentY >= savedY) {
        positionsRef.current[previousKey] = currentY
        writeStoredPosition(previousKey, currentY)
      }
      previousKeyRef.current = location.key
    }

    if (navigationType === 'POP') {
      const saved =
        positionsRef.current[location.key] ??
        readStoredPositions()[location.key] ??
        0
      scrollToY(saved)
      let innerFrame = 0
      const outerFrame = requestAnimationFrame(() => {
        scrollToY(saved)
        innerFrame = requestAnimationFrame(() => {
          scrollToY(saved)
        })
      })
      return () => {
        cancelAnimationFrame(outerFrame)
        cancelAnimationFrame(innerFrame)
      }
    }

    scrollToY(0)
  }, [location.key, navigationType])

  return null
}
