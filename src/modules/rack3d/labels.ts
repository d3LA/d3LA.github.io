// Keeps the labels beside the parts they name while the model turns. React writes the labels.
// This file only moves them, because they move on every frame.
import type { Vec3 } from './vector'

type Point = { x: number; y: number }
/** All this layer needs to know about a label. */
type Label = { at: Vec3 }
type Placed = { label: Label; box: HTMLElement; line: SVGGElement; width: number; height: number }
type Spot = Placed & Point
/** Beside means on whichever side is nearer. Close means right at the part. */
export type LabelSide = 'beside' | 'left' | 'above' | 'close'
type Rect = Point & { width: number; height: number }

const GAP = 32
const PIN = 24

export class LabelLayer {
  private readonly boxes: HTMLElement
  private readonly lines: SVGSVGElement
  private placed: Placed[] = []

  constructor(boxes: HTMLElement, lines: SVGSVGElement) {
    this.boxes = boxes
    this.lines = lines
  }

  /** Reads the labels that React has just written, in the same order as `labels`. */
  read(labels: Label[]) {
    this.placed = labels.map((label, i) => {
      const box = this.boxes.children[i] as HTMLElement
      const line = this.lines.children[i] as SVGGElement
      return { label, box, line, width: box.offsetWidth, height: box.offsetHeight }
    })
  }

  show(isVisible: boolean) {
    this.boxes.style.opacity = this.lines.style.opacity = isVisible ? '1' : '0'
    this.boxes.style.pointerEvents = isVisible ? '' : 'none'
  }

  /**
   * `side` says where labels go on a large screen. The front view has room on the left. Labels stay
   * below `clearTop`.
   */
  place(
    project: (at: Vec3) => Point,
    width: number,
    height: number,
    isNarrow: boolean,
    side: LabelSide,
    clearTop = 0,
  ) {
    const spots = this.placed.map((placed) => ({ ...placed, ...project(placed.label.at) }))
    if (isNarrow || side === 'close') {
      placeClose(spots, width, height, clearTop)
      return
    }
    if (side === 'above') {
      placeRows(spots, width, height, clearTop)
      return
    }
    const isLeft = (spot: Spot) => side === 'left' || spot.x < width / 2
    placeColumn(spots.filter(isLeft), 'left', width, height)
    placeColumn(
      spots.filter((spot) => !isLeft(spot)),
      'right',
      width,
      height,
    )
  }
}

/** Large screens: a tidy column on each side with lines to the parts. */
function placeColumn(spots: Spot[], side: 'left' | 'right', width: number, height: number) {
  if (!spots.length) return
  spots.sort((a, b) => a.y - b.y)
  const top = 68
  const bottom = height - 66
  const ys = spots.map((spot) => Math.min(bottom, Math.max(top, spot.y)))
  for (let i = 1; i < ys.length; i += 1) ys[i] = Math.max(ys[i], ys[i - 1] + GAP)
  const last = ys.length - 1
  if (ys[last] > bottom) {
    ys[last] = bottom
    for (let i = last - 1; i >= 0; i -= 1) ys[i] = Math.min(ys[i], ys[i + 1] - GAP)
  }

  const xs = spots.map((spot) => spot.x)
  const widest = Math.max(...spots.map((spot) => spot.width))
  const edge =
    side === 'left'
      ? Math.max(12, Math.min(...xs) - 70 - widest)
      : Math.min(width - 12, Math.max(...xs) + 70 + widest)
  spots.forEach((spot, i) => {
    move(spot.box, side === 'left' ? edge : edge - spot.width, ys[i] - spot.height / 2)
    const start = side === 'left' ? edge + spot.width + 2 : edge - spot.width - 2
    const elbow = side === 'left' ? start + 14 : start - 14
    drawLine(spot, `M${start.toFixed(1)} ${ys[i].toFixed(1)}H${elbow.toFixed(1)}`)
  })
}

/** A wide model: one row of labels above it and one below. */
function placeRows(spots: Spot[], width: number, height: number, clearTop: number) {
  if (!spots.length) return
  const ys = spots.map((spot) => spot.y)
  const middle = (Math.min(...ys) + Math.max(...ys)) / 2
  for (const isAbove of [true, false]) {
    const row = spots.filter((spot) => spot.y < middle === isAbove).sort((a, b) => a.x - b.x)
    // The buttons keep the last 66 pixels.
    const y = isAbove ? Math.max(26 + clearTop, Math.min(...ys) - 70) : Math.min(height - 84, Math.max(...ys) + 90)
    const xs: number[] = []
    let free = 12
    for (const spot of row) {
      xs.push(Math.min(width - spot.width - 12, Math.max(free, spot.x - spot.width / 2)))
      free = xs[xs.length - 1] + spot.width + 10
    }
    // A full row pushes its labels back to the left.
    for (let i = row.length - 2; i >= 0; i -= 1) {
      xs[i] = Math.max(12, Math.min(xs[i], xs[i + 1] - row[i].width - 10))
    }
    for (const [i, spot] of row.entries()) {
      const x = xs[i]
      move(spot.box, x, y - spot.height / 2)
      const edge = y + ((isAbove ? 1 : -1) * spot.height) / 2
      drawLine(spot, `M${(x + spot.width / 2).toFixed(1)} ${edge.toFixed(1)}`)
    }
  }
}

/** The nearest place for a pin that covers no other pin: here, to the right or further down. */
function freePlace({ x, y }: Point, taken: Rect[]): Point {
  const size = PIN + 1
  const isFree = (at: Point) =>
    taken.every((other) => Math.abs(other.x - at.x) >= size || Math.abs(other.y - at.y) >= size)
  for (let down = 0; down < 200; down += 5) {
    for (const right of [0, size]) {
      const at = { x: x + right, y: y + down }
      if (isFree(at)) return at
    }
  }
  return { x, y }
}

/** Numbered pins on the parts, or labels right beside them. */
function placeClose(spots: Spot[], width: number, height: number, clearTop: number) {
  spots.sort((a, b) => a.y - b.y)
  const taken: Rect[] = []
  for (const spot of spots) {
    if (spot.box.classList.contains('pin')) {
      const { x, y } = freePlace({ x: spot.x - PIN / 2, y: spot.y - PIN / 2 }, taken)
      taken.push({ x, y, width: PIN, height: PIN })
      move(spot.box, x, y)
      spot.line.style.display = 'none'
      continue
    }
    const onRight = spot.x < width / 2 || spot.x + 18 + spot.width < width - 8
    const x = onRight
      ? Math.min(width - spot.width - 8, spot.x + 18)
      : Math.max(8, spot.x - 18 - spot.width)
    let y = Math.max(8 + clearTop, Math.min(height - spot.height - 8, spot.y - spot.height - 6))
    for (const other of taken) {
      const overlaps =
        x < other.x + other.width &&
        x + spot.width > other.x &&
        y < other.y + other.height + 4
      if (overlaps) y = other.y + other.height + 4
    }
    taken.push({ x, y, width: spot.width, height: spot.height })
    move(spot.box, x, y)
    drawLine(spot, `M${onRight ? x + 4 : x + spot.width - 4} ${y + spot.height - 4}`)
  }
}

function move(box: HTMLElement, x: number, y: number) {
  box.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`
}

/** Finishes the line at the part and puts the dot there. */
function drawLine({ line, x, y }: Spot, start: string) {
  const [path, dot] = line.children
  line.style.display = ''
  path.setAttribute('d', `${start}L${x.toFixed(1)} ${y.toFixed(1)}`)
  dot.setAttribute('cx', x.toFixed(1))
  dot.setAttribute('cy', y.toFixed(1))
}
