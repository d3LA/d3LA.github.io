// The faces of the machines around the training racks: power boards, air walls, storage, switches and doors.
import { CAGE, DEEP, GREEN, HOLE, LIT, STEEL, type Finish, type Pen } from '../../rack3d/drawings'

const PAINTED: Finish = [0.3, 0.45, 0.5]
const PLASTIC: Finish = [0, 0.5, 0.55]
const PAPER: Finish = [0, 0.9, 0.5]
const SCREEN = '#1e6f7a'
/** Pixels for each millimeter of a whole rack. */
const RACK_SCALE = 0.3

export function drawBuilding({ area, rect, disc }: Pen) {
  // ---- Power ----

  // A switchboard: a door for each breaker, with a meter, two lamps and a handle.
  area('board', 1580, 450, 168, 125, 0.6, (W, H) => {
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
  // The long side of a generator in its container.
  area('generator', 1756, 450, 280, 112, 280 / 520, (W, H) => {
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
  // The panel at the end of a row: one door with a meter and the breakers behind a window.
  area('panel', 1580, 585, 62, 125, 0.625, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#8f979c', PAINTED)
    rect(5, 5, W - 10, H - 12, '#b9c0c4', PAINTED, 2)
    rect(20, 20, 58, 30, SCREEN, LIT, 2)
    for (let i = 0; i < 3; i += 1) disc(34 + i * 14, 60, 3, i ? GREEN : '#e09f3e', LIT)
    rect(18, 74, 62, 84, '#24282b', PLASTIC, 2)
    for (let j = 0; j < 8; j += 1) for (const x of [23, 51]) {
      rect(x, 79 + j * 9.6, 24, 7, '#4d5459', PLASTIC, 1)
      rect(x + 9, 80.5 + j * 9.6, 7, 4, '#d7dbdd', PLASTIC)
    }
    rect(86, 88, 4, 30, '#4d5459', STEEL)
  })
  area('fins', 1650, 585, 100, 125, 0.6, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#5f666c', [0.6, 0.5, 0.5])
    for (let i = 0; i < 34; i += 1) rect(i * 5, 6, 2.6, H - 12, '#2c3034', DEEP)
  })

  // ---- The building from outside ----

  area('dockDoor', 1758, 585, 125, 125, 125 / 160, (W, H) => {
    rect(-3, -3, W + 6, H + 6, '#4a5157', [0.4, 0.5, 0.5])
    rect(14, 14, W - 28, H - 14, '#c9ced1', PAINTED)
    for (let j = 0; j < 8; j += 1) rect(14, 14 + j * 18, W - 28, 2, '#9ba2a7', DEEP)
    rect(14, H - 8, W - 28, 8, '#d9b430', PAINTED)
  })
  for (const [name, x, fill, line] of [['ribsDay', 1580, '#aab3b8', '#8f999f'], ['ribsNight', 1788, '#45423a', '#35332d']] as const) {
    area(name, x, 720, 200, 100, 1, (W, H) => {
      rect(-2, -2, W + 4, H + 4, fill, [0.3, 0.5, 0.5])
      for (let i = 0; i < 25; i += 1) rect(i * 8, 0, 2, H, line, [0.3, 0.6, 0.35])
    })
  }
  for (const [name, x, isNight] of [['glassDay', 1580, false], ['glassNight', 1772, true]] as const) {
    area(name, x, 828, 184, 138, 0.46, (W, H) => {
      rect(-5, -5, W + 10, H + 10, isNight ? '#2e2c27' : '#8b949a', PAINTED)
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) {
        const isLit = isNight && (i + j) % 3 !== 1
        rect(6 + i * 98.5, 8 + j * 146, 92, 138, isLit ? '#e3b368' : isNight ? '#1b2023' : i % 2 ? '#5f7f90' : '#6b8b9b', isLit ? LIT : [0.2, 0.1, 0.6])
      }
    })
  }
  // The wall of screens in the operations room: a map, bars and lines.
  area('screens', 4, 1864, 506, 98, 1, (W, H) => {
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

  // ---- The air ----

  // Slats that open for the air from outside.
  area('slats', 1120, 1130, 200, 200, 0.5, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#8d959a', PAINTED)
    for (let j = 0; j < 16; j += 1) {
      rect(6, 5 + j * 25, W - 12, 13, '#17191b', DEEP)
      rect(6, 15 + j * 25, W - 12, 9, '#c6cccf', STEEL)
    }
  })
  // Filters: folded paper in frames.
  area('filter', 1328, 1130, 200, 200, 0.5, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#8d959a', STEEL)
    for (let i = 0; i < 2; i += 1) for (let j = 0; j < 2; j += 1) {
      const [x, y] = [6 + i * 198, 6 + j * 198]
      rect(x, y, 190, 190, '#e6e3d8', PAPER)
      for (let k = 0; k < 19; k += 1) rect(x + 4 + k * 9.8, y + 3, 4, 184, '#bdb9aa', PAPER)
    }
  })
  // Pipes with nozzles that spray a fine mist.
  area('mist', 1536, 1130, 200, 200, 0.5, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#5d7b88', [0.1, 0.4, 0.5])
    for (let i = 0; i < 420; i += 1) disc((i * 97) % W, (i * 61 + ((i * i) % 17) * 9) % H, 1.6 + (i % 3) * 0.7, i % 4 ? '#8fb3c0' : '#c4dbe3', [0, 0.3, 0.5])
    for (let i = 0; i < 4; i += 1) {
      rect(46 + i * 100, -4, 8, H + 8, '#c3c8cb', STEEL)
      for (let j = 0; j < 5; j += 1) {
        disc(50 + i * 100, 40 + j * 80, 26, '#a9c9d4', [0, 0.3, 0.5])
        disc(50 + i * 100, 40 + j * 80, 15, '#dcebf0', [0, 0.3, 0.5])
        disc(50 + i * 100, 40 + j * 80, 6, '#3b82c4', PLASTIC)
      }
    }
    for (const y of [0, H - 12]) rect(-4, y, W + 8, 14, '#a7adb2', STEEL)
  })
  const wheel = (x: number, y: number, r: number) => {
    disc(x, y, r, '#0e0f11', DEEP)
    for (let blade = 0; blade < 6; blade += 1) for (let k = 0; k < 9; k += 1) {
      const angle = (blade / 6) * 6.283 + k * 0.08
      const far = r * (0.24 + k * 0.075)
      disc(x + Math.cos(angle) * far, y + Math.sin(angle) * far, r * 0.12, '#59626a', [0.3, 0.4, 0.5])
    }
    disc(x, y, r * 0.24, '#7b838a', [0.6, 0.35, 0.7])
    disc(x, y, r, '#c3c8cb', [1, 0.35, 0.8], 6)
    disc(x, y, r * 0.62, '#9aa1a8', [1, 0.35, 0.8], 2.4)
  }
  // Four fans of the wall that presses the air down to the halls.
  area('fanWall', 1744, 1130, 200, 200, 0.5, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#9aa1a6', PAINTED)
    for (const x of [100, 300]) for (const y of [100, 300]) wheel(x, y, 88)
  })
  // One fan that lets the warm air out.
  area('outFan', 1120, 1338, 200, 200, 0.5, (W, H) => {
    rect(-4, -4, W + 8, H + 8, '#b0b6ba', PAINTED)
    wheel(200, 200, 176)
  })

  // ---- Racks that hold no GPUs ----

  /** The front of a whole rack with its frame. `fill` draws what is in it. */
  const rack = (name: string, x: number, fill: (width: number, height: number) => void) =>
    area(name, x, 1338, 180, 684, RACK_SCALE, (W, H) => {
      rect(-6, -6, W + 12, H + 12, '#202124', [0.3, 0.42, 0.5])
      fill(W, H)
    })
  const lamps = (x: number, y: number, count: number, color = GREEN) => {
    for (let i = 0; i < count; i += 1) disc(x + i * 12, y, 3.6, color, LIT)
  }
  // Storage: shelves with rows of flash drives.
  rack('storageRack', 1328, () => {
    rect(32, 26, 536, 74, '#8d959c', PAINTED, 2)
    for (let i = 0; i < 16; i += 1) for (const y of [38, 66]) rect(46 + i * 32, y, 25, 21, CAGE, STEEL, 1)
    for (let shelf = 0; shelf < 14; shelf += 1) {
      const y = 116 + shelf * 150
      rect(32, y, 536, 140, '#5c656c', PAINTED, 2)
      for (let i = 0; i < 24; i += 1) {
        rect(42 + i * 21.6, y + 12, 17, 96, '#2b3035', PLASTIC, 1)
        rect(45 + i * 21.6, y + 90, 11, 12, i % 7 === 3 ? '#e09f3e' : '#57c84d', PLASTIC, 1)
      }
      lamps(48, y + 124, 4)
      rect(430, y + 116, 120, 14, '#30353a', PLASTIC, 2)
    }
  })
  // Ordinary servers: thin sleds, three beside each other.
  rack('serverRack', 1516, () => {
    rect(32, 26, 536, 74, '#8d959c', PAINTED, 2)
    for (let i = 0; i < 16; i += 1) for (const y of [38, 66]) rect(46 + i * 32, y, 25, 21, CAGE, STEEL, 1)
    for (let row = 0; row < 21; row += 1) {
      const y = 112 + row * 101
      if (row === 10) {
        rect(32, y, 536, 92, '#a7adb2', STEEL, 2)
        for (let i = 0; i < 6; i += 1) rect(44 + i * 87, y + 8, 78, 76, '#4a5056', PAINTED, 2)
        continue
      }
      for (let i = 0; i < 3; i += 1) {
        const x = 32 + i * 179
        rect(x, y, 175, 92, '#9aa2a8', PAINTED, 2)
        for (let k = 0; k < 11; k += 1) for (let j = 0; j < 4; j += 1) rect(x + 10 + k * 9, y + 12 + j * 18, 6, 12, HOLE, DEEP, 1)
        rect(x + 118, y + 14, 44, 24, CAGE, STEEL, 1)
        lamps(x + 122, y + 56, 3)
        rect(x + 120, y + 70, 42, 10, '#57c84d', PLASTIC, 2)
      }
    }
  })
  // A large switch: sixteen cards with ports, and fans and power below.
  rack('switchRack', 1704, () => {
    for (const top of [40, 1180]) {
      rect(32, top, 536, 1040, '#30353a', PAINTED, 3)
      for (let card = 0; card < 12; card += 1) {
        const y = top + 14 + card * 62
        rect(42, y, 516, 54, card === 5 || card === 6 ? '#59626a' : '#474e55', PAINTED, 2)
        for (let i = 0; i < 18; i += 1) for (const dy of [7, 30]) {
          rect(78 + i * 25.6, y + dy, 21, 18, CAGE, STEEL, 1)
          if ((i * 5 + card) % 7) rect(81 + i * 25.6, y + dy + 4, 15, 10, i % 3 ? '#4fb3c1' : '#e2b23c', PLASTIC, 1)
        }
        disc(56, y + 18, 4, GREEN, LIT)
        disc(56, y + 36, 4, GREEN, LIT)
      }
      for (let i = 0; i < 6; i += 1) {
        rect(42 + i * 86.5, top + 776, 82, 240, '#6a7177', PAINTED, 2)
        for (let j = 0; j < 12; j += 1) rect(50 + i * 86.5, top + 790 + j * 15, 66, 8, HOLE, DEEP)
        disc(83 + i * 86.5, top + 990, 5, GREEN, LIT)
      }
    }
  })
}
