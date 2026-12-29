// The fronts, windows and fans of the site on one picture. The devices of the rack and the hall fill the
// top half at half their size, because the camera stays farther away here. No logos.
import { DEEP, GREEN, HOLE, LIT, STEEL, drawSheets, makePen, seededRandom, type Finish } from '../rack3d/drawings'
import { LAYOUTS, RACK_TOP, UNIT } from '../rack3d/layout'
import type { Art } from '../rack3d/parts/helpers'
import { drawHall } from '../hall3d/drawings'
import { DEVICES, unitY, type SupportKind } from '../hall3d/layout'

const SIZE = 2048
const HALF = SIZE / 2
const BLACK: Finish = [0.2, 0.45, 0.5]
const PAINTED: Finish = [0.05, 0.5, 0.5]
const FRONTS: Partial<Record<string, string>> = {
  compute: 'trayFront',
  switch: 'switchFront',
  shelf: 'shelfFront',
  management: 'managementFront',
}

export function drawCenterSheets() {
  const rack = drawSheets('nvl72')
  const hall = makePen()
  drawHall(hall)
  const pen = makePen()
  const areas: Art = {}
  for (const [from, left] of [[rack, 0], [hall, 0.5]] as const) {
    for (const [name, [x0, y0, x1, y1]] of Object.entries(from.areas)) {
      areas[name] = [left + x0 / 2, y0 / 2, left + x1 / 2, y1 / 2]
    }
  }
  for (const sheet of ['color', 'surface'] as const) {
    const ink = pen[sheet].getContext('2d')
    ink?.drawImage(rack[sheet], 0, 0, HALF, HALF)
    ink?.drawImage(hall[sheet], HALF, 0, HALF, HALF)
  }
  /** Puts a finished drawing into the area in progress. Sizes are pixels on the sheet. */
  const paste = (name: string, x: number, y: number, w: number, h: number) => {
    const isHall = name in hall.areas
    const [x0, y0, x1, y1] = (isHall ? hall : rack).areas[name].map((edge) => edge * SIZE)
    for (const sheet of ['color', 'surface'] as const) {
      const from = (isHall ? hall : rack)[sheet]
      pen[sheet].getContext('2d')?.drawImage(from, x0, y0, x1 - x0, y1 - y0, x, y, w, h)
    }
  }
  const { area, rect, disc } = pen
  const random = seededRandom(23)

  // Whole racks, for the units the camera does not visit. 250 pixels are 1 meter.
  const PER_METER = 250
  const high = Math.round(2.3 * PER_METER)
  const top = HALF + 8
  /** Turns a height in the rack, in units of 100 mm, into a row of pixels. */
  const down = (y: number) => top + high - (y / 10) * PER_METER
  const rackArea = (name: string, x: number, width: number, fill: string, draw: (left: number) => void) =>
    area(name, x, top, width, high, 1, (W, H) => {
      rect(-2, -2, W + 4, H + 4, fill, BLACK)
      draw(x)
    })
  rackArea('rackFront', 4, 150, '#2a2a2d', (left) => {
    for (const { kind, y } of LAYOUTS.nvl72.slots) {
      const name = FRONTS[kind]
      const wide = kind === 'shelf' ? 131 : 110
      if (name) paste(name, left + 75 - wide / 2, down(y + 0.43), wide, 0.42 * 25)
    }
    rect(8, high - (RACK_TOP / 10) * PER_METER, 4, 500, '#83888e', STEEL)
    rect(138, high - (RACK_TOP / 10) * PER_METER, 4, 500, '#83888e', STEEL)
  })
  rackArea('rackBack', 162, 150, '#1a1a1c', () => {
    for (let i = 0; i < 4; i += 1) rect(24 + i * 27, 60, 21, 470, i % 2 ? '#70757b' : '#83888e', STEEL, 2)
    for (const [x, fill] of [[10, '#3b82c4'], [133, '#c9504a']] as const) rect(x, 30, 7, 500, fill, STEEL, 2)
    for (let j = 0; j < 9; j += 1) rect(24, 100 + j * 52, 102, 2, '#26272a', DEEP)
  })
  const cabinet = (name: string, x: number, kind: SupportKind) =>
    rackArea(name, x, 200, '#202124', (left) => {
      for (const { art, units, at } of DEVICES[kind]) {
        paste(art, left + 45, down(unitY(at + units)), 110, units * UNIT * 25 - 1)
      }
      const cable = kind === 'leaf' || kind === 'spine' ? '#4fb3c1' : '#5b6370'
      for (const side of [26, 162]) rect(side, 40, 12, 480, cable, [0, 0.5, 0.6], 4)
    })
  cabinet('leafCabinet', 320, 'leaf')
  cabinet('spineCabinet', 528, 'spine')
  cabinet('storageCabinet', 736, 'storage')
  cabinet('switchCabinet', 944, 'ethernet')
  cabinet('serverCabinet', 1152, 'management')

  // Ten meters of the outer wall, by day and with the lights on. One unit is 1/20 meter.
  const facade = (name: string, x: number, isNight: boolean) =>
    area(name, x, HALF + 8, 330, 264, 1.65, (W, H) => {
      rect(-2, -2, W + 4, H + 4, isNight ? '#33322e' : '#7d868d', [0.5, 0.5, 0.5])
      for (let i = 0; i <= 8; i += 1) rect(i * 25 - 0.7, 0, 1.4, H, isNight ? '#262521' : '#69727a', [0.5, 0.6, 0.3])
      rect(0, 44, W, 66, isNight ? '#23221f' : '#4c555c', DEEP)
      for (let i = 0; i < 5; i += 1) {
        const isLit = isNight && random() < 0.8
        const fill = isLit ? ['#c98f45', '#b88445', '#8f6a3c'][i % 3] : isNight ? '#1b2022' : '#5d7f93'
        rect(i * 40 + 2, 47, 36, 60, fill, isLit ? LIT : [0.3, 0.08, 0.6], 0.5)
      }
      rect(0, H - 10, W, 12, isNight ? '#1f1e1b' : '#59626a', PAINTED)
      rect(0, 0, W, 5, isNight ? '#4a473f' : '#a9b1b6', STEEL)
    })
  facade('facadeDay', 1362, false)
  facade('facadeNight', 1700, true)
  // A plain wall of ribbed metal.
  const ribs = (name: string, x: number, fill: string, line: string) =>
    area(name, x, HALF + 282, 200, 160, 1, (W, H) => {
      rect(-2, -2, W + 4, H + 4, fill, [0.35, 0.5, 0.5])
      for (let i = 0; i < 25; i += 1) rect(i * 8, 0, 2, H, line, [0.35, 0.6, 0.35])
      rect(0, 0, W, 4, line, STEEL)
    })
  ribs('ribsDay', 1362, '#8b949a', '#737c83')
  ribs('ribsNight', 1570, '#393731', '#2b2a26')
  // A closed loading door.
  area('dockDoor', 1780, HALF + 282, 160, 160, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#4a5157', [0.4, 0.5, 0.5])
    rect(14, 14, W - 28, H - 14, '#c9ced1', PAINTED)
    for (let j = 0; j < 8; j += 1) rect(14, 14 + j * 18, W - 28, 2, '#9ba2a7', DEEP)
    rect(14, H - 8, W - 28, 8, '#d9b430', PAINTED)
  })

  // Six fans of a dry cooler, seen from above.
  area('coolerFans', 1362, HALF + 452, 312, 208, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#8d9499', [0.6, 0.45, 0.5])
    for (let i = 0; i < 6; i += 1) {
      const [x, y] = [52 + (i % 3) * 104, 52 + Math.floor(i / 3) * 104]
      disc(x, y, 47, '#0e0f11', DEEP)
      for (let blade = 0; blade < 7; blade += 1) {
        for (let k = 0; k < 6; k += 1) {
          const angle = (blade / 7) * 6.283 + k * 0.09 + i
          disc(x + Math.cos(angle) * (14 + k * 5.4), y + Math.sin(angle) * (14 + k * 5.4), 6.5, '#454c53', [0.3, 0.4, 0.5])
        }
      }
      disc(x, y, 13, '#6a7177', [0.6, 0.35, 0.7])
      disc(x, y, 47, '#c3c8cb', [1, 0.35, 0.8], 3)
      disc(x, y, 30, '#9aa1a8', [1, 0.35, 0.8], 1)
    }
  })
  // Cooling fins, for dry coolers and transformers.
  area('fins', 1684, HALF + 452, 200, 208, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#5f666c', [0.6, 0.5, 0.5])
    for (let i = 0; i < 40; i += 1) rect(i * 5, 6, 2.6, H - 12, '#2c3034', DEEP)
    rect(0, H / 2 - 3, W, 6, '#7b8389', STEEL)
  })
  // The long side of a battery container.
  area('battery', 4, HALF + 596, 520, 208, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#dfe2e3', PAINTED)
    for (let i = 0; i < 8; i += 1) {
      rect(6 + i * 64, 10, 60, H - 24, '#d2d6d8', PAINTED, 2)
      rect(14 + i * 64, 22, 44, 70, '#7e868c', [0.4, 0.5, 0.4], 2)
      for (let j = 0; j < 10; j += 1) rect(16 + i * 64, 26 + j * 6.4, 40, 3, '#3a3f43', DEEP)
      rect(60 + i * 64, 120, 3, 26, '#5b6065', STEEL)
      disc(24 + i * 64, 110, 2.6, GREEN, LIT)
    }
    rect(0, H - 10, W, 12, '#4d5459', BLACK)
  })
  // The long side of a generator container.
  area('generator', 534, HALF + 596, 520, 208, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#c4ccc4', PAINTED)
    rect(10, 16, 150, H - 44, '#4b5257', [0.4, 0.5, 0.4], 2)
    for (let j = 0; j < 18; j += 1) rect(14, 22 + j * 8.4, 142, 4, '#23272a', DEEP)
    for (const x of [180, 290, 400]) {
      rect(x, 22, 100, H - 50, '#b5beb5', PAINTED, 2)
      rect(x + 86, 90, 5, 30, '#5b6065', STEEL)
    }
    rect(414, 40, 60, 40, '#23272a', DEEP, 2)
    rect(418, 44, 52, 32, '#1e6f7a', LIT, 1)
    rect(0, H - 14, W, 16, '#3c4246', BLACK)
  })
  // Metal-clad switchgear: one door for each breaker.
  area('switchgear', 1064, HALF + 596, 280, 208, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#aeb5ba', PAINTED)
    for (let i = 0; i < 4; i += 1) {
      const x = 4 + i * 70
      rect(x, 6, 64, H - 16, '#c3c9cd', PAINTED, 1)
      rect(x + 8, 16, 48, 34, '#2b3034', [0.2, 0.3, 0.6], 2)
      disc(x + 18, 32, 6, '#e8e6df', PAINTED)
      rect(x + 30, 24, 20, 12, '#1e6f7a', LIT, 1)
      disc(x + 14, 62, 3.4, '#e5512c', LIT)
      disc(x + 26, 62, 3.4, GREEN, LIT)
      rect(x + 50, 84, 5, 32, '#4d5459', STEEL)
      for (let j = 0; j < 6; j += 1) rect(x + 10, 150 + j * 6, 40, 3, '#5f676c', DEEP)
    }
    rect(0, H - 8, W, 10, '#4d5459', BLACK)
  })
  // A chiller from the side: two long drums and a control panel.
  area('chiller', 1362, HALF + 670, 420, 200, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#3a4147', BLACK)
    for (const y of [20, 108]) {
      rect(8, y, W - 90, 74, '#4f87a0', [0.3, 0.4, 0.6], 34)
      rect(8, y + 12, W - 90, 10, '#76a9bf', [0.3, 0.35, 0.6], 5)
      for (let i = 0; i < 4; i += 1) rect(60 + i * 74, y, 5, 74, '#35606f', STEEL)
    }
    rect(W - 74, 26, 64, 150, '#d9dcde', PAINTED, 3)
    rect(W - 66, 40, 46, 34, '#1e6f7a', LIT, 2)
    disc(W - 30, 92, 4, GREEN, LIT)
  })
  area('hole', 1800, HALF + 670, 60, 60, 1, (W, H) => rect(-2, -2, W + 4, H + 4, HOLE, DEEP))

  // Give the memory of the source pictures back at once. Phones have little of it.
  for (const from of [rack, hall]) from.color.width = from.color.height = from.surface.width = from.surface.height = 0
  Object.assign(areas, pen.areas)
  return { color: pen.color, surface: pen.surface, areas }
}
