// The data center from outside: walls, roof and condensers, the street side with its dock and the yard with the
// transformers and generators. All sizes are our own, except those of the condensers.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { CARS, GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, pieces, wallX, wallZ } from '../../center3d/shapes/tools'
import { numbersTo } from '../layout'
import { LINE_MARKS } from './hall'
import { AIR_UNITS, BUILDING, CONDENSERS, FRONT_ROOMS, GENERATOR_Z, GRID, GROUND, HALLS, LINES, PLOT, TRANSFORMER_Z, condenserAt, frontRoom, hallX, powerX } from './layout'

const [X0, X1] = BUILDING.x
const [Z0, Z1] = BUILDING.z
const { roof: ROOF } = BUILDING
const DOCKS = [0, 1, 2].map((i) => frontRoom('Receiving').x[0] + 18 + i * 28)

/** The ground around the building with its street side, parking and fence. */
export function ground(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  const [x0, x1] = PLOT.x
  const [z0, z1] = PLOT.z
  g.part('Yard', () => {
    // The ground leaves the building out, because the space under the floor is open there.
    for (const [a, b, c, d] of [[x0, X0, z0, z1], [X1, x1, z0, z1], [X0, X1, z0, Z0], [X0, X1, Z1, z1]]) g.box(a, b, GROUND - 12, GROUND + 0.4, c, d, look.yard, 0)
    g.box(X0, X1, GROUND - 12, GROUND + 0.3, Z0, Z1, look.edge, 0)
    // The edge of the floor, which lies as high as the bed of a truck.
    for (const [z, face] of [[Z0, -1], [Z1, 1]]) wallZ(g, z, face, X0, X1, GROUND, 0, look.edge)
    for (const [x, face] of [[X0, -1], [X1, 1]]) wallX(g, x, face, Z0, Z1, GROUND, 0, look.edge)
    for (const [a, b, c, d] of [[X0, X1, Z0, Z0 + 4], [X0, X1, Z1 - 4, Z1], [X0, X0 + 4, Z0, Z1], [X1 - 4, X1, Z0, Z1]]) flat(g, a, b, c, d, -0.05, look.cap)
    // Lawn, a drive and places for cars.
    flat(g, x0 + 12, X0 - 12, 60, z1 - 12, GROUND + 0.8, look.lawn)
    flat(g, 330, x1 - 12, Z1 + 74, z1 - 12, GROUND + 0.8, look.lawn)
    for (let i = 0; i <= 9; i += 1) flat(g, 340 + i * 26 - 0.6, 340 + i * 26 + 0.6, Z1 + 12, Z1 + 62, GROUND + 0.6, look.line)
    for (const [i, paint] of [[0, 1], [1, 5], [3, 4], [4, 0], [6, 3], [8, 2]] as const) car(g, 353 + i * 26, Z1 + 38, paint)
  })
  g.part('Fence', () => {
    const post = (x: number, z: number) => g.box(x - 0.5, x + 0.5, GROUND, GROUND + 24, z - 0.5, z + 0.5, GEAR.steel, 0)
    const [a, b, c, d] = [x0 + 5, x1 - 5, z0 + 5, z1 - 5]
    for (let x = a; x <= b; x += 35) for (const z of [c, d]) if (z === c || x < 225 || x > 325) post(x, z)
    for (let z = c; z <= d; z += 35) for (const x of [a, b]) if (x === b ? z < 180 || z > 260 : z < 225 || z > 295) post(x, z)
    for (const y of [4, 13, 22]) {
      g.box(a, b, GROUND + y, GROUND + y + 0.5, c - 0.2, c + 0.2, GEAR.steel, 0)
      for (const [from, to] of [[c, 180], [260, d]]) g.box(b - 0.2, b + 0.2, GROUND + y, GROUND + y + 0.5, from, to, GEAR.steel, 0)
      g.box(a - 0.2, a + 0.2, GROUND + y, GROUND + y + 0.5, c, 225, GEAR.steel, 0)
      g.box(a, 225, GROUND + y, GROUND + y + 0.5, d - 0.2, d + 0.2, GEAR.steel, 0)
      g.box(325, b, GROUND + y, GROUND + y + 0.5, d - 0.2, d + 0.2, GEAR.steel, 0)
    }
  })
  g.part('Guard house', () => {
    g.box(x0 + 14, x0 + 44, GROUND, GROUND + 28, 196, 222, look.parapet, 0.6)
    g.box(x0 + 11, x0 + 47, GROUND + 28, GROUND + 30, 193, 225, look.roof, 0.4)
    wallZ(g, 222.1, 1, x0 + 19, x0 + 39, GROUND + 10, GROUND + 22, GEAR.black)
    g.box(x0 + 26, x0 + 28, GROUND, GROUND + 11, 226, 228, GEAR.dark, 0)
    g.box(x0 + 26.4, x0 + 27.6, GROUND + 9, GROUND + 10.4, 227, 292, GEAR.back, 0)
  })
  g.part('Trucks', () => {
    for (const x of [DOCKS[0], DOCKS[2]]) truck(g, x)
  })
}
function car(g: Geometry, x: number, z: number, paint: number) {
  g.box(x - 9, x + 9, GROUND + 3, GROUND + 9, z - 22, z + 22, CARS[paint], 2)
  g.box(x - 7.6, x + 7.6, GROUND + 9, GROUND + 14.4, z - 13, z + 10, GEAR.black, 2)
  for (const s of [-1, 1]) for (const w of [-13, 13]) g.cylinder([x + s * 8 - 1, GROUND + 3.4, z + w], 3.3, 2, 0, GEAR.black, 12)
}
function truck(g: Geometry, x: number) {
  const back = Z1 + 2
  g.box(x - 12.5, x + 12.5, GROUND + 11, GROUND + 38, back, back + 76, GEAR.white, 0.4)
  g.box(x - 11.6, x + 11.6, GROUND + 6, GROUND + 32, back + 80, back + 101, GEAR.supply, 1.6)
  g.box(x - 10, x + 10, GROUND + 18, GROUND + 28, back + 100.4, back + 101.4, GEAR.black, 0.3)
  for (const z of [14, 27, 68, 92]) both((s) => g.cylinder([x + s * 11 - 1.5, GROUND + 5, back + z], 5, 3, 0, GEAR.black, 14))
}

