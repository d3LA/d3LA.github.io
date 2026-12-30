// The city: streets, houses, the roof where the person sits and the roof with the antennas. All of it is invented.
import { seededRandom } from '../../rack3d/drawings'
import type { Area, Geometry, Material } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import { material } from '../../rack3d/parts/materials'
import { CARS, GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, pieces, wallX, wallZ } from '../../center3d/shapes/tools'
import { PHONE, ROOF_EDGE, TABLE, TERRACE } from '../layout'
import { BLOCK, CITY, COLUMNS, HOME, ROWS, STREET, TOWER } from './layout'

/** One picture of a wall shows three floors and is this wide and high. */
const TILE = 12

/** Walls with windows and a flat roof. Windows keep their size on every house. A terrace has a railing in place of the edge in the north. */
function building(g: Geometry, [x0, x1, z0, z1]: [number, number, number, number], height: number, area: Area, look: { wall: Material; roof: Material; edge: Material }, hasTerrace = false) {
  pieces(0, height, TILE, (low, high) => {
    pieces(x0, x1, TILE, (a, b) => {
      wallZ(g, z1, 1, a, b, low, high, look.wall, area)
      wallZ(g, z0, -1, a, b, low, high, look.wall, area)
    })
    pieces(z0, z1, TILE, (a, b) => {
      wallX(g, x1, 1, a, b, low, high, look.wall, area)
      wallX(g, x0, -1, a, b, low, high, look.wall, area)
    })
  })
  flat(g, x0, x1, z0, z1, height, look.roof)
  for (const [a, b, c, d] of [...(hasTerrace ? [] : [[x0, x1, z0, z0 + 0.7]]), [x0, x1, z1 - 0.7, z1], [x0, x0 + 0.7, z0, z1], [x1 - 0.7, x1, z0, z1]]) g.box(a, b, height, height + 1.1, c, d, look.edge, 0)
}

export function city(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const night = shade === 'dark' ? 'Night' : 'Day'
  const random = seededRandom(12)
  const roofs = (shade === 'dark' ? ['#3b3832', '#33312c', '#45413a'] : ['#c9ccc9', '#b7bcbd', '#d6d3ca']).map((hex) => material(hex, 0, 0.8))
  g.part('Streets', () => {
    g.box(CITY.x[0], CITY.x[1], -2, 0.6, CITY.z[0], CITY.z[1], look.road, 0.3)
    for (const x of COLUMNS) for (const z of ROWS) g.box(x - BLOCK - 2, x + BLOCK + 2, 0.5, 0.95, z - BLOCK - 2, z + BLOCK + 2, look.path, 0.1)
  })
  const house = (box: [number, number, number, number], height: number, kind: 'home' | 'office', hasTerrace = false) =>
    building(g, box, height, art[`${kind}${night}`], { wall: look.parapet, roof: roofs[Math.floor(random() * 3)], edge: look.cap }, hasTerrace)
  g.part('City', () => {
    for (const x of COLUMNS) {
      for (const z of ROWS) {
        if ((x === HOME.x && z === HOME.z) || (x === TOWER.x && z === TOWER.z)) continue
        // Tall houses stand in the middle of the city.
        const middle = Math.max(0, 1 - Math.hypot(x + 868, z + 40) / 150)
        const tall = () => 14 + random() * 14 + middle * middle * (30 + random() * 74)
        const kind = () => (random() < 0.35 + middle * 0.5 ? 'office' : 'home')
        const put = (box: [number, number, number, number], height = tall()) => {
          house(box, height, kind())
          const [cx, cz] = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2]
          g.box(cx - 3, cx + 3, height, height + 2.6, cz - 2.4, cz + 2.4, GEAR.gray, 0.1)
          if (random() < 0.5) g.box(cx + 4, cx + 7, height, height + 1.6, cz - 1.5, cz + 1.5, GEAR.white, 0.1)
        }
        const [a, b, c, d] = [x - BLOCK, x + BLOCK, z - BLOCK, z + BLOCK]
        const cut = random()
        if (cut < 0.3) put([a, b, c, d])
        else if (cut < 0.62) {
          put([a, x - 1.5, c, d])
          put([x + 1.5, b, c, d])
        } else {
          put([a, b, c, z - 1.5])
          put([a, x - 1.5, z + 1.5, d])
          put([x + 1.5, b, z + 1.5, d])
        }
      }
    }
    const { x, z, half, height } = HOME
    house([x - half, x + half, z - half, z + half], height, 'home', true)
  })
  g.part('Streets', () => {
    for (let i = 0; i < 150; i += 1) {
      const isAcross = random() < 0.5
      const line = Math.floor(random() * 4)
      const lane = (random() < 0.5 ? -1 : 1) * 3
      const paint = CARS[Math.floor(random() * CARS.length)]
      const [cx, cz] = isAcross
        ? [CITY.x[0] + 8 + random() * 280, ROWS[line] + STREET / 2 + lane]
        : [COLUMNS[line] + STREET / 2 + lane, CITY.z[0] + 8 + random() * 280]
      const [a, b] = isAcross ? [2.3, 1] : [1, 2.3]
      g.box(cx - a, cx + a, 0.9, 1.75, cz - b, cz + b, paint, 0.25)
      g.box(cx - a * 0.55, cx + a * 0.55, 1.7, 2.35, cz - b * 0.55, cz + b * 0.55, GEAR.black, 0.2)
    }
  })
}

