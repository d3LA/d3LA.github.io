// What runs above the racks: power, fiber and the liquid pipes of the hot aisles.
import type { Geometry } from '../../rack3d/geometry'
import { both } from '../../rack3d/parts/helpers'
import { MAT } from '../../rack3d/parts/materials'
import type { Vec3 } from '../../rack3d/vector'
import { CDU_X, CORRIDOR_X, HOT_HALF, PLACES, ROW_END, cduZ } from '../layout'
import { HALL } from './materials'

/** The four busways above a row: how far back and how high they hang. */
export const BUSWAYS = [
  { name: 'A', z: -0.6, y: 32.4 },
  { name: 'B', z: -3.4, y: 32.4 },
  { name: 'C', z: -0.6, y: 28.4 },
  { name: 'D', z: -3.4, y: 28.4 },
]
/** The power comes in on the side away from the coolant units. */
export const FEED_X = -ROW_END - 5
export const TRAY = { z: 3.4, y: 30 }
export const CROSS_Y = 36.6
/** The tray that crosses the hot aisle between the two rows of a pod. */
export const CROSS_X = [-47, 47]
export const PIPES = { y: 34, z: 3, radius: 0.85, end: -26 }
/** The pipes that join the three coolant units of a pod, and the ones that lead to the chillers. */
export const HEADER = { x: CDU_X - 6, supplyY: 34, backY: 38 }
export const MAINS = { x: CORRIDOR_X - 3.4, supplyY: 32, backY: 36, radius: 1.3 }

const row = PLACES.filter((place) => place.row === 2)
const gpuX = row.filter(({ kind }) => kind === 'gpu').map(({ x }) => x)
const supportX = row.filter(({ kind }) => kind === 'support').map(({ x }) => x)

/** Four busways above one row. The row's front is toward +z. `feedSide` is where power comes in. */
export function busways(g: Geometry, feedSide: 1 | -1) {
  for (const [i, { name, z, y }] of BUSWAYS.entries()) {
    g.part(`Busway ${name}`, () => {
      g.box(-ROW_END, ROW_END, y - 0.75, y + 0.75, z - 0.6, z + 0.6, HALL.busway, 0.08)
      for (let x = -ROW_END + 15.5; x < ROW_END; x += 31) {
        g.box(x - 0.8, x + 0.8, y - 0.9, y + 0.9, z - 0.72, z + 0.72, HALL.tapOff, 0.06)
      }
      const end = feedSide * ROW_END
      g.box(Math.min(end, end + feedSide * 6), Math.max(end, end + feedSide * 6), y - 1.5, y + 1.5, z - 1.25, z + 1.25, HALL.buswayEnd, 0.15)
    })
    g.part(`Tap-off boxes ${name}`, () => {
      const shift = i % 2 ? 1.35 : -1.35
      for (const x of gpuX) tapOff(g, x + shift, y, z, 2, 0.24)
      supportX.forEach((x, k) => {
        if ((k + i) % 2 === 0) tapOff(g, x + shift, y, z, 1, 0.16)
      })
    })
  }
}

/** A box on the busway with its breakers, and the cables down to the rack. */
function tapOff(g: Geometry, x: number, y: number, z: number, cables: number, radius: number) {
  g.box(x - 0.95, x + 0.95, y - 2, y - 0.75, z - 0.7, z + 0.7, HALL.tapOff, 0.08)
  for (let k = 0; k < cables; k += 1) {
    const at = x + (k - (cables - 1) / 2) * 0.9
    const back = -5.4 + (y > 30 ? 0.7 : 0)
    g.tube([[at, y - 2, z], [at, y - 2.6, z], [at, 25.4, back], [at, 22.8, back]], radius, HALL.whip, 0.8, 6, undefined, 3)
  }
}

