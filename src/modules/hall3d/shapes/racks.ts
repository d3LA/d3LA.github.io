// The racks of the hall. The GPU rack is a light version of the detailed rack: the same panels in
// the same order on simple boxes, so 48 of them stay fast to draw.
import type { Geometry } from '../../rack3d/geometry'
import { GPU_X, LAYOUTS, RACK_TOP, TRAY_Z, UNIT, slotY } from '../../rack3d/layout'
import { SIDES, both, sideBox, type Art } from '../../rack3d/parts/helpers'
import { MAT } from '../../rack3d/parts/materials'
import type { Vec3 } from '../../rack3d/vector'
import { DEVICES, unitY, type SupportKind } from '../layout'
import { HALL } from './materials'

const TOP = 22.85
const FRONTS: Partial<Record<string, string>> = {
  compute: 'trayFront',
  switch: 'switchFront',
  shelf: 'shelfFront',
  management: 'managementFront',
}
const BLANKS = [0, 1, 2, 5, 10, 43, 44, 45, 46, 47]

/** One GB200 NVL72 rack, with its middle at zero and its front toward +z. */
export function gpuRack(g: Geometry, art: Art) {
  g.part('GPU rack', () => {
    both((s) => {
      sideBox(g, s, 2.66, 3, 0, TOP, 4.4, 4.86, MAT.frame, 0.05)
      sideBox(g, s, 2.66, 3, 0, TOP, -5.1, -4.8, MAT.frame, 0.05)
      sideBox(g, s, 2.94, 3, 0.7, TOP, -4.8, 4.4, MAT.frame, 0)
    })
    g.box(-3, 3, TOP - 0.3, TOP, -5.1, 4.86, MAT.frame, 0.05)
    g.box(-3, 3, 0.25, 1.1, 4.2, 4.9, MAT.frame, 0.05)
    g.box(-3, 3, 0.25, 1.1, -5.14, -4.6, MAT.frame, 0.05)
    for (const { kind, y } of LAYOUTS.nvl72.slots) {
      const name = FRONTS[kind]
      if (!name) continue
      const wide = kind === 'shelf' ? 2.62 : 2.2
      const decal = { faces: '+z', area: art[name] }
      g.box(-wide, wide, y + 0.012, y + 0.43, TRAY_Z - 0.4, TRAY_Z, MAT.gold, 0, decal)
      if (kind === 'compute' || kind === 'switch') {
        both((s) => sideBox(g, s, 0.1, 2.2, y + 0.01, y + 0.05, TRAY_Z, TRAY_Z + 0.3, MAT.gold, 0))
      }
    }
    for (const slot of BLANKS) {
      const y = slotY(slot)
      g.box(-2.62, 2.62, y, y + UNIT, TRAY_Z - 0.4, TRAY_Z, MAT.dark, 0, { faces: '+z', area: art.blankFront })
    }
    both((s) => {
      sideBox(g, s, 2.2, 2.66, slotY(38), RACK_TOP, TRAY_Z - 0.5, TRAY_Z - 0.1, MAT.dark, 0)
      sideBox(g, s, 2.5, 2.66, slotY(38), slotY(10), TRAY_Z - 0.1, TRAY_Z + 0.45, MAT.gold, 0.05)
    })
    g.box(-2.6, 2.6, slotY(38) - 0.12, slotY(38), TRAY_Z - 0.1, TRAY_Z + 0.45, MAT.gold, 0.05)
    g.box(-2.6, 2.6, slotY(10), slotY(10) + 0.12, TRAY_Z - 0.1, TRAY_Z + 0.45, MAT.gold, 0.05)
  })
  g.part('Rear', () => {
    const [low, high] = [slotY(37), slotY(11) + UNIT]
    for (const x of GPU_X) {
      g.box(x - 0.4, x + 0.4, low, high, -4.4, -3.6, MAT.steel2, 0, { faces: '-z', area: art.cartridge })
    }
    g.box(-0.1, 0.1, 2.6, slotY(5), -4.14, -3.8, MAT.copper, 0)
    for (const [x, material] of [[-2.14, HALL.supply], [2.14, HALL.back]] as const) {
      g.box(x - 0.17, x + 0.17, 2.1, high + 2.6, -4.4, -4, MAT.steel2, 0.04)
      g.box(x - 0.19, x + 0.19, high + 1.9, high + 2.3, -4.44, -3.98, material, 0.03)
    }
    g.box(-2.6, 2.6, 1.1, RACK_TOP, -3.6, -3.5, MAT.dark, 0)
  })
}

