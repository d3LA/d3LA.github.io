// The faces of the devices on one picture, after the pictures in NVIDIA’s user guide for DGX H200 and in its
// SuperPOD design. All sizes are millimeters. No logos.
import { CAGE, DEEP, GREEN, HOLE, LIT, STEEL, makePen, seededRandom, type Finish, type Pen } from '../rack3d/drawings'
import { drawSite } from './site/pictures'

const PAINTED: Finish = [0.3, 0.45, 0.5]
const PLASTIC: Finish = [0, 0.5, 0.55]
const GOLD = '#b3a583'
const BRASS: Finish = [0.8, 0.42, 0.5]
const SHEET = '#c3c7ca'
/** Everything that a hand may touch at the back of this server has this color. */
const TOUCH = '#b9d34a'
const FONT = '-apple-system, "Segoe UI", Roboto, sans-serif'

/** What the person asks on the phone, and what the model writes back. */
export const CHAT_TEXT = {
  question: 'Why does a GPU slow down when it gets hot?',
  answer: 'It lowers its clock speed on purpose. A slower chip makes less heat, so it stays within safe limits.',
}

type Corner = [x: number, y: number]
/** Pixels for each millimeter of the phone. */
const CHAT_SCALE = 454 / 71
const SCREEN: Finish = [0, 0.5, 0.5]
export const CHAT_COLORS = {
  light: { page: '#fbfaf7', text: '#1b1b19', soft: '#77736a', mine: '#0b6e99', other: '#e9e6df', line: '#d8d4ca' },
  dark: { page: '#1e1d1a', text: '#f2ede4', soft: '#a39c8f', mine: '#1f6f8f', other: '#33312c', line: '#4a463e' },
}

