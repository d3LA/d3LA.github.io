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
  // The first page opened and every footnote jump share the key "default",
  // so the address is part of the name of each saved position.
  const address = location.pathname + location.hash
  const entry = `${location.key} ${address}`
  const positionsRef = useRef<Record<string, number>>(readStoredPositions())
  const previousEntryRef = useRef(entry)
  const previousPathRef = useRef(location.pathname)

  useLayoutEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual'
    }
  }, [])

  useLayoutEffect(() => {
    const save = () => {
      // The browser moves to a footnote before this page has updated.
      if (window.location.pathname + window.location.hash !== address) return
      const y = window.scrollY
      positionsRef.current[entry] = y
      writeStoredPosition(entry, y)
    }

    // Record the landing offset unless this history entry already has one.
    // POP restores that saved value next, so overwriting it here would lose it.
    if (
      positionsRef.current[entry] === undefined &&
      readStoredPositions()[entry] === undefined
    ) {
      save()
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
    }
  }, [address, entry])

  useLayoutEffect(() => {
    const previousEntry = previousEntryRef.current
    const previousPath = previousPathRef.current
    const learnModuleSwitch =
      previousEntry !== entry &&
      isLearnPath(previousPath) &&
      isLearnPath(location.pathname)

    // A footnote link stays on the same page and scrolls to its target.
    const footnote =
      location.hash && previousPath === location.pathname
        ? document.getElementById(location.hash.slice(1))
        : null

    if (footnote) {
      // The browser has already jumped, so the saved reading position stays.
      previousEntryRef.current = entry
    } else if (previousEntry !== entry) {
      // After the route swap the document may already be shorter, so the
      // browser can clamp scrollY. Keep the last in-page value in that case.
      const currentY = window.scrollY
      const savedY = positionsRef.current[previousEntry]
      if (savedY === undefined || currentY >= savedY) {
        positionsRef.current[previousEntry] = currentY
        writeStoredPosition(previousEntry, currentY)
      }
      previousEntryRef.current = entry
      previousPathRef.current = location.pathname
    }

    if (footnote) {
      footnote.scrollIntoView()
      return
    }

    if (navigationType === 'POP') {
      const saved =
        positionsRef.current[entry] ??
        readStoredPositions()[entry] ??
        0
      return restoreScroll(saved)
    }

    if (learnModuleSwitch) {
      const preserved =
        positionsRef.current[previousEntry] ??
        readStoredPositions()[previousEntry] ??
        window.scrollY
      return restoreScroll(preserved)
    }

    scrollToY(0)
  }, [entry, location.pathname, location.hash, navigationType])

  return null
}
