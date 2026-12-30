// The faces of the machines around the servers: air units, battery backup, switchgear, generators and doors.
import { DEEP, GREEN, HOLE, LIT, STEEL, type Finish, type Pen } from '../../rack3d/drawings'

const PAINTED: Finish = [0.3, 0.45, 0.5]
const PLASTIC: Finish = [0, 0.5, 0.55]
const SCREEN = '#1e6f7a'

export function drawSite({ area, rect, disc }: Pen) {
  // Switchgear: a door for each breaker, with a meter, two lamps and a handle.
  area('switchgear', 0, 1000, 168, 125, 0.6, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#aeb5ba', PAINTED)
    for (let i = 0; i < 4; i += 1) {
      const x = 4 + i * 70
      rect(x, 6, 64, H - 16, '#c3c9cd', PAINTED, 1)
      rect(x + 8, 16, 48, 34, '#2b3034', [0.2, 0.3, 0.6], 2)
      disc(x + 18, 32, 6, '#e8e6df', PAINTED)
      rect(x + 30, 24, 20, 12, SCREEN, LIT, 1)
      disc(x + 14, 62, 3.4, '#e5512c', LIT)
      disc(x + 26, 62, 3.4, GREEN, LIT)
      rect(x + 50, 84, 5, 32, '#4d5459', STEEL)
      for (let j = 0; j < 6; j += 1) rect(x + 10, 150 + j * 6, 40, 3, '#5f676c', DEEP)
    }
  })
  // A UPS: a dark door with a screen and the openings for its air.
  area('ups', 176, 1000, 62, 125, 0.625, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#3a3f44', PAINTED)
    rect(5, 5, W - 10, H - 12, '#4b5157', PAINTED, 2)
    rect(24, 26, 50, 32, SCREEN, LIT, 2)
    for (let i = 0; i < 4; i += 1) disc(32 + i * 11, 68, 2.6, GREEN, LIT)
    for (let j = 0; j < 14; j += 1) rect(12, 86 + j * 7, W - 24, 3.4, '#17191b', DEEP)
  })
  // A battery cabinet: two doors and one lamp.
  area('batteryCabinet', 246, 1000, 62, 125, 0.625, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#5a6067', PAINTED)
    for (const x of [5, 51]) {
      rect(x, 6, 43, H - 14, '#727980', PAINTED, 2)
      for (let j = 0; j < 7; j += 1) {
        rect(x + 6, 16 + j * 5, 31, 2.6, '#2b2f33', DEEP)
        rect(x + 6, 148 + j * 5, 31, 2.6, '#2b2f33', DEEP)
      }
    }
    disc(W / 2, 90, 3, GREEN, LIT)
    rect(44, 96, 4, 24, '#c9cdd0', STEEL)
  })
  // The long side of a generator in its container.
  area('generator', 316, 1000, 312, 125, 0.6, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#c4ccc4', PAINTED)
    rect(10, 16, 150, H - 44, '#4b5257', [0.4, 0.5, 0.4], 2)
    for (let j = 0; j < 18; j += 1) rect(14, 22 + j * 8.4, 142, 4, '#23272a', DEEP)
    for (const x of [180, 290, 400]) {
      rect(x, 22, 100, H - 50, '#b5beb5', PAINTED, 2)
      rect(x + 86, 90, 5, 30, '#5b6065', STEEL)
    }
    rect(414, 40, 60, 40, SCREEN, LIT, 1)
    rect(0, H - 14, W, 16, '#3c4246', DEEP)
  })
  area('fins', 636, 1000, 100, 125, 0.6, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#5f666c', [0.6, 0.5, 0.5])
    for (let i = 0; i < 34; i += 1) rect(i * 5, 6, 2.6, H - 12, '#2c3034', DEEP)
  })
  // The front of an air unit: four doors with one screen. Its width is 366 centimeters.
  area('airUnit', 744, 1000, 164, 125, 164 / 366, (W, H) => {
    rect(-5, -5, W + 10, H + 10, '#c9cdd0', PAINTED)
    for (let i = 0; i < 4; i += 1) {
      rect(5 + i * 90, 6, 85, H - 18, '#dfe2e3', PAINTED, 3)
      rect(82 + i * 90, 118, 4, 34, '#7b8287', STEEL)
    }
    rect(108, 56, 50, 34, '#26292c', PLASTIC, 2)
    rect(112, 60, 42, 26, SCREEN, LIT, 1)
    rect(0, H - 12, W, 14, '#6d7479', DEEP)
  })
  // A floor tile with holes, which lets the cold air up.
  area('grate', 916, 1000, 62, 62, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#8f969a', STEEL)
    for (let i = 0; i < 9; i += 1) for (let j = 0; j < 9; j += 1) rect(3 + i * 6.4, 3 + j * 6.4, 4.4, 4.4, HOLE, DEEP, 1)
  })
  area('dockDoor', 986, 1000, 125, 125, 125 / 160, (W, H) => {
    rect(-3, -3, W + 6, H + 6, '#4a5157', [0.4, 0.5, 0.5])
    rect(14, 14, W - 28, H - 14, '#c9ced1', PAINTED)
    for (let j = 0; j < 8; j += 1) rect(14, 14 + j * 18, W - 28, 2, '#9ba2a7', DEEP)
    rect(14, H - 8, W - 28, 8, '#d9b430', PAINTED)
  })
  // Boxes on a pallet, each with one server.
  area('box', 1119, 1000, 125, 125, 1.25, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#b58c5c', [0, 0.85, 0.5])
    rect(0, 46, W, 8, '#cfb083', [0, 0.6, 0.5])
    rect(12, 14, 26, 18, '#e9e4d6', [0, 0.7, 0.5])
    rect(62, 66, 26, 22, '#8a6842', [0, 0.85, 0.5])
  })
  // The three fans of a condenser, seen from above.
  area('condenser', 1670, 752, 376, 132, 376 / 490, (W, H) => {
    rect(-3, -3, W + 6, H + 6, '#9aa1a6', [0.6, 0.45, 0.5])
    for (let i = 0; i < 3; i += 1) {
      const [x, y] = [82 + i * 163, H / 2]
      disc(x, y, 70, '#0e0f11', DEEP)
      for (let blade = 0; blade < 5; blade += 1) {
        for (let k = 0; k < 8; k += 1) {
          const angle = (blade / 5) * 6.283 + k * 0.09 + i
          disc(x + Math.cos(angle) * (18 + k * 6), y + Math.sin(angle) * (18 + k * 6), 9, '#454c53', [0.3, 0.4, 0.5])
        }
      }
      disc(x, y, 18, '#6a7177', [0.6, 0.35, 0.7])
      disc(x, y, 70, '#c3c8cb', [1, 0.35, 0.8], 4)
      disc(x, y, 44, '#9aa1a8', [1, 0.35, 0.8], 1.5)
    }
  })
  // The glass front of the entrance and the offices: four panes in two rows.
  for (const [name, x, isNight] of [['glassDay', 1670, false], ['glassNight', 1862, true]] as const) {
    area(name, x, 894, 184, 138, 0.46, (W, H) => {
      rect(-5, -5, W + 10, H + 10, isNight ? '#2e2c27' : '#8b949a', PAINTED)
      for (let i = 0; i < 4; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          const isLit = isNight && (i + j) % 3 !== 1
          rect(6 + i * 98.5, 8 + j * 146, 92, 138, isLit ? '#e3b368' : isNight ? '#1b2023' : i % 2 ? '#5f7f90' : '#6b8b9b', isLit ? LIT : [0.2, 0.1, 0.6])
        }
      }
    })
  }
  // The wall of screens in the operations room: a map, bars and lines.
  area('screens', 414, 1946, 506, 98, 1, (W, H) => {
    rect(-2, -2, W + 4, H + 4, '#101214', DEEP)
    for (let i = 0; i < 5; i += 1) {
      const x = 4 + i * 101
      rect(x, 5, 94, H - 10, '#16262c', LIT, 2)
      for (let k = 0; k < 9; k += 1) {
        const high = 12 + ((k * 37 + i * 23) % 48)
        if (i % 2) rect(x + 8 + k * 9, 84 - high, 6, high, k === 6 ? '#e09f3e' : '#4fb3c1', LIT)
        else rect(x + 8, 14 + k * 8, 20 + ((k * 41 + i * 17) % 56), 3.4, k === 3 ? '#e09f3e' : '#7fc6a4', LIT)
      }
    }
  })
}
