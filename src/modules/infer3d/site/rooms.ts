// The rooms around the halls: power rooms at the back, and in front the rooms for fibers, deliveries and people.
// NVIDIA asks for a loading dock, a separate staging room, controlled access and backup power. The rest is ours.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import { material } from '../../rack3d/parts/materials'
import { HALL as LOOK } from '../../hall3d/shapes/materials'
import { GEAR, LOOKS, type Shade } from '../../center3d/shapes/materials'
import { flat, wallX, wallZ } from '../../center3d/shapes/tools'
import { NETWORK, numbersTo } from '../layout'
import { TRAY_Y } from '../racks'
import { LINE_MARKS, roomWalls } from './hall'
import { BLOCKS, BUILDING, CORRIDOR, FRONT, FRONT_ROOMS, GATE, HALLS, LINES, POWER, frontRoom, hallX, powerX, switchgearAt, upsAt } from './layout'

const SEAT = material('#3f4a55', 0, 0.7)
const DESK = material('#d8d2c4', 0, 0.55)
/** The walls of the power rooms are cut lower, so the cabinets can be seen. */
const LOW = 9
const PALLET = material('#a57f4f', 0, 0.8)
const PLANT = material('#5e8a4e', 0, 0.9)

/** The floors and the walls of every room outside the halls. */
export function partitions(g: Geometry, shade: Shade) {
  const look = LOOKS[shade]
  const [west, east] = [BUILDING.x[0] + 4, BUILDING.x[1] - 4]
  g.part('Power rooms', () => {
    flat(g, west, east, POWER.z[0], POWER.z[1], 0, look.floor)
    for (const hall of numbersTo(HALLS)) {
      for (const line of [0, 1, 2]) {
        const x = hallX(hall) + powerX(line)
        roomWalls(g, [x - POWER.half, x + POWER.half, POWER.z[0], POWER.z[1]], look, LOW, 1.5)
      }
    }
  })
}
export function frontRooms(g: Geometry, art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const [west, east] = [BUILDING.x[0] + 4, BUILDING.x[1] - 4]
  g.part('Corridor', () => {
    flat(g, west, east, CORRIDOR[0], CORRIDOR[1], 0, look.path)
    roomWalls(g, [west, east, CORRIDOR[0], CORRIDOR[1]], look)
    // Double doors to the halls and to the rooms in front.
    for (const hall of numbersTo(HALLS)) door(g, hallX(hall) + 44, CORRIDOR[0] + 0.1, 1, 9)
  })
  for (const { name, x: [x0, x1] } of FRONT_ROOMS) {
    g.part(name, () => {
      flat(g, x0, x1, FRONT[0], FRONT[1], 0, look.floor)
      roomWalls(g, [x0, x1, FRONT[0], FRONT[1]], look)
      door(g, x0 + (x1 - x0) * 0.78, FRONT[0] + 0.1, 1, name === 'Staging room' || name === 'Receiving' ? 9 : 5)
    })
  }
  // The fibers go from the entrance room over the corridor to the switches of each hall.
  g.part('Cable tray', () => {
    const z = (CORRIDOR[0] + CORRIDOR[1]) / 2
    const run = (a: [number, number], b: [number, number]) => {
      const isAcross = a[1] === b[1]
      const [x0, x1, z0, z1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]
      both((s) => g.box(x0 + (isAcross ? 0 : s * 0.9 - 0.04), x1 + (isAcross ? 0 : s * 0.9 + 0.04), TRAY_Y, TRAY_Y + 0.3, z0 + (isAcross ? s * 0.9 - 0.04 : 0), z1 + (isAcross ? s * 0.9 + 0.04 : 0), LOOK.tray, 0))
      for (const lane of [-0.45, 0, 0.45]) g.tube(isAcross ? [[x0, TRAY_Y + 0.2, z + lane], [x1, TRAY_Y + 0.2, z + lane]] : [[x0 + lane, TRAY_Y + 0.2, z0], [x0 + lane, TRAY_Y + 0.2, z1]], 0.13, LOOK.fiber, 0, 5)
    }
    run([GATE.x, z], [hallX(HALLS) + 40, z])
    run([GATE.x, z], [GATE.x, GATE.z])
    run([frontRoom('Fiber room east').middle, z], [frontRoom('Fiber room east').middle, GATE.z])
    for (const hall of numbersTo(HALLS)) run([hallX(hall) + NETWORK.x + 9, NETWORK.z], [hallX(hall) + NETWORK.x + 9, z])
  })
  people(g, art)
}
/** A door in a wall that faces along z. */
function door(g: Geometry, x: number, z: number, face: number, half: number) {
  wallZ(g, z, face, x - half, x + half, 0, 22, GEAR.gray)
  wallZ(g, z + face * 0.05, face, x - 0.15, x + 0.15, 0, 22, GEAR.dark)
  both((s) => wallZ(g, z + face * 0.08, face, x + s * half * 0.35 - 0.5, x + s * half * 0.35 + 0.5, 9.5, 11.5, GEAR.dark))
}

