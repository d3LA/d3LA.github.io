// One data hall: the raised floor, the air units, the power above the racks, the closed cold aisles and the
// blocks of servers. How many machines there are follows NVIDIA and Vertiv. Where they stand is our own choice.
import type { Geometry, Material } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import { material } from '../../rack3d/parts/materials'
import type { Vec3 } from '../../rack3d/vector'
import { HALL as LOOK } from '../../hall3d/shapes/materials'
import { GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, wallX, wallZ } from '../../center3d/shapes/tools'
import { ALL_RACKS, NETWORK, NETWORK_HEIGHT, RACK, ROW_Z, SERVER, SERVER_Y, STRIP_UNITS, isTurned, numbersTo, rackPlace, unitY } from '../layout'
import { CROSS_X, TRAY_Y, TRAY_Z } from '../racks'
import { AIR_UNIT, AIR_UNITS, BLOCKS, CUT, GROUND, HALL, LINES, airUnitAt, blockZ, powerX, upsAt } from './layout'

/** A floor tile is 60 centimeters wide. */
const TILE = 6
/** Marks on the tap-off boxes that tell the three power lines apart. */
export const LINE_MARKS = ['#b8473f', '#3f6fa8', '#4f8a4c'].map((hex) => material(hex, 0.1, 0.45))
const DARK_FACE = material('#17181b', 0.2, 0.6)
const FRAME = material('#c9cdd0', 0.6, 0.4)

type Box = readonly [x0: number, x1: number, z0: number, z1: number]
/** The walls of a room seen from inside. From outside they let the camera look in. */
export function roomWalls(g: Geometry, [x0, x1, z0, z1]: Box, look: { inside: Material; cap: Material }, height = CUT, edge = 2) {
  wallX(g, x0, 1, z0, z1, GROUND, height, look.inside)
  wallX(g, x1, -1, z0, z1, GROUND, height, look.inside)
  wallZ(g, z0, 1, x0, x1, GROUND, height, look.inside)
  wallZ(g, z1, -1, x0, x1, GROUND, height, look.inside)
  for (const [a, b, c, d] of [[x0 - edge, x0, z0 - edge, z1 + edge], [x1, x1 + edge, z0 - edge, z1 + edge], [x0, x1, z0 - edge, z0], [x0, x1, z1, z1 + edge]]) flat(g, a, b, c, d, height, look.cap)
}
const HALL_BOX: Box = [HALL.x[0], HALL.x[1], HALL.z[0], HALL.z[1]]

export function hallWalls(g: Geometry, shade: Shade) {
  g.part('Hall', () => roomWalls(g, HALL_BOX, LOOKS[shade]))
}

/** The tiles on their posts. In front of the racks they have holes. */
export function raisedFloor(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const [x0, x1, z0, z1] = HALL_BOX
  g.part('Raised floor', () => {
    g.box(x0, x1, -0.5, 0, z0, z1, look.floor, 0)
    for (let x = x0 + TILE - 2; x < x1; x += TILE) flat(g, x - 0.05, x + 0.05, z0, z1, 0.02, look.joint)
    for (let z = z0 + TILE - 4; z < z1; z += TILE) flat(g, x0, x1, z - 0.05, z + 0.05, 0.02, look.joint)
  })
  g.part('Floor tiles with holes', () => {
    const line = (z: number) => {
      for (let i = 0; i < 8; i += 1) flat(g, -24 + i * TILE + 0.1, -18 + i * TILE - 0.1, z - 2.9, z + 2.9, 0.05, GEAR.steel, art.grate)
    }
    for (const block of numbersTo(BLOCKS)) both((s) => line(blockZ(block) + s * 3))
    line(NETWORK.z + RACK.depth / 2 + 4)
  })
}
/** The space under the floor: the ground of the building and the posts. */
export function underFloor(g: Geometry, shade: Shade) {
  const [x0, x1, z0, z1] = HALL_BOX
  g.part('', () => {
    flat(g, x0, x1, z0, z1, GROUND + 0.35, LOOKS[shade].partition)
    for (let x = x0 + TILE - 2; x < x1; x += TILE) {
      for (let z = z0 + TILE - 4; z < z1; z += TILE) wallZ(g, z, 1, x - 0.2, x + 0.2, GROUND, -0.5, GEAR.steel)
    }
  })
}

