import { useEffect, useRef } from 'react'

/** On a phone the model stays in view under the site header, so the styles need the header's height. */
export function useHeaderHeight() {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header')
    if (!header) return
    const watcher = new ResizeObserver(() => {
      root.current?.style.setProperty('--head', `${header.offsetHeight}px`)
    })
    watcher.observe(header)
    return () => watcher.disconnect()
  }, [])
  return root
}
