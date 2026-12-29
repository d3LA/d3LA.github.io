import type { KeyboardEvent } from 'react'

const DIRECTIONS: Record<string, [x: number, y: number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

/** Moves to the nearest cell of a map in the direction of the arrow. A map can turn on a phone, so measure it. */
export function moveFocus(event: KeyboardEvent, map: HTMLElement | null) {
  const direction = DIRECTIONS[event.key]
  const from = event.target as HTMLElement
  if (!direction || !map || !from.classList.contains('cell')) return
  event.preventDefault()
  const middle = (element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    return [left + width / 2, top + height / 2]
  }
  const [x, y] = middle(from)
  let best: HTMLElement | null = null
  let least = Infinity
  for (const cell of map.querySelectorAll<HTMLElement>('.cell')) {
    const [cx, cy] = middle(cell)
    const ahead = (cx - x) * direction[0] + (cy - y) * direction[1]
    const aside = Math.abs((cx - x) * direction[1]) + Math.abs((cy - y) * direction[0])
    const cost = ahead + aside * 3
    if (ahead > 2 && cost < least) {
      least = cost
      best = cell
    }
  }
  best?.focus()
}