export function drawInferSheets() {
  const pen = makePen()
  const { area, rect, disc, grid } = pen
  const ink = pen.color.getContext('2d')
  const lamp = (x: number, y: number, color = GREEN) => disc(x, y, 1.3, color, LIT)
  const screw = (x: number, y: number, size = 5) => {
    disc(x, y, size, TOUCH, PLASTIC)
    disc(x, y, size * 0.62, '#d5d8da', STEEL)
    rect(x - size * 0.4, y - 0.5, size * 0.8, 1, '#5c6268', DEEP)
    rect(x - 0.5, y - size * 0.4, 1, size * 0.8, '#5c6268', DEEP)
  }
  /** Round holes in rows that are half a hole apart. */
  const holes = (x: number, y: number, w: number, h: number, pitch: number, size: number, fill = HOLE) => {
    const rows = Math.floor(h / (pitch * 0.87))
    for (let j = 0; j < rows; j += 1) {
      const shift = j % 2 ? pitch / 2 : 0
      for (let px = x + shift + pitch / 2; px < x + w - pitch * 0.4; px += pitch) disc(px, y + (j + 0.5) * pitch * 0.87, size / 2, fill, DEEP)
    }
  }
  const port = (x: number, y: number, w: number, h: number) => {
    rect(x, y, w, h, CAGE, STEEL, 0.8)
    rect(x + 1.2, y + 1.2, w - 2.4, h - 2.4, HOLE, DEEP)
  }

  // The back of the server: the GPU tray, the motherboard tray and six power supplies.
  area('back', 0, 0, 1250, 993, 1250 / 448, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#6d7378', STEEL)

    rect(1, 1, W - 2, 213, SHEET, STEEL, 2)
    // The light sheet behind the holes, and the coolers of the switches below it.
    rect(12, 8, W - 24, 196, '#1b1d1f', DEEP)
    rect(68, 14, 312, 48, '#d9dcde', PAINTED)
    for (let i = 0; i < 4; i += 1) rect(54 + i * 86, 68, 82, 134, '#5d646a', PAINTED)
    // A mesh of thin bars with holes between them.
    for (let x = 12; x < W - 12; x += 5.4) rect(x, 8, 1.6, 196, SHEET, STEEL)
    for (let y = 8; y < 204; y += 4.7) rect(12, y, W - 24, 1.5, SHEET, STEEL)
    for (const x of [204, 226]) {
      rect(x - 2, 180, 24, 33, SHEET, STEEL, 2)
      screw(x + 10, 188)
    }

    rect(1, 217, W - 2, 90, SHEET, STEEL, 2)
    // Three slots at the left and three at the right. Two of them hold network cards.
    for (const [x, card] of [[9, 1], [284, 1]] as const) {
      rect(x, 221, 140, 64, '#aeb3b7', STEEL, 1)
      for (let slot = 0; slot < 3; slot += 1) {
        const y = 223 + slot * 20.5
        rect(x + 3, y, 10, 17, '#e1e4e6', STEEL, 1)
        rect(x + 14, y, 122, 17, '#c9cdd0', STEEL, 1)
        if (slot === card) {
          for (const px of [x + 41, x + 63]) port(px, y + 3, 21, 11)
          grid(x + 17, y + 3, 4, 2, 5.4, 4)
          grid(x + 88, y + 3, 8, 2, 5.4, 4)
          lamp(x + 38, y + 8)
        } else holes(x + 16, y + 1.5, 118, 14, 3.6, 2.7)
      }
      screw(x + 146, 227, 4.4)
      screw(x + 146, 252, 4.4)
    }
    rect(162, 221, 118, 48, '#b7bcc0', STEEL, 1)
    holes(166, 224, 110, 22, 4.2, 3.2)
    for (const x of [174, 198, 226, 250]) port(x, 250, 24, 13)
    rect(162, 271, 118, 34, SHEET, STEEL, 1)
    pen.rj45(165, 281, 17, 15)
    pen.rj45(186, 281, 17, 15)
    screw(212, 276)
    screw(236, 276)
    disc(212, 290, 2.6, '#9aa0a5', PLASTIC)
    disc(234, 290, 2.6, TOUCH, PLASTIC)
    disc(244, 290, 2.6, '#d8433a', PLASTIC)
    rect(249, 278, 34, 17, '#141517', PLASTIC, 1)
    for (const x of [55, 76]) port(x, 290, 14, 6)
    rect(104, 288, 22, 11, '#4a57b8', PLASTIC, 3)
    rect(108, 291, 14, 5, '#c9cdd0', STEEL, 1)
    rect(348, 288, 20, 11, '#26282b', PLASTIC, 3)
    for (const x of [6, 130, 300, 376]) holes(x, 288, 42, 14, 4, 3)

    for (let i = 0; i < 6; i += 1) {
      const x = 7 + i * 73.2
      rect(x, 310, 71.5, 44, SHEET, STEEL, 1.5)
      holes(x + 3, 313, 62, 38, 4, 3)
      rect(x + 17, 312, 37, 31, '#1b1d20', PLASTIC, 1.5)
      rect(x + 22, 317, 27, 21, '#2f3236', PLASTIC, 1)
      for (const [px, py] of [[33, 321], [27, 329], [39, 329]]) rect(x + px, py, 5, 2, '#c9cdd0', STEEL)
      rect(x + 12, 345, 46, 6, '#17191b', PLASTIC, 3)
      rect(x + 65, 322, 6, 16, TOUCH, PLASTIC, 1.5)
      lamp(x + 6, 317)
      lamp(x + 6, 324)
    }
  })

  // The cover at the front: a metal foam that lets the air through.
  area('bezel', 1262, 0, 784, 623, 784 / 448, (W, H) => {
    rect(-2, -2, W + 4, H + 4, GOLD, BRASS)
    const random = seededRandom(7)
    for (let i = 0; i < 9000; i += 1) {
      const shade = ['#4a3f2a', '#6b5d40', '#d2c6a4'][Math.floor(random() * 3)]
      disc(3 + random() * (W - 6), 4 + random() * (H - 8), 0.7 + random() * 1.1, shade, BRASS)
    }
    rect(9, 12, 76, H - 24, '#c4b894', BRASS, 13)
  })

  // One fan module: two honeycomb windows and the handle between them.
  area('fan', 1262, 631, 400, 400, 4, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#5a5e63', PAINTED)
    rect(2, 2, W - 4, H - 4, '#44484d', PLASTIC, 5)
    for (const x of [7, 58]) {
      rect(x, 8, 35, 84, '#101113', DEEP, 5)
      for (let j = 0; j < 17; j += 1) {
        for (let i = 0; i < 6; i += 1) disc(x + 3.8 + i * 5.6 + (j % 2 ? 2.8 : 0), 11 + j * 4.9, 2.7, '#71767c', PLASTIC, 0.8)
      }
    }
    rect(44, 2, 12, 96, '#8c7d5a', BRASS, 1)
    rect(44, 12, 12, 74, GOLD, BRASS, 1)
    lamp(94, 6, '#ff6a5a')
  })

  // The strip below the fans: eight flash drives and the console.
  area('drives', 1262, 1040, 784, 80, 784 / 448, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#3a3c3f', PAINTED)
    for (const x of [13, 95, 275, 357]) {
      for (const y of [4, 22]) {
        rect(x, y, 79, 17, '#1b1d1f', PLASTIC, 2)
        for (let i = 0; i < 16; i += 1) rect(x + 7 + i * 4.1, y + 5, 2.6, 7, '#07080a', DEEP)
        lamp(x + 75, y + 3)
      }
    }
    rect(178, 4, 94, 36, '#4a4d51', PAINTED, 2)
    for (const x of [183, 202]) port(x, 24, 15, 7)
    disc(226, 27, 3, '#26282b', PLASTIC)
    rect(240, 21, 21, 12, '#d5d8da', STEEL, 4)
    rect(243, 24, 15, 6, '#3b3f8f', PLASTIC, 1)
  })

  // A power strip that lies in the rack. Its look follows the picture of the rack.
  area('strip', 1670, 631, 376, 111, 376 / 450, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#17191c', PAINTED)
    rect(200, 12, 50, 26, '#4d6f8f', LIT, 2)
    for (const [x, color] of [[22, '#c93a34'], [268, '#46b13c']] as const) {
      for (let i = 0; i < 6; i += 1) {
        const [px, py] = [x + (i % 3) * 54, 44 + Math.floor(i / 3) * 42]
        rect(px, py, 48, 36, color, PLASTIC, 3)
        rect(px + 8, py + 7, 32, 22, '#0f1012', DEEP, 2)
      }
    }
    for (let i = 0; i < 6; i += 1) lamp(212 + (i % 3) * 12, 54 + Math.floor(i / 3) * 12)
  })

  /** A switch with rows of ports. */
  const ports = (columns: number, rows: number, w: number, h: number, pitch: [number, number], from: [number, number]) => {
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < columns; i += 1) port(from[0] + i * pitch[0], from[1] + j * pitch[1], w, h)
  }
  area('infiniband', 1404, 1130, 644, 65, 644 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#24272b', PAINTED)
    ports(16, 2, 22, 15, [24.2, 19], [12, 4])
    for (let i = 0; i < 5; i += 1) lamp(408 + i * 5, 10)
    pen.rj45(410, 20, 15, 13)
  })
  area('ethernet', 1404, 1203, 644, 130, 644 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#2b2f34', PAINTED)
    ports(16, 4, 21, 15, [24.2, 20.5], [12, 5])
    for (let i = 0; i < 6; i += 1) lamp(408 + (i % 3) * 7, 10 + Math.floor(i / 3) * 8)
    pen.rj45(408, 36, 17, 15)
    rect(408, 62, 18, 14, '#3f6fc4', PLASTIC, 1)
  })
  area('watch', 1404, 1341, 644, 65, 644 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#24272b', PAINTED)
    for (let i = 0; i < 48; i += 1) pen.rj45(10 + Math.floor(i / 2) * 14, i % 2 ? 23 : 6, 13, 14)
    ports(2, 2, 22, 14, [26, 18], [360, 5])
    for (let i = 0; i < 3; i += 1) lamp(424, 10 + i * 8)
  })
  area('manager', 1404, 1414, 644, 130, 644 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#3b4147', PAINTED)
    for (let i = 0; i < 12; i += 1) {
      rect(12 + i * 15, 8, 13, 72, '#1b1d20', PLASTIC, 1)
      lamp(18.5 + i * 15, 74)
    }
    for (let j = 0; j < 14; j += 1) for (let i = 0; i < 38; i += 1) rect(198 + i * 5.4, 9 + j * 5, 3.7, 3.5, HOLE, DEEP, 0.5)
    rect(410, 10, 20, 68, '#2a2d31', PLASTIC, 2)
    lamp(420, 18)
  })

  // The phone in both themes: the head of the chat with its messages, and the line at the bottom.
  for (const [shade, { page, text, soft, mine, other, line }] of Object.entries(CHAT_COLORS)) {
    const write = (words: string, at: Corner, x: number, y: number, size: number, color: string, weight = 400) => {
      if (!ink) return
      ink.fillStyle = color
      ink.font = `${weight} ${size * CHAT_SCALE}px ${FONT}`
      ink.fillText(words, at[0] + x * CHAT_SCALE, at[1] + y * CHAT_SCALE)
    }
    const chat = (name: string, at: Corner, height: number, answers: boolean) =>
      area(name, at[0], at[1], 454, height, CHAT_SCALE, (W, H) => {
        rect(-2, -2, W + 4, H + 4, page, SCREEN)
        /** A speech bubble that is as tall as its text. Returns where it ends. */
        const bubble = (words: string, isMine: boolean, top: number) => {
          if (!ink) return top
          ink.font = `400 ${4.4 * CHAT_SCALE}px ${FONT}`
          const lines: string[] = ['']
          for (const word of words.split(' ')) {
            const longer = `${lines[lines.length - 1]} ${word}`.trim()
            if (ink.measureText(longer).width > 47 * CHAT_SCALE) lines.push(word)
            else lines[lines.length - 1] = longer
          }
          const left = isMine ? 13 : 4
          rect(left, top, 54, lines.length * 6 + 5, isMine ? mine : other, SCREEN, 4)
          lines.forEach((words, i) => write(words, at, left + 3.6, top + 7.2 + i * 6, 4.4, isMine ? '#ffffff' : text))
          return top + lines.length * 6 + 5
        }
        write('10:24', at, 6, 7, 3.6, text, 600)
        disc(W / 2, 5.6, 1.7, '#0b0b0c', DEEP)
        rect(W - 14, 4, 8, 3.8, text, SCREEN, 1)
        write('Ask the model', at, 4, 19, 5.4, text, 700)
        rect(0, 23, W, 0.4, line, SCREEN)
        const end = bubble(CHAT_TEXT.question, true, 28)
        if (answers) bubble(CHAT_TEXT.answer, false, end + 5)
      })
    const column = shade === 'light' ? 0 : 1
    chat(`reads ${shade}`, [column * 462, 1130], 90 * CHAT_SCALE, true)
    chat(`asks ${shade}`, [924, 1130 + column * 340], 50 * CHAT_SCALE, false)
    const low: Corner = [1404, 1552 + column * 150]
    area(`types ${shade}`, low[0], low[1], 454, 22 * CHAT_SCALE, CHAT_SCALE, (W, H) => {
      rect(-2, -2, W + 4, H + 4, page, SCREEN)
      rect(4, 4, W - 8, 11, line, SCREEN, 5.5)
      rect(4.4, 4.4, W - 8.8, 10.2, page, SCREEN, 5.1)
      write('Type a question', low, 9, 11, 4, soft)
      disc(W - 10, 9.5, 4, mine, SCREEN)
    })
  }

  drawOutside(pen)
  drawSite(pen)
  const { color, surface, areas } = pen
  return { color, surface, areas }
}