/** Antennas on a roof: three directions with two panels each, their radios and a cabinet. */
export function tower(g: Geometry, art: Art, shade: Shade) {
  const { x, z, half, roof, top } = TOWER
  const look = LOOKS[shade]
  g.part('House', () =>
    building(g, [x - half, x + half, z - half, z + half], roof, art[`office${shade === 'dark' ? 'Night' : 'Day'}`], { wall: look.parapet, roof: look.roof, edge: look.cap }),
  )
  g.part('Mast', () => {
    g.cylinder([x, roof, z], 0.55, top - roof, 1, GEAR.steel, 12)
    g.box(x - 2, x + 2, roof, roof + 0.8, z - 2, z + 2, GEAR.gray, 0.1)
    for (const y of [top - 8, top - 3]) {
      for (let i = 0; i < 3; i += 1) {
        const turn = 0.5 + (i * Math.PI * 2) / 3
        g.tube([[x, y, z], [x + Math.cos(turn) * 3.4, y, z + Math.sin(turn) * 3.4]], 0.16, GEAR.steel, 0, 6)
      }
    }
    for (let y = roof + 1; y < top - 9; y += 1.3) g.box(x - 0.9, x + 0.9, y, y + 0.14, z + 0.5, z + 0.72, GEAR.steel, 0)
  })
  g.part('Antennas', () => {
    for (let i = 0; i < 3; i += 1) {
      const turn = 0.5 + (i * Math.PI * 2) / 3
      both((s) => {
        const [px, pz] = [x + Math.cos(turn + s * 0.32) * 3.9, z + Math.sin(turn + s * 0.32) * 3.9]
        const [w, d] = Math.abs(Math.cos(turn)) > 0.7 ? [0.36, 0.8] : [0.8, 0.36]
        g.box(px - w, px + w, top - 9.4, top - 1.6, pz - d, pz + d, GEAR.white, 0.18)
      })
    }
  })
  g.part('Radios', () => {
    for (let i = 0; i < 3; i += 1) {
      const turn = 0.5 + (i * Math.PI * 2) / 3
      const [px, pz] = [x + Math.cos(turn) * 1.5, z + Math.sin(turn) * 1.5]
      g.box(px - 0.6, px + 0.6, top - 13.4, top - 10.4, pz - 0.6, pz + 0.6, GEAR.gray, 0.1)
    }
  })
  g.part('Cabinet', () => {
    g.box(x + 5, x + 10, roof, roof + 5.4, z + 4, z + 7, GEAR.white, 0.12)
    for (const px of [x + 5.4, x + 7.7]) g.box(px, px + 2, roof + 0.6, roof + 4.8, z + 7, z + 7.08, GEAR.gray, 0.02)
    g.tube([[x + 0.8, top - 13, z + 0.8], [x + 0.8, roof + 0.4, z + 0.8], [x + 5, roof + 0.4, z + 5.4]], 0.2, GEAR.black, 0.6, 6)
  })
}