/** Transformers and generators behind one hall, three lines in all. */
export function backup(g: Geometry, art: Art) {
  LINES.forEach((name, line) => {
    const x = powerX(line)
    g.part(`Transformer ${name}`, () => {
      const z = TRANSFORMER_Z
      g.box(x - 13, x + 13, GROUND, GROUND + 2, z - 13, z + 13, GEAR.gray, 0.2)
      g.box(x - 8, x + 8, GROUND + 2, GROUND + 22, z - 7, z + 9, GEAR.tank, 0.5)
      both((s) => g.box(Math.min(x + s * 8, x + s * 11.4), Math.max(x + s * 8, x + s * 11.4), GROUND + 4, GROUND + 20, z - 6, z + 8, GEAR.tank, 0.1, { faces: '+z-z+x-x', area: art.fins }))
      g.box(x - 6, x + 6, GROUND + 4, GROUND + 19, z - 9, z - 7, GEAR.gray, 0.2)
      flat(g, x - 3, x + 3, z - 2, z + 4, GROUND + 22.1, LINE_MARKS[line])
    })
    g.part(`Generator ${name}`, () => {
      const z = GENERATOR_Z
      g.box(x - 13, x + 13, GROUND, GROUND + 7, z - 48, z + 48, GEAR.dark, 0.3)
      g.box(x - 13, x + 13, GROUND + 7, GROUND + 36, z - 47, z + 47, GEAR.white, 0.4, { faces: '+x-x', area: art.generator })
      // The opening for the air of the radiator, and the pipe for the exhaust.
      wallZ(g, z - 47.2, -1, x - 11, x + 11, GROUND + 10, GROUND + 34, GEAR.dark, art.fins)
      wallZ(g, z + 47.2, 1, x - 8, x + 8, GROUND + 9, GROUND + 33, GEAR.gray, art.batteryCabinet)
      g.cylinder([x, GROUND + 36, z + 22], 3.4, 12, 1, GEAR.steel, 14)
      g.box(x - 9, x + 9, GROUND + 36, GROUND + 41, z - 40, z - 14, GEAR.gray, 0.4)
      flat(g, x - 4, x + 4, z - 6, z + 2, GROUND + 36.1, LINE_MARKS[line])
    })
  })
}
/** The place where the cable of the power company ends. */
export function grid(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const { x, z } = GRID
  g.part('Grid connection', () => {
    g.box(x - 26, x + 26, GROUND, GROUND + 34, z - 40, z + 40, look.parapet, 0.4)
    g.box(x - 28, x + 28, GROUND + 34, GROUND + 37, z - 42, z + 42, look.roof, 0.4)
    for (const shift of [-20, 14]) wallX(g, x - 26.1, -1, z + shift - 12, z + shift + 12, GROUND + 1, GROUND + 26, GEAR.gray, art.switchgear)
  })
  // The cables run in a duct along the transformers.
  g.part('Cable duct', () => {
    const lane = TRANSFORMER_Z - 24
    g.box(hallX(1) + powerX(0) - 6, x - 26, GROUND + 0.3, GROUND + 1.4, lane - 3, lane + 3, look.joint, 0)
    for (let hall = 1; hall <= HALLS; hall += 1) for (const line of [0, 1, 2]) g.box(hallX(hall) + powerX(line) - 2, hallX(hall) + powerX(line) + 2, GROUND + 0.3, GROUND + 1.4, lane, TRANSFORMER_Z - 13, look.joint, 0)
  })
}