/** Air units along both walls. They take warm air in at the top and press cold air under the floor. */
export function airUnits(g: Geometry, art: Art) {
  const { half: [deep, wide], height } = AIR_UNIT
  for (const n of numbersTo(AIR_UNITS)) {
    const [x, , z] = airUnitAt(n)
    const face = x < 0 ? 1 : -1
    g.part(`Air unit ${n}`, () => {
      g.box(x - deep, x + deep, 0, height, z - wide, z + wide, GEAR.white, 0.2)
      wallX(g, x + face * (deep + 0.05), face, z - wide + 0.3, z + wide - 0.3, 0.3, height - 0.3, GEAR.white, art.airUnit)
      // The filters behind the opening for the warm air.
      g.box(x - deep + 0.8, x + deep - 0.8, height, height + 0.3, z - wide + 0.8, z + wide - 0.8, GEAR.black, 0)
      for (let k = -8; k <= 8; k += 1) g.box(x - deep + 0.8, x + deep - 0.8, height + 0.3, height + 0.7, z + k * 2 - 0.12, z + k * 2 + 0.12, GEAR.steel, 0)
      // Three fans that hang under the floor.
      for (const k of [-11, 0, 11]) {
        g.cylinder([x, -5.4, z + k], 4, 4.8, 1, GEAR.dark, 16)
        g.box(x - 4.6, x + 4.6, -5.8, -5.4, z + k - 4.6, z + k + 4.6, GEAR.steel, 0)
      }
    })
  }
}

// ---- Power above the racks ----

export const BUS_Y = 29
/** The middle of one busway, seen from the middle of its row toward the aisle. */
export const busZ = (line: number) => 4.4 - line * 2.6
/** The end where the cable from the power room arrives. */
export const BUS_END = -27.4
/** Where the tap-off box of a line hangs over its rack. */
export const tapX = (line: number) => (line - 1) * 1.7
export const FEED_Y = 34
const laneX = (line: number, block: number) => -31 - (line * BLOCKS + block - 1) * 1.15
/** From the battery backup in the power room over the hall to the busway of a block. */
export function feedOf(line: number, block: number): Vec3[] {
  const [middle, , z] = upsAt(line, block)
  // Each block has its own lane, so the cables do not run through each other.
  const x = middle + (block - 2.5) * 1.1
  const lane = laneX(line, block)
  const cross = HALL.z[0] + 4 + (line * BLOCKS + block - 1) * 0.8
  const end = blockZ(block) + ROW_Z - busZ(line)
  return [[x, 21, z], [x, FEED_Y, z], [x, FEED_Y, cross], [lane, FEED_Y, cross], [lane, FEED_Y, end], [BUS_END, FEED_Y, end], [BUS_END, BUS_Y, end]]
}
export function feeders(g: Geometry) {
  LINES.forEach((name, line) => {
    g.part(`Cables of line ${name}`, () => {
      for (const block of numbersTo(BLOCKS)) g.tube(feedOf(line, block), 0.42, GEAR.dark, 1.2, 7, undefined, 3)
    })
  })
  g.part('Cable ladder', () => {
    const [near, far] = [laneX(0, 1) + 1.2, laneX(2, BLOCKS) - 1.2]
    for (const x of [near, far]) g.box(x - 0.1, x + 0.1, FEED_Y - 0.8, FEED_Y - 0.4, HALL.z[0] + 2, ROW_Z + 6, GEAR.tray, 0)
    for (let z = HALL.z[0] + 4; z < ROW_Z + 6; z += 5) g.box(far, near, FEED_Y - 0.8, FEED_Y - 0.6, z - 0.12, z + 0.12, GEAR.tray, 0)
    for (const z of [HALL.z[0] + 2.8, HALL.z[0] + 14]) g.box(far, powerX(2) + 16, FEED_Y - 0.8, FEED_Y - 0.4, z - 0.1, z + 0.1, GEAR.tray, 0)
    for (let x = far + 5; x < powerX(2) + 16; x += 5) g.box(x - 0.12, x + 0.12, FEED_Y - 0.8, FEED_Y - 0.6, HALL.z[0] + 2.8, HALL.z[0] + 14, GEAR.tray, 0)
  })
}

