// Draws every panel, circuit board and chip surface into two large pictures: one with the
// colors and one with how each spot reflects light. The 3D model wraps pieces of them onto its
// parts. The layouts follow NVIDIA's pictures and carry no logos.
import { drawCatalina } from './catalina/drawings'
import type { Area } from './geometry'
import type { System } from './layout'
import type { Art } from './parts/helpers'

/** Metal, roughness and height, each from 0 to 1. */
export type Finish = [number, number, number]

const SIZE = 2048
const GOLD = '#b3a583'
const BRASS: Finish = [1, 0.4, 0.5]
export const CAGE = '#b9bcbf'
export const STEEL: Finish = [1, 0.3, 0.62]
export const HOLE = '#0b0a08'
export const DEEP: Finish = [0, 0.9, 0.2]
export const GREEN = '#8ce26a'
/** Roughness 0 marks a small light. */
export const LIT: Finish = [0, 0, 0.5]

/** The same "random" numbers on every visit, so the drawing never changes. */
export function seededRandom(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}

function blankSheet(fill: string) {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ink = canvas.getContext('2d')
  if (!ink) throw new Error('This browser cannot draw the panels')
  ink.fillStyle = fill
  ink.fillRect(0, 0, SIZE, SIZE)
  return { canvas, ink }
}

/** Ready to draw on both sheets at once. */
export function makePen() {
  const color = blankSheet('#888')
  const surface = blankSheet('rgb(0,150,128)')
  const inks = [color.ink, surface.ink]
  const areas: Art = {}
  const asColor = (finish: Finish) => `rgb(${finish.map((part) => Math.round(part * 255)).join(',')})`

  // The top left corner and the scale of the drawing in progress.
  let left = 0
  let top = 0
  let unit = 1

  const rect = (x: number, y: number, w: number, h: number, fill: string, finish: Finish, radius = 0) => {
    inks.forEach((ink, i) => {
      ink.fillStyle = i === 0 ? fill : asColor(finish)
      if (radius) {
        ink.beginPath()
        ink.roundRect(left + x * unit, top + y * unit, w * unit, h * unit, radius * unit)
        ink.fill()
      } else {
        ink.fillRect(left + x * unit, top + y * unit, w * unit, h * unit)
      }
    })
  }

  /** A filled circle, or a ring when `line` gives its width. */
  const disc = (x: number, y: number, radius: number, fill: string, finish: Finish, line = 0) => {
    inks.forEach((ink, i) => {
      const paint = i === 0 ? fill : asColor(finish)
      ink.beginPath()
      ink.arc(left + x * unit, top + y * unit, radius * unit, 0, 7)
      if (line) {
        ink.strokeStyle = paint
        ink.lineWidth = line * unit
        ink.stroke()
      } else {
        ink.fillStyle = paint
        ink.fill()
      }
    })
  }

  /** Reserves a piece of the sheet and draws in it. `scale` is the pixels for one unit of the drawing. */
  const area = (
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    scale: number,
    draw: (width: number, height: number) => void,
  ) => {
    areas[name] = [x + 0.5, y + 0.5, x + w - 0.5, y + h - 0.5].map((edge) => edge / SIZE) as Area
    for (const ink of inks) {
      ink.save()
      ink.beginPath()
      ink.rect(x - 3, y - 3, w + 6, h + 6)
      ink.clip()
    }
    left = x
    top = y
    unit = scale
    draw(w / scale, h / scale)
    for (const ink of inks) ink.restore()
  }

  /** Rows of air holes. */
  const grid = (x: number, y: number, columns: number, rows: number, pitch: number, size: number) => {
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        rect(x + i * pitch, y + j * pitch, size, size, HOLE, DEEP, size * 0.12)
      }
    }
  }
  /** A network socket. */
  const rj45 = (x: number, y: number, w: number, h: number, body = CAGE, up = true) => {
    rect(x, y, w, h, body, STEEL, 1)
    rect(x + w * 0.16, y + h * 0.2, w * 0.68, h * 0.62, '#101014', DEEP)
    rect(x + w * 0.32, up ? y + h * 0.08 : y + h * 0.8, w * 0.36, h * 0.14, '#101014', DEEP)
    for (let i = 0; i < 6; i += 1) {
      rect(
        x + w * (0.24 + i * 0.09),
        up ? y + h * 0.66 : y + h * 0.24,
        w * 0.035,
        h * 0.14,
        '#c9a850',
        [1, 0.3, 0.3],
      )
    }
    rect(x + w * 0.05, up ? y + h * 0.05 : y + h * 0.83, w * 0.14, h * 0.12, GREEN, LIT)
    rect(x + w * 0.81, up ? y + h * 0.05 : y + h * 0.83, w * 0.14, h * 0.12, GREEN, LIT)
  }
  /** A metal cage for a fast network cable. */
  const cage = (x: number, y: number, w: number, h: number, flip = false) => {
    rect(x, y, w, h, CAGE, STEEL, 1)
    rect(x + 3, y + 3, w - 6, h - 6, '#0d0d10', DEEP)
    rect(x + (flip ? w * 0.5 : 6), y + h * 0.5, w * 0.42, h * 0.3, '#303036', [0, 0.5, 0.35])
    rect(x + 6, y + 5, w - 12, 2.5, '#5c5f63', [1, 0.4, 0.3])
  }

  return { color: color.canvas, surface: surface.canvas, areas, area, rect, disc, grid, rj45, cage }
}
export type Pen = ReturnType<typeof makePen>