/** The outer walls and the roof with everything on it. */
export function shell(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const night = shade === 'dark'
  const ribs = art[night ? 'ribsNight' : 'ribsDay']
  const glass = art[night ? 'glassNight' : 'glassDay']
  g.part('Data center', () => {
    for (const [z, face] of [[Z0, -1], [Z1, 1]]) pieces(X0, X1, 100, (a, b) => wallZ(g, z, face, a, b, GROUND, ROOF, look.parapet, ribs))
    for (const [x, face] of [[X0, -1], [X1, 1]]) pieces(Z0, Z1, 100, (a, b) => wallX(g, x, face, a, b, GROUND, ROOF, look.parapet, ribs))
    g.box(X0, X1, ROOF, ROOF + 4, Z0, Z1, look.roof, 0)
    for (const [a, b, c, d] of [[X0, X1, Z0, Z0 + 4], [X0, X1, Z1 - 4, Z1], [X0, X0 + 4, Z0, Z1], [X1 - 4, X1, Z0, Z1]]) g.box(a, b, ROOF, ROOF + 11, c, d, look.parapet, 0.3)
    // Glass in front of the entrance and the operations room.
    for (const { name, x: [x0, x1] } of FRONT_ROOMS) {
      if (name === 'Entrance') pieces(x0, x1, 36, (a, b) => wallZ(g, Z1 + 0.4, 1, a, b, GROUND + 1, GROUND + 44, look.parapet, glass))
      if (name === 'Operations') pieces(x0 + 4, x1 - 4, 36, (a, b) => wallZ(g, Z1 + 0.4, 1, a, b, GROUND + 14, GROUND + 40, look.parapet, glass))
    }
    const { x: [e0, e1] } = frontRoom('Entrance')
    g.box(e0 - 4, e1 + 4, GROUND + 34, GROUND + 37, Z1, Z1 + 34, look.parapet, 0.6)
    for (const x of [e0, e1]) g.cylinder([x, GROUND, Z1 + 30], 1.4, 34, 1, GEAR.steel, 12)
    for (const x of DOCKS) {
      wallZ(g, Z1 + 0.4, 1, x - 13, x + 13, GROUND + 9, GROUND + 38, GEAR.gray, art.dockDoor)
      g.box(x - 15, x + 15, GROUND + 40, GROUND + 42, Z1, Z1 + 16, look.parapet, 0.3)
    }
    // Openings for the air of the power rooms, and their doors to the yard.
    for (let hall = 1; hall <= HALLS; hall += 1) {
      for (const line of [0, 1, 2]) {
        const x = hallX(hall) + powerX(line)
        wallZ(g, Z0 - 0.4, -1, x - 10, x + 4, GROUND + 34, GROUND + 50, GEAR.dark, art.fins)
        wallZ(g, Z0 - 0.4, -1, x + 6, x + 15, GROUND + 8, GROUND + 30, GEAR.gray, art.batteryCabinet)
      }
    }
  })
  g.part('Condensers', () => {
    for (let hall = 1; hall <= HALLS; hall += 1) for (const n of numbersTo(CONDENSERS)) condenser(g, art, condenserAt(hall, n))
  })
  // Two pipes lead to every condenser. An air unit has two condensers, so four pipes.
  g.part('Refrigerant pipes', () => {
    for (let hall = 1; hall <= HALLS; hall += 1) {
      for (const n of numbersTo(AIR_UNITS)) {
        const [, , z] = condenserAt(hall, n)
        both((s) => {
          const x = hallX(hall)
          for (const [shift, paint] of [[-1.6, GEAR.copper], [1.6, GEAR.steel]] as const) g.box(x + (s < 0 ? -58 : 4), x + (s < 0 ? -4 : 58), ROOF + 5, ROOF + 6.4, z + 10 + shift, z + 11.2 + shift, paint, 0)
        })
      }
    }
  })
}
/** A slab with three fans on legs, 4.9 meters long. */
function condenser(g: Geometry, art: Art, [x, y, z]: Vec3) {
  g.box(x - 24.5, x + 24.5, y + 6, y + 12, z - 8, z + 8, GEAR.gray, 0.3, { faces: '+y', area: art.condenser })
  both((s) => both((d) => g.box(x + s * 21 - 0.6, x + s * 21 + 0.6, y - 1, y + 6, z + d * 6 - 0.6, z + d * 6 + 0.6, GEAR.steel, 0)))
}