/** Three busways over both rows of a block, with a box for every rack and line. `fine` adds the cables. */
export function busways(g: Geometry, fine: boolean) {
  LINES.forEach((name, line) => {
    g.part(`Busway ${name}`, () => {
      both((s) => {
        const z = s * (ROW_Z - busZ(line))
        g.box(BUS_END, 25, BUS_Y - 0.55, BUS_Y + 0.55, z - 0.42, z + 0.42, LOOK.busway, fine ? 0.08 : 0)
      })
      const end = ROW_Z - busZ(line)
      g.box(BUS_END - 0.42, BUS_END + 0.42, BUS_Y - 0.5, BUS_Y + 0.5, -end, end, LOOK.busway, 0)
      for (const rack of ALL_RACKS) {
        const place = rackPlace(rack)
        const s = place.z < 0 ? -1 : 1
        const [x, z] = [place.x + s * tapX(line), s * (ROW_Z - busZ(line))]
        g.box(x - 0.6, x + 0.6, BUS_Y - 2.2, BUS_Y - 0.55, z - 0.7, z + 0.7, LOOK.tapOff, fine ? 0.06 : 0)
        flat(g, x - 0.6, x + 0.6, z - 0.7, z + 0.7, BUS_Y - 0.5, LINE_MARKS[line])
        wallZ(g, z + s * 0.72, s, x - 0.5, x + 0.5, BUS_Y - 1.1, BUS_Y - 0.7, LINE_MARKS[line])
        if (fine) g.tube([[x, BUS_Y - 2.2, z], [x, RACK.height + 1.2, z], [x, RACK.height + 1.2, place.z + s * 2.6], [x, RACK.height - 0.3, place.z + s * 2.6]], 0.17, LOOK.whip, 0.6, 6, undefined, 3)
      }
    })
  })
  g.part('Hangers', () => {
    for (const x of [-20, 0, 20]) both((s) => g.box(x - 0.1, x + 0.1, BUS_Y + 0.55, BUS_Y + 0.8, s * ROW_Z - 5.6, s * ROW_Z + 2, GEAR.tray, 0))
  })
}

// ---- The closed cold aisle ----

const AISLE_HALF = ROW_Z - RACK.depth / 2
const GLASS_Y = RACK.height + 0.2
const END = RACK.width * 4 + 0.6
/** The frames around the clear panels, with a door at each end. */
export function aisleFrame(g: Geometry) {
  g.part('Closed cold aisle', () => {
    both((s) => {
      g.box(-END, END, GLASS_Y, GLASS_Y + 0.5, s * AISLE_HALF - 0.25, s * AISLE_HALF + 0.25, FRAME, 0)
      both((e) => g.box(s * END - 0.25, s * END + 0.25, 0, GLASS_Y + 0.5, e * AISLE_HALF - 0.3, e * AISLE_HALF + 0.3, FRAME, 0))
      g.box(s * END - 0.25, s * END + 0.25, GLASS_Y - 1.6, GLASS_Y + 0.5, -AISLE_HALF, AISLE_HALF, FRAME, 0)
      g.box(s * END - 0.2, s * END + 0.2, 0, GLASS_Y - 1.6, -0.15, 0.15, FRAME, 0)
      both((e) => g.box(s * END - 0.35, s * END + 0.35, 9, 12.5, e * 0.7 - 0.1, e * 0.7 + 0.1, GEAR.dark, 0))
    })
    for (let x = -24; x <= 24; x += 12) g.box(x - 0.12, x + 0.12, GLASS_Y + 0.1, GLASS_Y + 0.4, -AISLE_HALF, AISLE_HALF, FRAME, 0)
  })
}
/** The clear panels. The page draws them as glass. */
export function aisleGlass(g: Geometry) {
  g.part('Clear panels', () => {
    g.box(-END, END, GLASS_Y + 0.2, GLASS_Y + 0.35, -AISLE_HALF, AISLE_HALF, LOOK.glass, 0)
    both((s) => g.box(s * END - 0.08, s * END + 0.08, 0.2, GLASS_Y, -AISLE_HALF, AISLE_HALF, LOOK.glass, 0))
  })
}

// ---- The other blocks, drawn with fewer parts ----

/** A rack with two servers from both sides. `servers` says which places are taken, from the bottom up. */
function simpleRack(g: Geometry, art: Art, x: number, z: number, s: number, servers: number[]) {
  const [half, deep, top] = [RACK.width / 2 - 0.02, RACK.depth / 2, RACK.height]
  g.box(x - half, x + half, 0.3, top, z - deep, z + deep, LOOK.cabinet, 0)
  const [front, back] = [z - s * (deep + 0.02), z + s * (deep + 0.02)]
  for (const face of [[front, -s], [back, s]]) wallZ(g, face[0], face[1], x - 2.5, x + 2.5, 1, top - 0.6, DARK_FACE)
  for (const level of servers) {
    const [low, high] = [SERVER_Y[level] - SERVER.height / 2, SERVER_Y[level] + SERVER.height / 2]
    wallZ(g, z - s * (deep + 0.04), -s, x - 2.24, x + 2.24, low, high, GEAR.gray, art.bezel)
    wallZ(g, z + s * (deep + 0.04), s, x - 2.24, x + 2.24, low, high, GEAR.gray, art.back)
  }
  for (const unit of STRIP_UNITS) wallZ(g, z + s * (deep + 0.04), s, x - 2.25, x + 2.25, unitY(unit), unitY(unit + 3) - 0.1, GEAR.dark, art.strip)
}

