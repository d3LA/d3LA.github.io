// One unit: 16 GPU racks around one hot aisle and 12 network racks around another. There is a light
// version for all 96 units and a detailed one for the unit the camera visits.
import type { Geometry } from '../../rack3d/geometry'
import { both, type Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import type { SupportKind } from '../../hall3d/layout'
import { CABINET, GROUP_Z, HOT_HALF, RACK, RACKS_PER_UNIT, cabinetPlace, rackPlace } from '../layout'
import { GEAR } from './materials'
import { flat, wallX } from './tools'

/** What the 12 network racks hold, from the gallery side to the corridor side. */
export const CABINETS: SupportKind[] = [
  'leaf', 'leaf', 'leaf', 'ethernet', 'management', 'storage',
  'leaf', 'leaf', 'leaf', 'ethernet', 'storage', 'storage',
]
const FRONT: Partial<Record<SupportKind, string>> = {
  leaf: 'leafCabinet',
  ethernet: 'switchCabinet',
  management: 'serverCabinet',
  storage: 'storageCabinet',
}
const DEEP_GPU = 0.5
const DEEP_CABINET = 0.6

export function farUnit(g: Geometry, art: Art) {
  g.part('GPU racks', () => {
    both((s) => {
      const half = 4 * RACK.width
      const [a, b] = [s * (RACK.x - DEEP_GPU), s * (RACK.x + DEEP_GPU)].sort((p, q) => p - q)
      g.box(a, b, 0, RACK.height, -GROUP_Z - half, -GROUP_Z + half, GEAR.black, 0)
    })
    for (let rack = 1; rack <= RACKS_PER_UNIT; rack += 1) {
      const { face, x, z } = rackPlace(rack)
      const [z0, z1] = [z - 0.29, z + 0.29]
      wallX(g, x + face * (DEEP_GPU + 0.01), face, z0, z1, 0.03, 2.28, GEAR.black, art.rackFront)
      wallX(g, x - face * (DEEP_GPU + 0.01), -face, z0, z1, 0.03, 2.28, GEAR.black, art.rackBack)
    }
  })
  g.part('Network racks', () => {
    both((s) => {
      const half = 3 * CABINET.width
      const [a, b] = [s * (CABINET.x - DEEP_CABINET), s * (CABINET.x + DEEP_CABINET)].sort((p, q) => p - q)
      g.box(a, b, 0, RACK.height, GROUP_Z - half, GROUP_Z + half, GEAR.black, 0)
    })
    CABINETS.forEach((kind, i) => {
      const { face, x, z } = cabinetPlace(i)
      const name = FRONT[kind] ?? 'switchCabinet'
      wallX(g, x + face * (DEEP_CABINET + 0.01), face, z - 0.39, z + 0.39, 0.03, 2.28, GEAR.black, art[name])
    })
  })
  g.part('', () => services(g, false))
}

/** `racks` and `cabinets` are the finished shapes of the hall page, in units of 100 mm. */
export function nearUnit(g: Geometry, rack: Geometry, cabinets: Partial<Record<SupportKind, Geometry>>) {
  for (let n = 1; n <= RACKS_PER_UNIT; n += 1) {
    g.part(`GPU rack ${n}`, () => {
      const { face, x, z } = rackPlace(n)
      g.copy(rack, [x, 0, z], 0.1, face)
    })
  }
  g.part('Network racks', () => {
    CABINETS.forEach((kind, i) => {
      const { face, x, z } = cabinetPlace(i)
      const shape = cabinets[kind]
      if (shape) g.copy(shape, [x, 0, z], 0.1, face)
    })
  })
  g.part('', () => services(g, true))
}

/** The heights of what runs over the racks. */
export const OVER = { tray: 2.75, pipe: 3.35, busway: 2.95 }

/** The sealed aisles, the busways, the coolant pipes and the cable trays over the racks. */
function services(g: Geometry, isNear: boolean) {
  const bevel = isNear ? 0.02 : 0
  const gpuHalf = 4 * RACK.width
  const netHalf = 3 * CABINET.width
  // The frame and doors of both hot aisles.
  for (const [middle, half] of [[-GROUP_Z, gpuHalf], [GROUP_Z, netHalf]]) {
    both((s) => {
      const z = middle + s * (half + 0.06)
      g.box(-HOT_HALF - 0.1, HOT_HALF + 0.1, 0, 2.5, z - 0.05, z + 0.05, GEAR.white, bevel)
      g.box(s * HOT_HALF - 0.05, s * HOT_HALF + 0.05, 2.3, 2.62, middle - half, middle + half, GEAR.white, 0)
    })
  }
  both((s) => {
    // Two busways over each row of GPU racks, from the gallery.
    for (const x of [1.15, 1.6]) {
      g.box(s * x - 0.09, s * x + 0.09, OVER.busway, OVER.busway + 0.18, -8.6, -GROUP_Z + gpuHalf, GEAR.white, bevel)
      if (!isNear) continue
      for (let i = 0; i < 8; i += 1) {
        const z = -GROUP_Z + (i - 3.5) * RACK.width
        g.box(s * x - 0.12, s * x + 0.12, OVER.busway - 0.32, OVER.busway, z - 0.14, z + 0.14, GEAR.dark, bevel)
        g.tube([[s * x, OVER.busway - 0.3, z], [s * x, 2.45, z], [s * 1.0, 2.36, z]], 0.022, GEAR.black, 0.1, 6, undefined, 2)
      }
    }
    // Coolant over the hot aisle: blue to the racks and red back.
    const x = s * 0.45
    g.tube([[x, OVER.pipe, -8.6], [x, OVER.pipe, -GROUP_Z + gpuHalf]], 0.13, s < 0 ? GEAR.supply : GEAR.back, 0.1, isNear ? 14 : 6, undefined, 1)
    if (isNear) {
      for (let i = 0; i < 8; i += 1) {
        const z = -GROUP_Z + (i - 3.5) * RACK.width
        for (const side of [-1, 1]) {
          const shift = s * 0.09
          g.tube([[x, OVER.pipe - 0.1, z + shift], [x, 2.75, z + shift], [side * 0.86, 2.55, z + shift], [side * 0.9, 2.1, z + shift]], 0.024, GEAR.black, 0.15, 6, undefined, 2)
        }
      }
    }
  })
  // Fibers from the GPU racks to the network racks and on to the corridor.
  both((s) => {
    const x = s * 1.85
    tray(g, x, -GROUP_Z - gpuHalf, 8.9, isNear)
  })
}

function tray(g: Geometry, x: number, z0: number, z1: number, isNear: boolean) {
  const y = OVER.tray
  flat(g, x - 0.17, x + 0.17, z0, z1, y + 0.05, GEAR.fiber)
  both((s) => g.box(x + s * 0.2 - 0.015, x + s * 0.2 + 0.015, y, y + 0.13, z0, z1, GEAR.tray, 0))
  if (!isNear) return
  for (let z = z0 + 0.15; z < z1; z += 0.35) g.box(x - 0.2, x + 0.2, y, y + 0.025, z - 0.015, z + 0.015, GEAR.tray, 0)
  for (let i = 0; i < 3; i += 1) {
    const at: Vec3[] = [[x - 0.1 + i * 0.1, y + 0.08, z0], [x - 0.1 + i * 0.1, y + 0.08, z1]]
    g.tube(at, 0.035, GEAR.fiber, 0.1, 6, undefined, 1)
  }
}