/** The walls of the city and the machines in the buildings on the way. Walls are drawn in centimeters. */
function drawOutside({ area, rect, disc, rj45 }: Pen) {
  const wall = (name: string, x: number, isOffice: boolean, isNight: boolean) =>
    area(name, x, 1716, 220, 220, 220 / 1200, (W, H) => {
      const random = seededRandom(isOffice ? 5 : 9)
      rect(-9, -9, W + 18, H + 18, isNight ? (isOffice ? '#2d2c29' : '#39342c') : isOffice ? '#9aa5ab' : '#cdbfa8', [0, 0.75, 0.5])
      const [columns, high, wide] = isOffice ? [6, 270, 172] : [4, 210, 150]
      for (let floor = 0; floor < 3; floor += 1) {
        for (let i = 0; i < columns; i += 1) {
          const [x, y] = [((i + 0.5) * W) / columns - wide / 2, floor * 400 + (isOffice ? 65 : 95)]
          const isLit = isNight && random() < (isOffice ? 0.42 : 0.5)
          const glass = isLit ? ['#f0c27a', '#d99f52', '#f6dba8'][Math.floor(random() * 3)] : isNight ? '#191c1e' : ['#5d7a8a', '#6d8a99', '#516d7c'][Math.floor(random() * 3)]
          rect(x - 9, y - 9, wide + 18, high + 18, isNight ? '#4a463d' : isOffice ? '#7f8b92' : '#efe8da', PAINTED)
          rect(x, y, wide, high, glass, isLit ? LIT : [0.2, 0.12, 0.6])
          rect(x + wide / 2 - 4, y, 8, high, isNight ? '#38352e' : isOffice ? '#7f8b92' : '#efe8da', PAINTED)
        }
        rect(0, floor * 400 - 6, W, 14, isNight ? '#24231f' : isOffice ? '#7c878d' : '#b3a48b', DEEP)
      }
    })
  wall('homeDay', 0, false, false)
  wall('homeNight', 230, false, true)
  wall('officeDay', 460, true, false)
  wall('officeNight', 690, true, true)
  // Ribbed metal, for the buildings with machines.
  for (const [name, x, fill, line] of [['ribsDay', 0, '#aab3b8', '#8f999f'], ['ribsNight', 206, '#45423a', '#35332d']] as const) {
    area(name, x, 1946, 200, 100, 1, (W, H) => {
      rect(-2, -2, W + 4, H + 4, fill, [0.3, 0.5, 0.5])
      for (let i = 0; i < 25; i += 1) rect(i * 8, 0, 2, H, line, [0.3, 0.6, 0.35])
      rect(0, 0, W, 5, line, STEEL)
      rect(0, H - 8, W, 8, line, PAINTED)
    })
  }
  // A large router: line cards with many ports, and fans below.
  area('router', 926, 1800, 440, 232, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#2a2e33', PAINTED)
    for (let j = 0; j < 8; j += 1) {
      const y = 8 + j * 21
      rect(10, y, W - 20, 18, j === 3 || j === 4 ? '#4a5057' : '#353a40', PAINTED, 2)
      rect(12, y + 3, 8, 12, '#c9cdd0', STEEL, 1)
      rect(W - 20, y + 3, 8, 12, '#c9cdd0', STEEL, 1)
      if (j === 3 || j === 4) {
        rj45(40, y + 3, 14, 12)
        rj45(58, y + 3, 14, 12)
        for (let i = 0; i < 5; i += 1) disc(90 + i * 7, y + 9, 1.6, GREEN, LIT)
        continue
      }
      for (let i = 0; i < 18; i += 1) {
        rect(30 + i * 21, y + 3, 17, 7, CAGE, STEEL, 1)
        rect(32 + i * 21, y + 4.5, 13, 4, HOLE, DEEP)
        disc(38 + i * 21, y + 14, 1.4, i % 5 === 2 ? '#e0a040' : GREEN, LIT)
      }
    }
    for (let i = 0; i < 4; i += 1) {
      rect(12 + i * 105, 180, 101, 44, '#1b1d20', PLASTIC, 3)
      for (let j = 0; j < 5; j += 1) for (let k = 0; k < 16; k += 1) disc(18 + i * 105 + k * 6, 186 + j * 8, 2.3, '#4b5157', PLASTIC, 0.7)
    }
  })
  // A panel where fibers end: yellow cords in small sockets.
  area('panel', 1404, 1852, 644, 58, 644 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#3a3e43', PAINTED)
    for (let j = 0; j < 2; j += 1) {
      for (let i = 0; i < 36; i += 1) {
        const x = 12 + i * 11.6 + Math.floor(i / 6) * 1.5
        rect(x, 4 + j * 18, 9, 12, '#2f6fb0', PLASTIC, 1)
        rect(x + 2, 7 + j * 18, 5, 7, '#e2b93b', PLASTIC, 1)
      }
    }
  })
  // The front of a server with drives.
  area('shelf', 1404, 1918, 644, 126, 644 / 440, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#2b2e32', PAINTED)
    for (let i = 0; i < 24; i += 1) {
      rect(20 + i * 16.6, 7, 15, 70, '#3c4147', PAINTED, 1)
      for (let j = 0; j < 7; j += 1) rect(23 + i * 16.6, 14 + j * 6.6, 9, 3, '#0f1113', DEEP)
      disc(27.5 + i * 16.6, 70, 1.5, i % 7 === 3 ? '#e0a040' : GREEN, LIT)
    }
    rect(4, 10, 12, 62, '#43484e', PAINTED, 2)
    disc(10, 22, 2.6, GREEN, LIT)
    rect(W - 16, 10, 12, 62, '#43484e', PAINTED, 2)
  })
}