/** The tray for fibers above the front of one row, with a drop to every rack. */
export function cableTray(g: Geometry) {
  const { y, z } = TRAY
  g.part('Fiber tray', () => {
    both((s) => g.box(-ROW_END, ROW_END, y - 0.1, y + 0.75, z + s * 2 - 0.08, z + s * 2 + 0.08, HALL.tray, 0))
    for (let x = -ROW_END + 1; x < ROW_END; x += 3) {
      g.box(x - 0.14, x + 0.14, y - 0.1, y + 0.05, z - 2, z + 2, HALL.tray, 0)
    }
    for (let x = -ROW_END + 7; x < ROW_END; x += 24) {
      both((s) => g.box(x - 0.1, x + 0.1, 23, y, z + s * 2 - 0.1, z + s * 2 + 0.1, HALL.tray, 0))
    }
  })
  g.part('Fibers', () => {
    for (let i = 0; i < 6; i += 1) {
      const at = z - 1.35 + i * 0.54
      const cable = i === 2 || i === 5 ? HALL.fiber : HALL.aqua
      g.tube([[-ROW_END + 3, y + 0.35, at], [ROW_END - 3, y + 0.35, at]], 0.27, cable, 0.1, 7, undefined, 1)
    }
    for (const x of gpuX) drop(g, x + 2.45, 0.24)
    for (const x of supportX) both((s) => drop(g, x + s * 3.05, 0.34))
  })
}

function drop(g: Geometry, x: number, radius: number) {
  const { y, z } = TRAY
  g.tube([[x, y + 0.3, z - 0.6], [x, y + 0.3, z + 1.5], [x, 22, z + 1.5]], radius, HALL.aqua, 0.8, 7, undefined, 3)
}

/** Links the two rows of one pod, for the core switches. Its middle is the middle of the pod. */
export function crossTray(g: Geometry) {
  g.part('Fiber tray between the rows', () => {
    const reach = HOT_HALF + 6 + TRAY.z
    for (const x of CROSS_X) {
      both((s) => g.box(x + s * 1.6 - 0.08, x + s * 1.6 + 0.08, CROSS_Y, CROSS_Y + 0.8, -reach, reach, HALL.tray, 0))
      for (let z = -reach; z <= reach; z += 3) {
        g.box(x - 1.6, x + 1.6, CROSS_Y, CROSS_Y + 0.12, z - 0.12, z + 0.12, HALL.tray, 0)
      }
      for (const i of [-1, 0, 1]) {
        const at = x + i * 0.8
        const path: Vec3[] = [
          [at, TRAY.y + 0.5, -reach],
          [at, CROSS_Y + 0.45, -reach],
          [at, CROSS_Y + 0.45, reach],
          [at, TRAY.y + 0.5, reach],
        ]
        g.tube(path, 0.34, i ? HALL.aqua : HALL.fiber, 1.4, 7, undefined, 4)
      }
    }
  })
}

/** Supply and return pipes above a hot aisle with two hoses for every GPU rack. */
export function aislePipes(g: Geometry) {
  const { y, z, radius, end } = PIPES
  for (const [name, side, material] of [
    ['Supply pipe, 40 °C', -1, HALL.supply],
    ['Return pipe, 50 °C', 1, HALL.back],
  ] as const) {
    g.part(name, () => {
      g.tube([[end, y, side * z], [HEADER.x, y, side * z]], radius, material, 0.1, 16, undefined, 1)
      g.cylinder([end - 0.35, y, side * z], radius * 1.15, 0.5, 0, HALL.clamp, 16)
      for (let x = end + 6; x < HEADER.x; x += 12) {
        g.cylinder([x, y, side * z], radius * 1.16, 0.45, 0, HALL.clamp, 16)
      }
      for (const x of gpuX) {
        for (const row of [-1, 1]) {
          // The rack behind faces the other way, so its two hoses swap sides.
          const at = x + row * side * 2.14
          g.tube(hosePath(at, side, row), 0.3, HALL.hose, 1.6, 8, undefined, 5)
          g.cylinder([at, 21.6, row * (HOT_HALF + 2.75)], 0.42, 0.5, 1, material, 12)
        }
      }
    })
  }
  g.part('', () => {
    for (let x = end + 2; x < ROW_END; x += 16) {
      g.box(x - 0.2, x + 0.2, y - 1.5, y - 0.9, -HOT_HALF, HOT_HALF, HALL.duct, 0)
    }
  })
}

/** From an aisle pipe over the rack's edge and down to its manifold. `row` is -1 or 1. */
export function hosePath(x: number, side: number, row: number): Vec3[] {
  const { y, z } = PIPES
  const to = row * (HOT_HALF + 2.75)
  return [
    [x, y, side * z],
    [x, y + 2.6, side * z],
    [x, y + 2.6, to],
    [x, 21.6, to],
  ]
}

