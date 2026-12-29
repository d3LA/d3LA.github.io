// The panels of Meta's Catalina racks. The tray front follows the drawing in Meta's tray
// specification. The other panels follow the photos in Meta's slides. None carries a logo.
import { CAGE, DEEP, GREEN, HOLE, LIT, STEEL, type Finish, type Pen } from '../drawings'

const GRAY = '#a4a8ad'
const SHEET: Finish = [1, 0.4, 0.5]
const BLACK = '#17181b'
const COATED: Finish = [0.2, 0.42, 0.5]
const BLUE = '#5b8dff'
const TAB = '#8bc53f'
const PLASTIC: Finish = [0, 0.4, 0.7]
const PULL = '#b0287f'

export function drawCatalina(pen: Pen) {
  const { area, rect, disc, grid, rj45, cage } = pen

  // The front of a compute tray, in millimeters.
  area('trayFront', 0, 0, 2048, 188, 2048 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, GRAY, SHEET)
    rect(0, 0, W, 0.9, '#c9ccd0', [1, 0.3, 0.7])
    const card = (x: number) => {
      rect(x, 20, 77, 17.5, '#8d9196', [1, 0.42, 0.62], 0.6)
      grid(x + 5, 22, 9, 3, 4.1, 3.2)
      rect(x + 44, 21.5, 22, 13, CAGE, STEEL, 0.4)
      rect(x + 45.4, 23, 19, 10, '#0c0d10', DEEP)
      grid(x + 68, 22, 2, 3, 4.1, 3)
      rect(x - 2, 33, 3, 5, TAB, PLASTIC)
    }
    // Management module: buttons, lights, USB and a network port.
    rect(21, 2, 89, 16.5, '#979ba0', [1, 0.42, 0.64], 0.5)
    rect(21, 2.5, 6.4, 14.5, TAB, PLASTIC, 0.5)
    disc(31, 10, 2, '#5f6368', STEEL)
    for (const [x, y] of [[37.5, 8], [41, 8], [37.5, 12], [41, 12]]) disc(x, y, 1, GREEN, LIT)
    disc(46, 11.5, 1.9, BLUE, LIT)
    rect(50, 7, 14, 6, CAGE, STEEL, 0.4)
    rect(51.2, 8, 11.6, 4, '#1b3a7a', DEEP)
    rj45(67, 3.6, 18, 13.6, '#d5d7d8')
    disc(93.5, 10, 2.1, '#5f6368', STEEL)
    disc(104.5, 10, 2.1, '#5f6368', STEEL)
    disc(117, 11, 4.6, TAB, PLASTIC)
    disc(117, 11, 2.6, '#6d7176', STEEL)
    card(27)
    // Front board with the leak port, four cluster network ports and the second network card.
    for (const x of [136, 184, 232, 280]) {
      rect(x, 2, 26, 15, '#c9b23f', [1, 0.35, 0.6], 0.4)
      rect(x + 1.4, 3, 23.2, 13.4, '#0c0d10', DEEP)
      rect(x + 5, 6.5, 16, 6.5, '#2f6d2c', [0, 0.45, 0.4], 0.5)
      rect(x + 9, 8.3, 8, 3, '#c7cacd', STEEL)
      disc(x + 31, 15.6, 1.1, GREEN, LIT)
      disc(x + 34.4, 15.6, 1.1, GREEN, LIT)
    }
    disc(139, 27, 1.5, GREEN, LIT)
    disc(139, 33, 1.5, BLUE, LIT)
    rj45(146.5, 23.5, 17.5, 14.5, '#d5d7d8')
    card(188)
    for (const [x, y] of [[129, 7], [129, 27], [175, 29], [293, 28], [315, 7], [315, 26], [316, 34]]) {
      disc(x, y, 2.4, '#8b8f94', STEEL)
      disc(x, y, 0.9, '#3c3f43', DEEP)
    }
    // Four drives behind honeycomb fronts.
    for (let i = 0; i < 4; i += 1) {
      const x = 323.6 + i * 27.9
      rect(x, 2, 27.2, 37, '#b9ae93', SHEET, 0.5)
      for (let row = 0; row < 7; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          disc(x + 12.5 + column * 4.9 + (row % 2) * 2, 5.8 + row * 4.9, 2.05, HOLE, DEEP)
        }
      }
      rect(x + 1, 5, 8.4, 30, PULL, PLASTIC, 1)
      rect(x + 2.7, 8, 5, 6.6, '#c9ccd0', STEEL, 0.4)
      rect(x + 3.4, 18, 3.6, 12, '#5e1244', PLASTIC, 0.6)
      disc(x + 5, 37, 1, GREEN, LIT)
    }
  })

  // The front of a switch tray: 18 cages above, management ports and air holes below.
  area('switchFront', 0, 200, 2048, 188, 2048 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, BLACK, COATED)
    rect(0, 0, W, 0.8, '#3a3c41', [0.2, 0.3, 0.7])
    rect(0, H - 1.2, W, 1.2, '#8d9196', [1, 0.35, 0.7])
    for (let i = 0; i < 18; i += 1) {
      const x = 220 + (-1.86 + i * 0.213 + Math.floor(i / 6) * 0.05) * 100 - 10.2
      rect(x, 4, 20.4, 14.5, '#a9adb1', STEEL, 0.4)
      rect(x + 1, 5, 18.4, 12.5, '#08090b', DEEP)
      rect(x + 4, 13.4, 12.4, 2, '#26282c', PLASTIC)
      disc(x + 10, 20.6, 0.8, GREEN, LIT)
    }
    for (let i = 0; i < 5; i += 1) rj45(42 + i * 20.5, 23.5, 15.5, 12.6, '#c6c9cc')
    grid(156, 24, 33, 4, 3.4, 2.3)
    grid(300, 24, 30, 4, 3.4, 2)
    for (let i = 0; i < 4; i += 1) disc(285 + i * 3.2, 27, 0.9, i === 1 ? BLUE : GREEN, LIT)
    rect(196, 38, 48, 1.6, '#c6c9cc', STEEL, 0.4)
  })

  // The front of a power shelf: six modules, each with a fan.
  area('shelfFront', 0, 400, 2048, 172, 2048 / 524, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#2a2c30', COATED)
    rect(4, 4, 34, H - 8, '#8d9196', SHEET, 0.6)
    rj45(7, 8, 13, 12)
    rj45(22, 8, 13, 12)
    rj45(7, 23, 13, 12)
    for (let i = 0; i < 6; i += 1) {
      const x = 42 + i * 80
      rect(x, 1.5, 77, H - 3, '#a4a8ad', SHEET, 0.8)
      rect(x + 3, 5, 6, H - 12, TAB, PLASTIC, 1.4)
      grid(x + 13, 6, 6, 7, 4.4, 3)
      disc(x + 58, H / 2, 17.4, '#17181b', DEEP)
      disc(x + 58, H / 2, 15.4, '#6c7075', STEEL, 1)
      disc(x + 58, H / 2, 10.6, '#6c7075', STEEL, 1)
      disc(x + 58, H / 2, 5.6, '#3a3c41', PLASTIC)
      rect(x + 41, H / 2 - 0.5, 34, 1, '#6c7075', STEEL)
      rect(x + 57.5, 4, 1, H - 8, '#6c7075', STEEL)
      disc(x + 17, H - 5, 1.7, BLUE, LIT)
    }
  })

  // The front of a battery shelf: six modules with green handles.
  area('batteryFront', 0, 584, 2048, 360, 2048 / 524, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#1d1f22', COATED)
    rect(4, 5, 34, H - 10, '#8d9196', SHEET, 0.6)
    rj45(7, 10, 13, 12)
    rj45(22, 10, 13, 12)
    grid(8, 32, 8, 13, 3.6, 2.2)
    for (let i = 0; i < 6; i += 1) {
      const x = 42 + i * 80
      rect(x, 2, 77, H - 4, '#b1b5b9', SHEET, 1)
      rect(x + 4, 12, 58, H - 22, '#7d8186', [1, 0.5, 0.42], 1)
      grid(x + 6, 14, 16, 19, 3.5, 2.1)
      disc(x + 10, 7, 2, BLUE, LIT)
      rect(x + 16, 4.6, 14, 4.4, '#33363a', PLASTIC, 0.6)
    }
  })

  // The rear of a compute tray, with one NVLink connector for each GPU.
  area('trayRear', 0, 1530, 2048, 188, 2048 / 454, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#a9acb0', [1, 0.42, 0.5])
    grid(14, 4, 88, 2, 5, 3.2)
    grid(14, 34, 88, 1, 5, 3.2)
    for (const x of [70, 164, 290, 384]) {
      const isUsed = x === 384 || x === 164
      rect(x - 30, 3, 60, 37, isUsed ? '#1a1a1d' : '#8d9196', isUsed ? [0, 0.5, 0.62] : SHEET, 2)
      if (!isUsed) {
        for (const at of [-24, 24]) disc(x + at, 21, 2.2, '#5f6368', STEEL)
        continue
      }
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

  // A front-end switch, two units tall, with its cables plugged in.
  area('frontendFront', 0, 1730, 1400, 274, 1400 / 460, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#54585d', SHEET)
    rect(0, 0, W, 1.4, '#8d9196', STEEL)
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 16; i += 1) {
        const x = 12 + i * 26.4
        const y = 6 + row * 26
        cage(x, y, 25, 19)
        // The front-end cables fill the middle, with dark red pull tabs in Meta's photo.
        if (row !== 1 || i < 4 || i > 11) continue
        rect(x + 5, y + 5, 15, 12, PULL, PLASTIC, 1)
      }
    }
    for (let i = 0; i < 32; i += 1) {
      disc(18 + i * 13.2, 28.4, 1.6, BLUE, LIT)
      if (i % 2) disc(18 + i * 13.2, 54.4, 1.2, GREEN, LIT)
    }
    rect(W - 17, 6, 11, H - 12, TAB, PLASTIC, 1.4)
  })

  // The smaller panels.
  area('controllerFront', 1410, 1730, 630, 64, 630 / 460, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#c3c6c9', SHEET)
    for (let i = 0; i < 16; i += 1) rj45(8 + i * 17.4, 4 + (i % 2) * 20, 16, 16, '#e1e3e4')
    rect(306, 6, 70, 32, '#33363a', PLASTIC, 1)
    disc(400, 22, 9, BLUE, LIT)
    disc(428, 22, 4, GREEN, LIT)
    disc(444, 22, 4, GREEN, LIT)
  })
  area('patchFront', 1410, 1804, 630, 64, 630 / 460, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#141518', COATED)
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 24; i += 1) rect(10 + i * 18.5, 5 + row * 20, 14, 14, '#2c62b8', PLASTIC, 1)
    }
  })
  area('managementFront', 1410, 1878, 630, 64, 630 / 460, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#3a3d42', COATED)
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 24; i += 1) rj45(8 + i * 17, 3 + row * 20, 16, 18, '#cfd2d5', row === 0)
    }
    disc(W - 18, H / 2, 4, GREEN, LIT)
  })
  // The touch screen and buttons of a pump unit.
  area('pumpFront', 1410, 1950, 630, 92, 630 / 460, (W, H) => {
    rect(-2, -2, W + 4, H + 4, BLACK, COATED)
    grid(130, 10, 22, 6, 8.6, 5)
    disc(60, 32, 12, '#d9a62e', PLASTIC)
    disc(60, 32, 8, '#c5362e', [0, 0.3, 0.8])
    disc(98, 32, 8, BLUE, LIT)
    rect(336, 9, 92, 48, '#8d9196', STEEL, 2)
    rect(342, 14, 80, 38, '#4c5a66', [0, 0.15, 0.4], 1)
  })
  // The end plate of a heat exchanger, where copper tubes turn around.
  area('coil', 1960, 1000, 80, 520, 1, (W, H) => {
    rect(0, 0, W, H, '#b0a6a0', SHEET)
    for (let row = 0; row < 24; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        const x = 15 + column * 25
        const y = 12 + row * 21.8 + (column % 2) * 10.9
        for (let k = 0; k < 7; k += 1) {
          const lean = (row + column) % 2 ? 1 : -1
          disc(x + lean * (k - 3) * 1.7, y + (k - 3) * 1.7, 4.4, '#b8703c', [1, 0.24, 0.5 + 0.05 * k])
        }
      }
    }
  })
  // A row of thin fins, seen from the side.
  area('fins', 1040, 1504, 500, 20, 1, (W, H) => {
    rect(0, 0, W, H, '#1c3336', COATED)
    for (let i = 0; i < 100; i += 1) rect(i * 5, 0, 1.6, H, '#3f6a6c', [0.6, 0.4, 0.7])
  })
}