/** What stands in the rooms for deliveries and people. */
function people(g: Geometry, art: Art) {
  const [z0, z1] = FRONT
  g.part('Staging room', () => {
    const { x: [x0, x1] } = frontRoom('Staging room')
    // Servers are unpacked here, wait on benches and go to the hall on a lift.
    for (let i = 0; i < 6; i += 1) pallet(g, art, x0 + 16 + i * 14, z1 - 14)
    for (let i = 0; i < 4; i += 1) {
      const x = x0 + 18 + i * 22
      g.box(x - 9, x + 9, 8, 8.6, z0 + 24, z0 + 32, DESK, 0.1)
      for (const [a, b] of [[-8, 25], [8, 25], [-8, 31], [8, 31]]) g.box(x + a - 0.3, x + a + 0.3, 0, 8, z0 + b - 0.3, z0 + b + 0.3, GEAR.steel, 0)
      if (i < 3) g.box(x - 2.24, x + 2.24, 8.6, 12.2, z0 + 23.5, z0 + 32.4, GEAR.gray, 0.06, { faces: '+z', area: art.bezel })
    }
    const lift = [x1 - 22, z0 + 44]
    g.box(lift[0] - 3.2, lift[0] + 3.2, 0.4, 1.4, lift[1] - 5, lift[1] + 5, GEAR.yellow, 0.1)
    both((s) => g.box(lift[0] + s * 2.6 - 0.3, lift[0] + s * 2.6 + 0.3, 1.4, 19, lift[1] - 4.6, lift[1] - 4, GEAR.dark, 0))
    g.box(lift[0] - 2.8, lift[0] + 2.8, 9, 9.4, lift[1] - 4, lift[1] + 5, GEAR.steel, 0)
    g.box(lift[0] - 2.24, lift[0] + 2.24, 9.4, 13, lift[1] - 4, lift[1] + 4.9, GEAR.gray, 0.06, { faces: '+z', area: art.bezel })
  })
  g.part('Receiving', () => {
    const { x: [x0] } = frontRoom('Receiving')
    for (let i = 0; i < 5; i += 1) for (let k = 0; k < 2; k += 1) if ((i + k) % 4 !== 3) pallet(g, art, x0 + 12 + i * 16, z0 + 20 + k * 18)
  })
  g.part('Entrance', () => {
    const { x: [x0, x1], middle } = frontRoom('Entrance')
    g.box(middle - 12, middle + 12, 0, 10.5, z0 + 30, z0 + 35, DESK, 0.3)
    g.box(middle - 12.6, middle + 12.6, 10.5, 11.1, z0 + 29.4, z0 + 36, GEAR.dark, 0.1)
    // Gates let one person through at a time.
    for (let i = 0; i < 5; i += 1) g.box(x0 + 6 + i * 9, x0 + 8 + i * 9, 0, 10, z0 + 10, z0 + 22, GEAR.steel, 0.2)
    for (let i = 0; i < 4; i += 1) wallZ(g, z0 + 16, 1, x0 + 8.4 + i * 9, x0 + 14.6 + i * 9, 1, 14, LOOK.glass)
    for (const x of [x0 + 10, x1 - 10]) {
      g.box(x - 5, x + 5, 1, 4.4, z1 - 18, z1 - 12, SEAT, 0.5)
      g.cylinder([x, 0, z1 - 26], 1.8, 3.4, 1, GEAR.white, 14)
      g.cylinder([x, 3.4, z1 - 26], 3, 7, 1, PLANT, 9)
    }
  })
  g.part('Operations', () => {
    const { x: [x0, x1] } = frontRoom('Operations')
    wallZ(g, z0 + 0.3, 1, x0 + 6, x1 - 22, 8, 22, GEAR.dark, art.screens)
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 3; i += 1) {
        const [x, z] = [x0 + 16 + i * 22, z0 + 26 + row * 20]
        g.box(x - 8, x + 8, 7, 7.5, z - 4, z + 4, DESK, 0.1)
        both((s) => {
          g.box(x + s * 7.6 - 0.2, x + s * 7.6 + 0.2, 0, 7, z - 3.4, z + 3.4, GEAR.steel, 0)
          g.box(x + s * 4 - 3, x + s * 4 + 3, 8.4, 12, z - 2.4, z - 2.1, GEAR.black, 0)
        })
        g.box(x - 2.4, x + 2.4, 4.4, 5, z + 7, z + 11.6, SEAT, 0.3)
        g.box(x - 2.4, x + 2.4, 5, 10, z + 11.2, z + 11.8, SEAT, 0.2)
        g.cylinder([x, 0, z + 9.3], 0.4, 4.4, 1, GEAR.dark, 8)
      }
    }
  })
  g.part('Fiber room east', () => {
    const { middle } = frontRoom('Fiber room east')
    for (let n = -1; n <= 1; n += 1) {
      const x = middle + n * 6
      g.box(x - 2.98, x + 2.98, 0.3, 20.5, GATE.z - 6, GATE.z + 6, LOOK.cabinet, 0)
      for (let i = 0; i < 12; i += 1) wallZ(g, GATE.z + 6.03, 1, x - 2.41, x + 2.41, 2 + i * 1.5, 2.9 + i * 1.5, GEAR.dark, art[n < 0 ? 'panel' : 'ethernet'])
    }
  })
}
/** Servers arrive one to a pallet, each in a box of about a meter. */
function pallet(g: Geometry, art: Art, x: number, z: number) {
  g.box(x - 5, x + 5, 0, 1.4, z - 6, z + 6, PALLET, 0)
  g.box(x - 4.85, x + 4.85, 1.4, 8.5, z - 5.9, z + 5.9, PALLET, 0.05, { faces: '+z-z+x-x', area: art.box })
}