export function drawSheets(system: System) {
  const pen = makePen()
  if (system === 'nvl72') drawNvl72(pen)
  else drawCatalina(pen)
  drawShared(pen)
  const { color, surface, areas } = pen
  return { color, surface, areas }
}

/** The panels that only an NVL72 rack has. */
function drawNvl72({ area, rect, disc, grid, rj45, cage }: Pen) {
  // The front of a compute tray.
  area('trayFront', 0, 0, 2048, 188, 2048 / 1322, (W, H) => {
    rect(-4, -4, W + 8, H + 8, GOLD, BRASS)
    const bay = (x: number, w: number) => {
      rect(x, 3, w, H - 8, '#a39573', [1, 0.42, 0.42], 2)
      rect(x, 3, w, 2.5, '#cbb98f', [1, 0.3, 0.66])
    }
    bay(3, 402)
    bay(409, 500)
    bay(915, 402)
    const side = (x: number, isLeft: boolean) => {
      grid(x + 20, 8, 6, 9, 9.2, 6.6)
      grid(x + 80, 48, 34, 1, 9.2, 5)
      grid(x + 144, 5, 30, 1, 8, 4.6)
      grid(x + 80, 60, 5, 1, 9.2, 5.4)
      grid(x + (isLeft ? 266 : 312), 8, isLeft ? 13 : 9, 6, 9.2, 6.8)
      if (isLeft) {
        grid(x + 370, 62, 3, 5, 9.2, 6.8)
      } else {
        grid(x + 270, 74, 13, 4, 9.2, 6.8)
      }
      rj45(x + 78, 13, 58, 38)
      disc(x + 146, 41, 5, '#d9d9d4', [1, 0.25, 0.6])
      disc(x + 165, 41, 5, '#d9d9d4', [1, 0.25, 0.6])
      cage(x + 184, 16, 62, 34)
      cage(x + 249, 16, 62, 34, true)
      cage(x + (isLeft ? 50 : 46), 80, 78, 36)
      cage(x + (isLeft ? 188 : 184), 80, 78, 36, true)
      if (isLeft) rj45(x + 312, 78, 56, 38, '#2a2a2e')
    }
    side(0, true)
    side(908, false)
    rect(420, 10, 392, 106, '#6f6247', [1, 0.5, 0.3])
    for (let i = 0; i < 8; i += 1) {
      const x = 423 + i * 47.4 + (i > 3 ? 4 : 0)
      rect(x, 13, 31, 100, GOLD, [1, 0.34, 0.62], 2)
      rect(x + 2, 78, 27, 1.5, '#5f5439', [1, 0.5, 0.4])
      disc(x + 8, 68, 1.7, '#3b3424', DEEP)
      disc(x + 20, 68, 1.7, '#3b3424', DEEP)
      disc(x + 15, 94, 3.4, '#8a7a56', [1, 0.4, 0.45])
      disc(x + 8, 62, 1.5, GREEN, LIT)
      for (let j = 0; j < 7; j += 1) {
        rect(x + 33, 16 + j * 14, 9, 10, HOLE, DEEP, 1.5)
      }
    }
    for (const x of [818, 850, 880]) {
      disc(x, 26, 6.5, '#514730', [1, 0.4, 0.42], 1.8)
      disc(x, 26, 2.2, x === 850 ? GREEN : '#d9cfae', x === 850 ? LIT : BRASS)
    }
    rect(810, 38, 52, 68, '#d7d8d8', [1, 0.35, 0.6], 2)
    rj45(814, 42, 44, 32)
    rect(818, 80, 36, 8, '#17171b', DEEP)
    rect(818, 91, 36, 9, '#17171b', DEEP)
    rect(870, 44, 20, 8, '#d7d8d8', STEEL, 2)
    rect(873, 46, 14, 4, '#111', DEEP)
    disc(880, 62, 4, '#d8d8d8', STEEL)
    disc(880, 74, 4, '#d8d8d8', STEEL)
    rect(868, 88, 24, 16, '#d7d8d8', STEEL, 2)
    rect(872, 92, 16, 8, '#111', DEEP)
    rect(902, 42, 7, 64, '#0d0d0f', [0, 0.5, 0.8], 2)
  })

  // The front of a switch tray.
  area('switchFront', 0, 200, 2048, 188, 2048 / 520, (W, H) => {
    rect(-2, -2, W + 4, H + 4, GOLD, BRASS)
    rect(0, 0, W, 2, '#cbb98f', [1, 0.3, 0.66])
    rect(4, 4, W - 8, 21, '#8d8063', [1, 0.45, 0.42])
    grid(6, 5.5, 162, 6, 3.14, 1.75)
    for (const [x, n] of [[118, 14], [186, 18], [268, 17], [334, 17]]) {
      rect(x - 1.5, 4.5, n * 3 + 2, 21, '#a39573', [1, 0.4, 0.5])
      grid(x, 6, n, 6, 3, 2.3)
    }
    rect(44, 29, 16, 8, CAGE, STEEL, 0.5)
    rect(46, 31, 12, 3.4, '#111', DEEP)
    for (const x of [65, 89, 113, 136, 159]) {
      rj45(x, 27.5, 19, 14.5, '#3a3a40')
    }
    for (let i = 0; i < 4; i += 1) {
      disc(366, 31 + i * 3, 0.8, GREEN, LIT)
    }
    disc(377, 32, 1.5, '#e8e0c4', BRASS)
    disc(391, 32, 2.6, '#514730', [1, 0.4, 0.4], 0.8)
    disc(391, 32, 1.1, GREEN, LIT)
    disc(409, 32, 2.6, '#1d1a12', DEEP)
    for (let i = 0; i < 4; i += 1) {
      disc(430 + i * 4, 32, 0.9, GREEN, LIT)
    }
    rect(464, 40, 28, 2.4, '#0d0d0f', [0, 0.5, 0.8], 0.6)
    rect(250, 42, 12, 5, '#111', DEEP, 1)
  })

  // The front of a power shelf.
  area('shelfFront', 0, 400, 2048, 176, 2048 / 1992, (W) => {
    rect(-4, -4, W + 8, 190, '#1b1b1d', [0, 0.5, 0.5])
    rect(0, 0, W, 3, '#3a3a3d', [0, 0.4, 0.7])
    rect(112, 6, 84, 160, '#0e0e10', [0, 0.6, 0.35])
    rj45(136, 50, 46, 62)
    disc(170, 136, 8, '#c7635a', [0, 0.4, 0.7])
    rect(146, 128, 5, 14, '#000', DEEP)
    for (let i = 0; i < 6; i += 1) {
      const x = 200 + i * 278
      rect(x, 4, 200, 163, '#121214', [0, 0.55, 0.42], 3)
      disc(x + 148, 88, 74, '#3f4247', [1, 0.4, 0.3])
      disc(x + 148, 88, 62, '#0a0a0b', [0, 0.7, 0.2])
      for (let b = 0; b < 7; b += 1) {
        const a = b / 7 * 6.283
        disc(x + 148 + Math.cos(a) * 40, 88 + Math.sin(a) * 40, 15, '#24262a', [0, 0.5, 0.3])
      }
      disc(x + 148, 88, 26, '#2c2f33', [0, 0.4, 0.4])
      for (let gx = 0; gx <= 200; gx += 15.4) {
        rect(x + gx - 2, 4, 4, 163, '#1e1f22', [0, 0.42, 0.7])
      }
      for (let gy = 0; gy <= 163; gy += 15.4) {
        rect(x, 4 + gy - 2, 200, 4, '#1e1f22', [0, 0.42, 0.7])
      }
      rect(x + 4, 13, 13, 11, '#9be37e', LIT, 1)
      rect(x + 4, 46, 13, 11, '#9be37e', LIT, 1)
      rect(x + 212, 0, 52, 172, '#262629', [0, 0.38, 0.85], 4)
      rect(x + 200, 0, 12, 172, '#0c0c0d', DEEP)
    }
  })

  // The front of a management switch.
  area('managementFront', 0, 588, 2048, 200, 2048 / 1908, (W, H) => {
    rect(-4, -4, W + 8, H + 8, GOLD, BRASS)
    grid(24, 10, 98, 2, 17.6, 13)
    for (let b = 0; b < 3; b += 1) {
      const x = 28 + b * 516
      rect(x, 46, 504, 112, '#c6c8ca', [1, 0.32, 0.6], 2)
      for (let j = 0; j < 2; j += 1) {
        for (let i = 0; i < 8; i += 1) {
          rj45(x + 9 + i * 61.5, 51 + j * 54, 55, 47, '#dfe1e2', j === 0)
        }
      }
    }
    rect(1578, 48, 170, 108, '#c6c8ca', STEEL, 2)
    for (const [x, y] of [[1582, 52], [1666, 52], [1582, 118], [1666, 118]]) {
      rect(x, y, 80, 36, '#0f0f12', DEEP)
    }
    for (let i = 0; i < 4; i += 1) {
      disc(1770, 80 + i * 22, 6, '#a9e894', LIT)
      disc(1594 + i * 18, 36, 5, '#d8c99c', BRASS)
    }
    rect(1812, 30, 70, 140, '#d5d7d8', STEEL, 2)
    rj45(1818, 36, 58, 44)
    rect(1822, 90, 50, 16, '#222', DEEP)
    rj45(1818, 116, 58, 44, '#d5d7d8', false)
  })

  // The rear of a tray, with four NVLink connectors.
  area('trayRear', 0, 800, 2048, 188, 2048 / 454, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#a9acb0', [1, 0.42, 0.5])
    grid(14, 4, 88, 2, 5, 3.2)
    grid(14, 34, 88, 1, 5, 3.2)
    for (const x of [70, 164, 290, 384]) {
      rect(x - 30, 3, 60, 37, '#1a1a1d', [0, 0.5, 0.62], 2)
      disc(x - 17, 9, 4.5, '#303034', [1, 0.4, 0.7])
      disc(x + 17, 9, 4.5, '#303034', [1, 0.4, 0.7])
      rect(x - 26, 16, 52, 21, '#0c0c0e', [0, 0.6, 0.35], 1)
      for (let j = 0; j < 4; j += 1) {
        for (let i = 0; i < 16; i += 1) {
          rect(x - 23 + i * 3, 18.5 + j * 4.6, 1.4, 2.6, '#b5924b', [1, 0.3, 0.6])
        }
      }
    }
    rect(213, 0, 28, H, '#1b1b1e', [0, 0.5, 0.7], 1)
    rect(219, 8, 6, 26, '#c08a4b', [1, 0.3, 0.3])
    rect(229, 8, 6, 26, '#c08a4b', [1, 0.3, 0.3])
  })

  // The rear of a cable cartridge.
  area('cartridge', 1960, 1000, 80, 1000, 1, (W, H) => {
    rect(0, 0, W, H, '#121214', [0, 0.5, 0.3])
    for (let i = 0; i < 27; i += 1) {
      const y = 4 + i * 36.9
      rect(5, y, 33, 28, '#e8e3d3', [0, 0.4, 0.7], 2)
      rect(43, y, 33, 28, '#e8e3d3', [0, 0.4, 0.7], 2)
      for (let j = 0; j < 4; j += 1) {
        rect(8, y + 4 + j * 6, 27, 1.5, '#b9b19b', [0, 0.5, 0.5])
        rect(46, y + 4 + j * 6, 27, 1.5, '#b9b19b', [0, 0.5, 0.5])
      }
    }
  })
}