/** The pipes around the three coolant units of one pod. */
export function unitPipes(g: Geometry) {
  const { x, supplyY, backY } = HEADER
  for (const [name, side, high, material] of [
    ['Supply header, 40 °C', -1, supplyY, HALL.supply],
    ['Return header, 50 °C', 1, backY, HALL.back],
  ] as const) {
    g.part(name, () => {
      const ends = [1, 2, 3].map((n) => cduZ(n) - cduZ(2) + side * 2.6)
      g.tube([[x, high, Math.min(...ends)], [x, high, Math.max(...ends, PIPES.z)]], 0.85, material, 0.1, 14, undefined, 1)
      if (high !== PIPES.y) g.tube([[x, high, side * PIPES.z], [x, PIPES.y, side * PIPES.z]], 0.85, material, 0.1, 14, undefined, 1)
      for (const z of ends) {
        g.tube([[x, high, z], [CDU_X - 2, high, z], [CDU_X - 2, 21.8, z]], 0.6, material, 1.4, 12, undefined, 5)
        g.cylinder([CDU_X - 2, 22, z], 0.8, 0.5, 1, HALL.clamp, 14)
        g.cylinder([CDU_X - 2, 27, z], 0.75, 1.1, 1, MAT.steel2, 14)
      }
    })
  }
  for (const [name, side, high, material] of [
    ['Water from the chillers, 37 °C', -1, MAINS.supplyY, HALL.supply],
    ['Water to the chillers, 47 °C', 1, MAINS.backY, HALL.back],
  ] as const) {
    g.part(name, () => {
      for (const n of [1, 2, 3]) {
        const z = cduZ(n) - cduZ(2) + side * 2.6
        g.tube([[MAINS.x, high, z], [CDU_X + 2, high, z], [CDU_X + 2, 21.8, z]], 0.6, material, 1.4, 12, undefined, 5)
        g.cylinder([CDU_X + 2, 22, z], 0.8, 0.5, 1, HALL.clamp, 14)
      }
    })
  }
}

/** The two big pipes along the corridor. They leave through the wall toward the chillers. */
export function mains(g: Geometry, farEnd: number) {
  const start = cduZ(1) - 8
  for (const [name, y, material] of [
    ['Water from the chillers, 37 °C', MAINS.supplyY, HALL.supply],
    ['Water to the chillers, 47 °C', MAINS.backY, HALL.back],
  ] as const) {
    g.part(name, () => {
      g.tube([[MAINS.x, y, start], [MAINS.x, y, farEnd]], MAINS.radius, material, 0.1, 18, undefined, 1)
      for (let z = start + 4; z < farEnd; z += 24) {
        g.cylinder([MAINS.x, y, z], MAINS.radius * 1.14, 0.6, 2, HALL.clamp, 18)
      }
    })
  }
}


/** Where the four feeds of the hall run on their way from the power rooms: one for each busway. */
export const FEEDER = { y: 41, z0: -133 }
export const feederX = (busway: number) => FEED_X - 3 - busway * 2.6

/** Cables from the power rooms behind the far wall to the end of every busway. */
export function feeders(g: Geometry, rows: { z: number; side: 1 | -1 }[]) {
  g.part('Power feeds', () => {
    const last = Math.max(...rows.map(({ z }) => z))
    BUSWAYS.forEach((busway, i) => {
      const x = feederX(i)
      g.box(x - 0.9, x + 0.9, FEEDER.y - 0.5, FEEDER.y + 0.5, FEEDER.z0, last + 6, HALL.busway, 0.1)
      for (const { z, side } of rows) {
        const at = z + side * busway.z
        g.tube([[x, FEEDER.y, at], [x, busway.y, at], [FEED_X, busway.y, at]], 0.5, HALL.whip, 1, 8, undefined, 3)
      }
    })
    for (let z = FEEDER.z0 + 8; z < last; z += 20) {
      g.box(feederX(3) - 1.4, feederX(0) + 1.4, FEEDER.y - 0.9, FEEDER.y - 0.5, z - 0.3, z + 0.3, HALL.tray, 0)
    }
  })
}