/** The machines in the three power rooms behind a hall. */
export function powerRooms(g: Geometry, art: Art) {
  LINES.forEach((name, line) => {
    const [sx, , sz] = switchgearAt(line)
    g.part(`Switchgear ${name}`, () => {
      g.box(sx - 5, sx + 5, 0, 22.5, sz - 52, sz + 52, GEAR.gray, 0.1)
      for (let i = 0; i < 7; i += 1) wallX(g, sx + 5.05, 1, sz - 51.4 + i * 14.7, sz - 37 + i * 14.7, 0.6, 22, GEAR.gray, art.switchgear)
      wallX(g, sx + 5.1, 1, sz - 51, sz + 51, 21, 22, LINE_MARKS[line])
      // The way of the power into the switchgear and on to the batteries.
      g.box(sx - 1.2, sx + 1.2, 25, 27, POWER.z[0], sz + 20, LOOK.busway, 0)
      for (const z of [sz - 44, sz + 18]) g.box(sx - 1, sx + 1, 22.5, 25, z - 1, z + 1, LOOK.busway, 0)
    })
    for (const block of numbersTo(BLOCKS)) {
      const [x, , z] = upsAt(line, block)
      g.part(`UPS ${name}${block}`, () => {
        g.box(x - 5, x + 5, 0, 20, z - 4.2, z + 4.2, GEAR.dark, 0.1)
        wallX(g, x - 5.05, -1, z - 4.1, z + 4.1, 0.3, 19.8, GEAR.dark, art.ups)
        wallX(g, x - 5.1, -1, z - 4, z + 4, 19, 19.7, LINE_MARKS[line])
        g.box(x - 0.8, x + 0.8, 20, 22, z - 0.8, z + 0.8, GEAR.dark, 0)
        g.box(sx + 1, x, 25.4, 26.6, z - 0.6, z + 0.6, LOOK.busway, 0)
        g.box(x - 3, x - 2, 20, 26, z - 0.5, z + 0.5, LOOK.busway, 0)
      })
      g.part(`Batteries ${name}${block}`, () => {
        for (const shift of [8.8, 17.4]) {
          g.box(x - 5, x + 5, 0, 20, z - shift - 4.2, z - shift + 4.2, GEAR.dark, 0.1)
          wallX(g, x - 5.05, -1, z - shift - 4.1, z - shift + 4.1, 0.3, 19.8, GEAR.dark, art.batteryCabinet)
        }
      })
    }
  })
}