/** Blank panels, circuit boards and chips, the same in every rack. */
function drawShared({ area, rect, disc }: Pen) {
  // A blank panel.
  area('blankFront', 0, 1000, 1024, 90, 2, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#1a1a1b', [0, 0.55, 0.5])
    rect(0, 0, W, 1, '#38383a', [0, 0.4, 0.7])
    rect(40, H - 8, 120, 2, '#000', DEEP)
    rect(190, H - 8, 60, 2, '#000', DEEP)
    rect(330, H - 8, 130, 2, '#000', DEEP)
  })
  const random = seededRandom(7)

  // A circuit board.
  area('board', 1040, 1000, 500, 500, 1, (W, H) => {
    rect(0, 0, W, H, '#2f5522', [0, 0.45, 0.5])
    for (let i = 0; i < 150; i += 1) {
      const x = random() * W
      const y = random() * H
      const l = 20 + random() * 120
      const across = random() > 0.5
      rect(x, y, across ? l : 1.6, across ? 1.6 : l, '#41702f', [0, 0.4, 0.54])
    }
    for (let i = 0; i < 200; i += 1) {
      const x = random() * W
      const y = random() * H
      const s = 2 + random() * 4
      rect(x, y, s * 1.6, s, random() > 0.4 ? '#15161a' : '#b7a071', [random() > 0.4 ? 0 : 1, 0.35, 0.8])
    }
    for (let i = 0; i < 9; i += 1) {
      const s = 12 + random() * 16
      rect(random() * W, random() * H, s, s, '#17181c', [0, 0.35, 0.85], 2)
    }
  })

  // One compute die: four clusters (GPCs) of 20 streaming multiprocessors (SMs) around the cache.
  area('computeDie', 0, 1100, 500, 420, 1, (W, H) => {
    rect(0, 0, W, H, '#30414f', [1, 0.28, 0.5])
    const cell = (x: number, y: number, w: number, h: number) => {
      rect(x, y, w, h, '#6d8aa0', [1, 0.2, 0.56], 1)
      rect(x + 2, y + 2, w - 4, h * 0.32, '#a98fc0', [1, 0.18, 0.6])
      rect(x + 2, y + h * 0.4, w * 0.42, h * 0.5, '#5fa59b', [1, 0.2, 0.6])
      rect(x + w * 0.52, y + h * 0.4, w * 0.4, h * 0.5, '#c2a878', [1, 0.2, 0.6])
    }
    for (const [gx, gy] of [[16, 12], [262, 12], [16, 246], [262, 246]]) {
      rect(gx, gy, 222, 162, '#22303b', [1, 0.3, 0.42], 3)
      for (let j = 0; j < 4; j += 1) {
        for (let i = 0; i < 5; i += 1) {
          cell(gx + 5 + i * 43, gy + 5 + j * 39, 39, 35)
        }
      }
    }
    rect(16, 182, 468, 56, '#3d5668', [1, 0.22, 0.52], 2)
    for (let i = 0; i < 26; i += 1) {
      rect(20 + i * 17.9, 186, 14, 48, i % 2 ? '#7d97a8' : '#8f86b3', [1, 0.2, 0.58])
    }
  })

  // The top of a memory stack.
  area('memory', 510, 1100, 120, 150, 1, (W, H) => {
    rect(0, 0, W, H, '#1c1e23', [0.3, 0.3, 0.5])
    rect(6, 6, W - 12, H - 12, '#25282f', [0.4, 0.25, 0.54], 2)
  })

  // The Grace CPU.
  area('grace', 640, 1100, 380, 380, 1, (W, H) => {
    rect(0, 0, W, H, '#3a4450', [1, 0.25, 0.5])
    for (let j = 0; j < 9; j += 1) {
      for (let i = 0; i < 8; i += 1) {
        rect(14 + i * 45, 14 + j * 40, 38, 33, i % 2 === j % 2 ? '#7f95ac' : '#8fa9a4', [1, 0.2, 0.57], 1)
        rect(18 + i * 45, 18 + j * 40, 18, 12, '#c2a878', [1, 0.2, 0.6])
      }
    }
  })

  // An NVLink switch chip.
  area('switchDie', 1550, 1000, 400, 400, 1, (W, H) => {
    rect(0, 0, W, H, '#33424c', [1, 0.25, 0.5])
    for (let i = 0; i < 18; i += 1) {
      for (const y of [8, 340]) {
        rect(10 + i * 21.3, y, 17, 52, '#8fa9bd', [1, 0.2, 0.58])
      }
    }
    for (let i = 0; i < 18; i += 1) {
      for (const x of [8, 340]) {
        rect(x, 74 + i * 14.2, 52, 10, '#8fa9bd', [1, 0.2, 0.58])
      }
    }
    rect(74, 74, 252, 252, '#4f6b78', [1, 0.2, 0.54], 4)
    for (let i = 0; i < 12; i += 1) {
      rect(82 + i * 20, 82, 14, 236, i % 2 ? '#6d8aa0' : '#5fa59b', [1, 0.2, 0.58])
    }
  })

  // Two fans.
  area('fan', 1550, 1410, 200, 100, 1, (W, H) => {
    rect(0, 0, W, H, '#0d0d0e', [0, 0.6, 0.4])
    for (const x of [50, 150]) {
      disc(x, 50, 45, '#050505', DEEP)
      for (let b = 0; b < 9; b += 1) {
        const a = b / 9 * 6.283
        disc(x + Math.cos(a) * 27, 50 + Math.sin(a) * 27, 11, '#232326', [0, 0.4, 0.6])
      }
      disc(x, 50, 15, '#2d2d31', [0, 0.35, 0.7])
    }
  })
}