/** A whole block. In the last one a server leaves its place to the network manager. */
export function simpleBlock(g: Geometry, art: Art, isLast: boolean) {
  g.part('Racks', () => {
    for (const rack of ALL_RACKS) {
      const { x, z } = rackPlace(rack)
      simpleRack(g, art, x, z, isTurned(rack) ? -1 : 1, isLast && rack === ALL_RACKS.length ? [0] : [0, 1])
    }
  })
  busways(g, false)
  aisleFrame(g)
  g.part('Cable trays', () => {
    both((s) => {
      flat(g, -24, 24, s * TRAY_Z - 0.9, s * TRAY_Z + 0.9, TRAY_Y + 0.1, GEAR.tray)
      flat(g, -24, 24, s * TRAY_Z - 0.6, s * TRAY_Z + 0.2, TRAY_Y + 0.25, LOOK.aqua)
      flat(g, -24, 24, s * TRAY_Z + 0.3, s * TRAY_Z + 0.6, TRAY_Y + 0.25, LOOK.fiber)
    })
  })
}

/** The tray that joins the rows of the other three blocks with the switches. */
export function spineTray(g: Geometry) {
  g.part('Cable trays', () => {
    const [from, to] = [blockZ(BLOCKS) - TRAY_Z, -TRAY_Z]
    both((s) => g.box(CROSS_X + s * 0.9 - 0.04, CROSS_X + s * 0.9 + 0.04, TRAY_Y, TRAY_Y + 0.3, from, to, LOOK.tray, 0))
    for (let z = from; z < to; z += 3) g.box(CROSS_X - 0.9, CROSS_X + 0.9, TRAY_Y, TRAY_Y + 0.06, z - 0.08, z + 0.08, LOOK.tray, 0)
    for (const [shift, look] of [[-0.45, LOOK.aqua], [0, LOOK.aqua], [0.45, LOOK.fiber]] as const) g.tube([[CROSS_X + shift, TRAY_Y + 0.2, from], [CROSS_X + shift, TRAY_Y + 0.2, to]], 0.14, look, 0, 5)
  })
}

/** Storage beside the switches. NVIDIA leaves it to its partners, so these three racks are our own. */
export const STORAGE_X = [9, 15, 21]
export function storage(g: Geometry, art: Art) {
  g.part('Storage', () => {
    for (const x of STORAGE_X) {
      g.box(x - 2.98, x + 2.98, 0.3, NETWORK_HEIGHT, NETWORK.z - 6, NETWORK.z + 6, LOOK.cabinet, 0)
      wallZ(g, NETWORK.z + 6.02, 1, x - 2.5, x + 2.5, 1, NETWORK_HEIGHT - 0.6, DARK_FACE)
      for (let i = 0; i < 16; i += 1) wallZ(g, NETWORK.z + 6.05, 1, x - 2.41, x + 2.41, 1.6 + i * 1.16, 2.62 + i * 1.16, GEAR.dark, art.shelf)
    }
  })
}
/** The switch racks of the other halls. */
export function simpleNetwork(g: Geometry, art: Art) {
  g.part('Switches', () => {
    for (let n = 0; n < 5; n += 1) {
      const x = -21 + n * RACK.width
      g.box(x - 2.98, x + 2.98, 0.3, NETWORK_HEIGHT, NETWORK.z - 6, NETWORK.z + 6, LOOK.cabinet, 0)
      wallZ(g, NETWORK.z + 6.02, 1, x - 2.5, x + 2.5, 1, NETWORK_HEIGHT - 0.6, DARK_FACE)
      for (let i = 0; i < 18; i += 1) wallZ(g, NETWORK.z + 6.05, 1, x - 2.41, x + 2.41, 1.8 + i, 2.24 + i, GEAR.dark, art[i % 5 === 4 ? 'ethernet' : 'infiniband'])
    }
  })
  storage(g, art)
}
