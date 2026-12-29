// The front panels and surfaces of the hall. They share one large picture with the rack's own
// panels, so the detailed rack and the hall can be drawn together. No logos.
import { CAGE, DEEP, GREEN, HOLE, LIT, STEEL, drawSheets, makePen, seededRandom, type Finish, type Pen } from '../rack3d/drawings'
import type { Art } from '../rack3d/parts/helpers'

const SIZE = 2048
const BLACK: Finish = [0.2, 0.45, 0.5]

/** The rack's drawings on the left and the hall's on the right. */
export function drawHallSheets() {
  const rack = drawSheets('nvl72')
  const pen = makePen()
  drawHall(pen)
  const areas: Art = {}
  for (const [name, [left, top, right, bottom]] of Object.entries(rack.areas)) {
    areas[name] = [left / 2, top, right / 2, bottom]
  }
  for (const [name, [left, top, right, bottom]] of Object.entries(pen.areas)) {
    areas[name] = [0.5 + left / 2, top, 0.5 + right / 2, bottom]
  }
  return { color: join(rack.color, pen.color), surface: join(rack.surface, pen.surface), areas }
}

function join(left: HTMLCanvasElement, right: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE * 2
  canvas.height = SIZE
  const ink = canvas.getContext('2d')
  if (!ink) throw new Error('This browser cannot draw the panels')
  ink.drawImage(left, 0, 0)
  ink.drawImage(right, SIZE, 0)
  // Give the memory of the two halves back at once. Phones have little of it.
  for (const half of [left, right]) half.width = half.height = 0
  return canvas
}