/** The roof terrace of a cafe, at the size of the phone. It shows only when the camera is close. */
export function terrace(g: Geometry, shade: Shade) {
  const [tx, , tz] = TABLE
  const y = TERRACE
  const isDark = shade === 'dark'
  const plank = material(isDark ? '#4a3d2e' : '#b79a74', 0, 0.75)
  const gap = material(isDark ? '#2b241b' : '#84694a', 0, 0.9)
  const seat = material(isDark ? '#54503f' : '#e7e1d2', 0, 0.8)
  const pot = material(isDark ? '#3a3833' : '#8b8f8c', 0, 0.8)
  const cup = material(isDark ? '#8c877b' : '#f5f3ee', 0, 0.35)
  const [half, back] = [18.6, ROOF_EDGE + 0.6]
  g.part('Terrace', () => {
    g.box(tx - half, tx + half, y - 0.4, y, back, tz + 10, gap, 0)
    for (let x = tx - half; x < tx + half - 0.5; x += 1.55) g.box(x + 0.05, x + 1.5, y, y + 0.16, back, tz + 10, plank, 0.03)
    // A railing with glass posts would hide the city, so thin bars carry the hand rail.
    for (let x = tx - half; x <= tx + half + 0.1; x += half / 6) g.box(x - 0.16, x + 0.16, y, y + 9.4, back + 0.3, back + 0.62, GEAR.dark, 0.03)
    for (const up of [3.1, 6.2]) g.box(tx - half, tx + half, y + up, y + up + 0.14, back + 0.38, back + 0.54, GEAR.dark, 0)
    g.box(tx - half - 0.2, tx + half + 0.2, y + 9.3, y + 9.8, back + 0.1, back + 0.85, plank, 0.08)
    // Plants in two pots.
    both((s) => {
      const px = tx + s * 13
      g.box(px - 2.4, px + 2.4, y + 0.1, y + 3.6, back + 1.6, back + 5, pot, 0.2)
      const random = seededRandom(s + 4)
      for (let i = 0; i < 46; i += 1) {
        const [a, r, h] = [random() * 6.283, random() * 2.1, 4 + random() * 4.6]
        const leaf = LOOKS[shade][i % 2 ? 'leaf' : 'leaf2']
        g.tube([[px + Math.cos(a) * r * 0.5, y + 3.4, back + 3.3 + Math.sin(a) * r * 0.5], [px + Math.cos(a) * r, y + h, back + 3.3 + Math.sin(a) * r], [px + Math.cos(a) * r * 1.7, y + h - 0.7, back + 3.3 + Math.sin(a) * r * 1.5]], 0.2, leaf, 0.8, 5, undefined, 3)
      }
    })
  })
  g.part('Chair', () => {
    both((s) => {
      const cx = tx + s * 6.6
      g.box(cx - 2.1, cx + 2.1, y + 4.4, y + 4.8, tz - 2.2, tz + 2.2, seat, 0.15)
      g.box(cx + s * 1.7, cx + s * 2.1, y + 4.8, y + 9, tz - 2.1, tz + 2.1, seat, 0.12)
      for (const [a, b] of [[-1.8, -1.9], [1.8, -1.9], [-1.8, 1.9], [1.8, 1.9]]) g.cylinder([cx + a, y + 0.16, tz + b], 0.15, 4.3, 1, GEAR.dark, 8)
    })
  })
  g.part('Coffee', () => {
    const [px, , pz] = PHONE
    const top = TABLE[1]
    g.cylinder([px + 1.55, top, pz + 0.1], 0.62, 0.07, 1, cup, 28)
    g.cylinder([px + 1.55, top + 0.06, pz + 0.1], 0.36, 0.52, 1, cup, 24)
    g.cylinder([px + 1.55, top + 0.56, pz + 0.1], 0.31, 0.03, 1, material('#3b2415', 0, 0.3), 24)
  })
}