/** A cabinet, 800 mm wide, with switches, storage or servers. */
export function supportRack(g: Geometry, art: Art, kind: SupportKind) {
  const cable = kind === 'spine' || kind === 'leaf' || kind === 'core' ? HALL.aqua : HALL.copperCable
  g.part('Cabinet', () => {
    cabinet(g, art)
    // Bundles up both sides, from the lowest device to the tray above the rack.
    const lowest = unitY(Math.min(...DEVICES[kind].map(({ at }) => at)))
    both((s) => {
      for (const [x, z, radius] of [[3.1, 4.7, 0.3], [2.75, 4.95, 0.2]]) {
        g.tube([[s * x, lowest, z], [s * x, 24.4, z]], radius, cable, 0.1, 7, undefined, 1)
      }
    })
  })
  g.part('Devices', () => {
    DEVICES[kind].forEach(({ art: name, units, at }, i) => {
      const [low, high] = [unitY(at) + 0.02, unitY(at + units) - 0.02]
      const decal = { faces: '+z', area: art[name] }
      g.box(-2.2, 2.2, low, high, -2, 4.5, HALL.cabinet, 0, decal)
      if (name === 'storageNode' || name === 'server') return
      // Short cables from the ports to the sides.
      const middle = (low + high) / 2
      both((s) => {
        for (let k = 0; k < 4; k += 1) {
          const x = 0.35 + k * 0.45
          const sag = 0.16 + ((i + k) % 3) * 0.05
          const path: Vec3[] = [
            [s * x, middle + 0.05, 4.5],
            [s * (x + 0.1), middle - sag * 0.4, 5.02],
            [s * 2.2, middle - sag, 5.06],
            [s * 2.85, middle + 0.1, 4.85],
          ]
          g.tube(path, 0.055, cable, 0.3, 5, undefined, 2)
        }
      })
    })
  })
}

/** Space for one more rack: a frame with nothing in it. */
export function emptyRack(g: Geometry, art: Art) {
  g.part('Empty rack', () => {
    frameOf(g, 3)
    for (const y of [1.2, 6.4, 11.6, 16.8]) {
      g.box(-2.6, 2.6, y, y + 5.1, 4.1, 4.2, MAT.dark, 0.04, { faces: '+z', area: art.blankFront })
    }
  })
}

function frameOf(g: Geometry, half: number) {
  both((s) => {
    for (const [z0, z1] of [[4.6, 5], [-7, -6.6]]) sideBox(g, s, half - 0.4, half, 0, 23, z0, z1, HALL.cabinet, 0.05)
    sideBox(g, s, half - 0.06, half, 0.3, 23, -6.6, 4.6, HALL.cabinetSide, 0)
  })
  g.box(-half, half, 22.6, 23, -7, 5, HALL.cabinet, 0.06)
  g.box(-half, half, 0, 0.9, -7, 5, HALL.cabinet, 0.06)
}

function cabinet(g: Geometry, art: Art) {
  frameOf(g, 4)
  for (const s of SIDES) sideBox(g, s, 2.3, 2.42, 0.9, 22.6, 4.3, 4.5, HALL.rail, 0)
  g.box(-3.6, 3.6, 0.9, 22.6, -2.4, -2.2, HALL.cabinet, 0)
  g.box(-3.6, 0, 0.9, 22.6, -7.05, -6.95, HALL.cabinet, 0, { faces: '-z', area: art.meshDoor })
  g.box(0, 3.6, 0.9, 22.6, -7.05, -6.95, HALL.cabinet, 0, { faces: '-z', area: art.meshDoor })
}
