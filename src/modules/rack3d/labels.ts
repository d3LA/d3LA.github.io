// Keeps the labels beside the parts they name while the model turns. React writes the labels.
// This file only moves them, because they move on every frame.
import type { Label } from './plan'
import type { Vec3 } from './vector'

type Point = { x: number; y: number }
type Placed = { label: Label; box: HTMLElement; line: SVGGElement; width: number; height: number }
type Spot = Placed & Point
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

  /** `oneSide` puts every label on the left, where the front view has room. */
  place(project: (at: Vec3) => Point, width: number, height: number, isNarrow: boolean, oneSide: boolean) {
    const spots = this.placed.map((placed) => ({ ...placed, ...project(placed.label.at) }))
    if (isNarrow) {
      placeClose(spots, width, height)
      return
    }
    const isLeft = (spot: Spot) => oneSide || spot.x < width / 2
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

/** Phones: numbered pins on the parts, or a few labels right beside them. */
function placeClose(spots: Spot[], width: number, height: number) {
  spots.sort((a, b) => a.y - b.y)
  const taken: Rect[] = []
  for (const spot of spots) {
    if (spot.box.classList.contains('pin')) {
      const x = spot.x - PIN / 2
      let y = spot.y - PIN / 2
      for (const other of taken) {
        if (Math.abs(other.x - x) < PIN + 1 && Math.abs(other.y - y) < PIN + 1) y = other.y + PIN + 1
      }
      taken.push({ x, y, width: PIN, height: PIN })
      move(spot.box, x, y)
      spot.line.style.display = 'none'
      continue
    }
    const onRight = spot.x < width / 2 || spot.x + 18 + spot.width < width - 8
    const x = onRight
      ? Math.min(width - spot.width - 8, spot.x + 18)
      : Math.max(8, spot.x - 18 - spot.width)
    let y = Math.max(8, Math.min(height - spot.height - 8, spot.y - spot.height - 6))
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
