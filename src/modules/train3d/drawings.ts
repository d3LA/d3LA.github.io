// The fronts of the devices in a training rack on one picture, after the drawings in Meta’s public
// specifications. All sizes are millimeters. No logos.
import { CAGE, DEEP, GREEN, HOLE, LIT, STEEL, makePen, type Finish } from '../rack3d/drawings'
import { drawBuilding } from './site/pictures'

const PAINTED: Finish = [0.3, 0.45, 0.5]
const PLASTIC: Finish = [0, 0.5, 0.55]
const GRAY = '#8d959c'
const DARK = '#3b4147'
/** Meta marks everything a technician may touch in green. */
const TOUCH = '#57c84d'
const HOLES = 5.2

export function drawTrainSheets() {
  const pen = makePen()
  const { area, rect, disc, grid } = pen
  const lamp = (x: number, y: number) => disc(x, y, 1.5, GREEN, LIT)
  /** A network card in its slot: the port, the vents and the latch. */
  const card = (x: number, y: number) => {
    rect(x, y, 81, 20, '#b3b8bc', STEEL, 1)
    rect(x + 44, y + 4, 24, 12, CAGE, STEEL, 1)
    rect(x + 46, y + 6, 20, 8, HOLE, DEEP)
    grid(x + 5, y + 4, 7, 3, 5, 3.4)
    rect(x + 72, y + 3, 6, 14, TOUCH, PLASTIC, 1)
  }
  /** A flash drive behind its latch. */
  const drive = (x: number, y: number, h: number) => {
    rect(x, y, 25, h, '#24282c', PLASTIC, 1)
    grid(x + 3, y + 4, 4, Math.floor((h - 14) / 5), 5, 3.4)
    rect(x + 3, y + h - 8, 19, 5, TOUCH, PLASTIC, 1)
    lamp(x + 21, y + 3)
  }
  const mesh = (x: number, y: number, w: number, h: number) =>
    grid(x, y, Math.floor(w / HOLES), Math.floor(h / HOLES), HOLES, 3.7)
  const levers = (y: number) => {
    for (const x of [66, 366]) rect(x, y, 105, 6, TOUCH, PLASTIC, 2)
  }

  // A server: the tray with the processors, the tray with the PCIe switches and the tray with the GPUs.
  area('server', 0, 0, 1560, 1116, 1560 / 537, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#30353a', PAINTED)

    rect(4, 3, W - 8, 91, GRAY, PAINTED, 3)
    levers(4)
    mesh(42, 18, 452, 27)
    card(44, 66)
    card(424, 66)
    rect(149, 63, 110, 26, '#aab0b5', STEEL, 1)
    grid(158, 66, 17, 2, 5.2, 3.4)
    for (const x of [158, 236, 247]) disc(x, 82, 3.2, '#5c6268', PAINTED)
    rect(196, 78, 16, 8, HOLE, DEEP)
    for (const x of [168, 176, 184, 222]) lamp(x, 82)
    drive(264, 54, 37)

    rect(4, 99, W - 8, 93, DARK, PAINTED, 3)
    levers(100)
    for (const x of [62, 163, 295, 394]) for (const y of [109, 131]) card(x, y)
    rect(249, 109, 40, 42, '#aab0b5', STEEL, 1)
    rect(259, 126, 20, 8, HOLE, DEEP)
    lamp(262, 117)
    lamp(272, 117)
    for (const x of [40, 158, 276, 394]) for (let i = 0; i < 4; i += 1) drive(x + i * 27, 155, 36)

    rect(4, 197, W - 8, 184, GRAY, PAINTED, 3)
    rect(26, 206, 485, 130, '#24282c', PLASTIC, 2)
    // The coolers of the NVLink switches stand right behind the holes.
    for (let i = 0; i < 4; i += 1) rect(100 + i * 86, 210, 80, 122, '#6d747a', PAINTED)
    mesh(28, 208, 482, 128)
    for (const x of [48, 372]) rect(x, 352, 120, 8, TOUCH, PLASTIC, 3)
    for (const x of [178, 336]) rect(x, 346, 22, 18, TOUCH, PLASTIC, 3)
    mesh(210, 348, 116, 16)
  })

  // The switch at the top of the rack: eight modules side by side with 16 ports in each.
  area('rackSwitch', 0, 1130, 1110, 408, 1110 / 483, (W, H) => {
    rect(-2, -2, W + 4, H + 4, GRAY, PAINTED)
    grid(12, 60, 3, 20, HOLES, 3.6)
    grid(451, 60, 3, 20, HOLES, 3.6)
    for (let i = 0; i < 4; i += 1) lamp(17, 12 + i * 9)
    rect(36, 5, 34, H - 10, '#a7adb2', STEEL, 1)
    grid(41, 12, 4, 9, 6, 4.4)
    pen.rj45(44, 74, 17, 15)
    pen.rj45(44, 94, 17, 15)
    for (let module = 0; module < 8; module += 1) {
      const x = 75 + module * 46
      rect(x, 4, 44, H - 8, '#a7adb2', STEEL, 1)
      rect(x + 1, 6, 4, 24, TOUCH, PLASTIC, 1)
      for (let row = 0; row < 8; row += 1) {
        for (const column of [0, 1]) {
          const [px, py] = [x + 8 + column * 17.5, 10 + row * 19.5 + (row > 3 ? 4 : 0)]
          rect(px, py, 16.5, 17, CAGE, STEEL, 1)
          rect(px + 1.5, py + 2, 13.5, 13, HOLE, DEEP)
        }
        lamp(x + 4, 38 + row * 16)
      }
    }
  })

  // A power shelf: six power supplies and the control module in the middle.
  area('power', 0, 1552, 1074, 92, 2, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#a7adb2', STEEL)
    for (let i = 0; i < 6; i += 1) {
      const x = 14 + i * 74 + (i > 2 ? 66 : 0)
      rect(x, 2, 72, H - 4, '#7f868c', PAINTED, 1)
      grid(x + 4, 6, 8, 7, 5, 3.6)
      rect(x + 47, 10, 7, H - 20, '#2b2f33', PLASTIC, 3)
      rect(x + 58, 12, 9, 22, TOUCH, PLASTIC, 1)
      lamp(x + 62, 7)
    }
    rect(237, 2, 62, H - 4, '#c3c8cb', STEEL, 1)
    pen.rj45(246, 14, 17, 15)
    pen.rj45(268, 14, 17, 15)
    lamp(292, 10)
  })

  // A battery shelf: six batteries. The look of the front is our own.
  area('battery', 0, 1656, 1074, 192, 2, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#a7adb2', STEEL)
    for (let i = 0; i < 6; i += 1) {
      const x = 14 + i * 85.5
      rect(x, 3, 82, H - 6, '#4a5056', PAINTED, 2)
      grid(x + 7, 12, 13, 5, HOLES, 3.6)
      rect(x + 12, 52, 58, 9, '#22262a', PLASTIC, 4)
      rect(x + 30, 72, 22, 8, TOUCH, PLASTIC, 2)
      lamp(x + 72, 76)
    }
  })

  // A fan behind its guard.
  area('fan', 1580, 0, 440, 440, 5, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#9aa0a6', STEEL)
    disc(44, 44, 39, '#17191b', DEEP)
    for (let ring = 0; ring < 7; ring += 1) disc(44, 44, 8 + ring * 5, '#7d848a', STEEL, 1.2)
    disc(44, 44, 9, '#33383d', PLASTIC)
    for (let i = 0; i < 8; i += 1) {
      const [cos, sin] = [Math.cos((i / 8) * 6.2832), Math.sin((i / 8) * 6.2832)]
      for (let along = 10; along < 39; along += 2) rect(44 + cos * along - 1, 44 + sin * along - 1, 2, 2, '#7d848a', STEEL)
    }
    for (const x of [6, 82]) for (const y of [6, 82]) disc(x, y, 3, '#5c6268', STEEL)
  })

  drawBuilding(pen)
  const { color, surface, areas } = pen
  return { color, surface, areas }
}