/** Every device and surface of the hall, on one sheet. */
export function drawHall(pen: Pen) {
  const { area, rect, disc, grid } = pen
  const random = seededRandom(11)

  /** A row of cages, most of them with a cable plugged in. */
  const cages = (x: number, y: number, count: number, w: number, h: number, gap: number) => {
    for (let i = 0; i < count; i += 1) {
      const left = x + i * (w + gap)
      rect(left, y, w, h, CAGE, STEEL, 1)
      rect(left + 2, y + 2, w - 4, h - 4, '#0d0d10', DEEP)
      if (random() < 0.86) {
        rect(left + 4, y + 4, w - 8, h - 8, '#4a4d52', [0.7, 0.4, 0.7], 1)
        rect(left + w * 0.3, y + h * 0.32, w * 0.4, h * 0.5, '#5bb6c4', [0, 0.45, 0.8], 2)
      }
      disc(left + w / 2, y - 3, 1.5, GREEN, LIT)
    }
  }

  // A 1U InfiniBand switch: 32 cages for 64 ports.
  area('fabricSwitch', 0, 0, 2048, 206, 2048 / 1024, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#232427', BLACK)
    rect(0, 0, W, 2, '#4a4b4f', [0.4, 0.4, 0.7])
    cages(120, 11, 16, 48, 34, 4)
    cages(120, 58, 16, 48, 34, 4)
    grid(12, 14, 9, 7, 11, 7.5)
    rect(960, 14, 40, 28, CAGE, STEEL, 2)
    rect(966, 19, 28, 18, '#101014', DEEP)
    for (let i = 0; i < 4; i += 1) disc(968 + i * 9, 58, 2.6, GREEN, LIT)
    rect(958, 72, 46, 16, '#3a3b3f', [0.4, 0.4, 0.7], 2)
  })

  // A 2U Ethernet switch: 64 cages.
  area('ethernetSwitch', 0, 214, 2048, 412, 2048 / 1024, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#2b2c30', BLACK)
    rect(0, 0, W, 2, '#55575c', [0.4, 0.4, 0.7])
    for (let row = 0; row < 4; row += 1) cages(100, 12 + row * 49, 16, 50, 36, 4)
    grid(10, 16, 7, 16, 11, 7.5)
    for (let i = 0; i < 5; i += 1) disc(982, 30 + i * 12, 3, GREEN, LIT)
    rect(970, 110, 36, 28, CAGE, STEEL, 2)
  })

  // A 1U switch with 48 copper ports for the management network.
  area('controlSwitch', 0, 634, 2048, 206, 2048 / 1024, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#26272a', BLACK)
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 24; i += 1) {
        const x = 40 + i * 33 + Math.floor(i / 6) * 8
        rect(x, 14 + row * 40, 29, 34, CAGE, STEEL, 1)
        rect(x + 4, 19 + row * 40, 21, 23, '#101014', DEEP)
        if (random() < 0.7) rect(x + 8, 22 + row * 40, 13, 18, '#8a8f96', [0, 0.5, 0.7], 1)
        rect(x + 2, 15 + row * 40, 5, 3, GREEN, LIT)
      }
    }
    cages(884, 16, 2, 46, 32, 6)
    cages(884, 58, 2, 46, 32, 6)
  })

  // A 2U storage server with 24 drives.
  area('storageNode', 0, 848, 2048, 412, 2048 / 1024, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#1c1d1f', BLACK)
    for (let i = 0; i < 24; i += 1) {
      const x = 42 + i * 39.4
      rect(x, 10, 36, 186, '#4b4e53', [0.8, 0.38, 0.6], 2)
      rect(x + 4, 16, 28, 116, '#17181a', DEEP, 2)
      for (let j = 0; j < 9; j += 1) rect(x + 7, 22 + j * 12, 22, 5, '#33363a', [0.6, 0.4, 0.6])
      rect(x + 5, 140, 26, 44, '#8d9298', [1, 0.35, 0.7], 2)
      disc(x + 11, 190, 2.4, random() < 0.6 ? '#66b8ff' : GREEN, LIT)
    }
    rect(4, 8, 32, 190, '#2d2f32', BLACK, 3)
    rect(988, 8, 32, 190, '#2d2f32', BLACK, 3)
    disc(20, 40, 6, GREEN, LIT)
  })

  // A 1U server.
  area('server', 0, 1268, 2048, 206, 2048 / 1024, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#2a2b2e', BLACK)
    for (let i = 0; i < 8; i += 1) {
      const x = 50 + i * 62
      rect(x, 12, 57, 78, '#55585d', [0.9, 0.36, 0.6], 2)
      rect(x + 5, 18, 47, 40, '#141517', DEEP, 2)
      disc(x + 12, 78, 3, GREEN, LIT)
    }
    grid(560, 14, 34, 7, 11, 7.5)
    disc(978, 30, 8, '#66b8ff', LIT, 2.5)
    rect(960, 54, 40, 26, CAGE, STEEL, 2)
  })

  // One fan of a fan wall behind its guard.
  area('wallFan', 0, 1482, 360, 360, 1, (W, H) => {
    rect(0, 0, W, H, '#5d6267', [0.7, 0.45, 0.5])
    rect(8, 8, W - 16, H - 16, '#33373b', [0.6, 0.5, 0.4], 6)
    disc(180, 180, 164, '#0c0d0f', DEEP)
    for (let blade = 0; blade < 7; blade += 1) {
      for (let k = 0; k < 9; k += 1) {
        const angle = (blade / 7) * 6.283 + k * 0.06
        const radius = 52 + k * 11.5
        disc(180 + Math.cos(angle) * radius, 180 + Math.sin(angle) * radius, 17, '#3d434a', [0.3, 0.4, 0.5])
      }
    }
    disc(180, 180, 46, '#50565d', [0.6, 0.35, 0.7])
    for (let ring = 60; ring < 170; ring += 18) disc(180, 180, ring, '#9aa1a8', [1, 0.35, 0.85], 2.4)
    for (const [x, y] of [[24, 24], [336, 24], [24, 336], [336, 336]]) disc(x, y, 6, '#a5abb1', STEEL)
  })

  // The front of a coolant distribution unit.
  area('coolantUnit', 368, 1482, 330, 560, 560 / 220, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#e2e4e5', [0, 0.45, 0.5])
    rect(W / 2 - 0.5, 4, 1, H - 14, '#8b9095', [0, 0.6, 0.3])
    rect(3, 3, W - 6, 1, '#b5babe', [0, 0.6, 0.3])
    rect(3, H - 12, W - 6, 9, '#2a2c2e', BLACK)
    rect(74, 44, 40, 27, '#15181b', [0, 0.3, 0.6], 2)
    rect(77, 47, 34, 21, '#1e6f7a', LIT, 1)
    for (let i = 0; i < 4; i += 1) rect(80, 50 + i * 4.2, 14 + ((i * 7) % 12), 1.6, '#b6f3ee', LIT)
    disc(121, 50, 2.4, GREEN, LIT)
    for (let j = 0; j < 14; j += 1) rect(12, 130 + j * 5, 44, 2.4, '#4d5256', DEEP, 1)
    for (let j = 0; j < 14; j += 1) rect(74, 130 + j * 5, 44, 2.4, '#4d5256', DEEP, 1)
    for (const x of [58, 69]) rect(x, 96, 2.6, 18, '#5b6065', STEEL, 1)
  })

  // The rear door of a support rack.
  area('meshDoor', 706, 1482, 180, 560, 560 / 230, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#1d1e20', BLACK)
    grid(4, 6, 16, 52, 4.1, 2.6)
    rect(W / 2 - 1, 0, 2, H, '#101113', DEEP)
  })

  // Two doors in a wall.
  area('door', 894, 1482, 330, 420, 2, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#6f767c', [0.4, 0.5, 0.5])
    for (const x of [5, W / 2 + 1]) {
      rect(x, 6, W / 2 - 6, H - 6, '#d5d8da', [0, 0.45, 0.6], 1)
      rect(x + 24, 24, 26, 78, '#5e7f8f', [0.1, 0.1, 0.5], 2)
    }
    rect(W / 2 - 9, 112, 4, 22, '#4a4f54', STEEL, 1)
    rect(W / 2 + 5, 112, 4, 22, '#4a4f54', STEEL, 1)
  })

  // Floors and ceiling. The wide margin keeps the joints clean from far away.
  const slab = (name: string, x: number, base: string, joint: string, speck: string, rough: number) => {
    area(`${name} margin`, x, 1482, 270, 270, 1, (W, H) => rect(0, 0, W, H, base, [0, rough, 0.5]))
    area(name, x + 24, 1506, 222, 222, 1, (W, H) => {
      rect(-30, -30, W + 60, H + 60, base, [0, rough, 0.5])
      for (let i = 0; i < 260; i += 1) {
        const size = 1 + random() * 2.4
        rect(random() * W, random() * H, size, size, speck, [0, rough + 0.08, 0.5])
      }
      rect(0, 0, W, 1, joint, [0, 0.8, 0.45])
      rect(0, 0, 1, H, joint, [0, 0.8, 0.45])
    })
  }
  slab('floorLight', 1232, '#a9aeb1', '#8b9195', '#b2b7ba', 0.3)
  slab('floorDark', 1510, '#282723', '#171613', '#2e2d29', 0.34)
  area('ceiling', 1240, 1770, 222, 222, 1, (W, H) => {
    rect(-20, -20, W + 40, H + 40, '#c3c7ca', [0, 0.8, 0.5])
    for (let i = 0; i <= 4; i += 1) {
      rect(i * 55.5 - 1, 0, 2, H, '#8f959a', [0.3, 0.5, 0.7])
      rect(0, i * 55.5 - 1, W, 2, '#8f959a', [0.3, 0.5, 0.7])
    }
  })
  area('returnGrille', 1510, 1770, 222, 222, 1, (W, H) => {
    rect(-20, -20, W + 40, H + 40, '#70767b', [0.5, 0.5, 0.6])
    for (let j = 0; j < 16; j += 1) rect(4, 4 + j * 13.6, W - 8, 8, HOLE, DEEP, 2)
  })
}
