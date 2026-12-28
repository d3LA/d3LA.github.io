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

function restoreScroll(y: number) {
  scrollToY(y)
  let innerFrame = 0
  const outerFrame = requestAnimationFrame(() => {
    scrollToY(y)
    innerFrame = requestAnimationFrame(() => {
      scrollToY(y)
    })
  })
  return () => {
    cancelAnimationFrame(outerFrame)
    cancelAnimationFrame(innerFrame)
  }
}

function isLearnPath(pathname: string) {
  return /^\/learn(\/|$)/.test(pathname)
}

export function ScrollManager() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positionsRef = useRef<Record<string, number>>(readStoredPositions())
  const previousKeyRef = useRef(location.key)
  const previousPathRef = useRef(location.pathname)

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

    // Record the landing offset unless this history entry already has one.
    // POP restores that saved value next, so overwriting it here would lose it.
    if (
      positionsRef.current[key] === undefined &&
      readStoredPositions()[key] === undefined
    ) {
      save()
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
    }
  }, [location.key])

  useLayoutEffect(() => {
    const previousKey = previousKeyRef.current
    const previousPath = previousPathRef.current
    const learnModuleSwitch =
      previousKey !== location.key &&
      isLearnPath(previousPath) &&
      isLearnPath(location.pathname)

    // A footnote link stays on the same page and scrolls to its target.
    const footnote =
      location.hash && previousPath === location.pathname
        ? document.getElementById(location.hash.slice(1))
        : null

    if (footnote) {
      // The browser has already jumped, so the saved reading position stays.
      previousKeyRef.current = location.key
    } else if (previousKey !== location.key) {
      // After the route swap the document may already be shorter, so the
      // browser can clamp scrollY. Keep the last in-page value in that case.
      const currentY = window.scrollY
      const savedY = positionsRef.current[previousKey]
      if (savedY === undefined || currentY >= savedY) {
        positionsRef.current[previousKey] = currentY
        writeStoredPosition(previousKey, currentY)
      }
      previousKeyRef.current = location.key
      previousPathRef.current = location.pathname
    }

    if (footnote) {
      footnote.scrollIntoView()
      return
    }

    if (navigationType === 'POP') {
      const saved =
        positionsRef.current[location.key] ??
        readStoredPositions()[location.key] ??
        0
      return restoreScroll(saved)
    }

    if (learnModuleSwitch) {
      const preserved =
        positionsRef.current[previousKey] ??
        readStoredPositions()[previousKey] ??
        window.scrollY
      return restoreScroll(preserved)
    }

    scrollToY(0)
  }, [location.key, location.pathname, location.hash, navigationType])

  return null
}
