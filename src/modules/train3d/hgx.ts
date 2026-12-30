// Parts of NVIDIA’s HGX board, which the servers on the training page and on the inference page both have.
import type { Geometry, Material } from '../rack3d/geometry'
import { MAT, material } from '../rack3d/parts/materials'
import type { Vec3 } from '../rack3d/vector'

export const FIN = material('#c3c8cc', 1, 0.36)
export const COVER = material('#8d9399', 0.8, 0.4)
export const CONNECTOR = material('#7b838a', 0.3, 0.5)
export const CHIP = material('#17191b', 0.1, 0.4)
/** The kinds of chips have the same colors as on the rack page. */
export const KIND = { gpu: material('#8fae5f', 0.2, 0.42), nvlink: material('#4fa79a', 0.2, 0.42), cpu: material('#5f86b8', 0.2, 0.42), pcie: material('#c08a4a', 0.2, 0.42) }

/** Upright fins with a colored plate on top. The air runs through them from the front to the back. */
export function cooler(g: Geometry, [x, top, z]: Vec3, [width, height, depth]: Vec3, color: Material, fins: number) {
  const [w, d] = [width / 2, depth / 2]
  g.box(x - w, x + w, top - height, top - height + 0.1, z - d, z + d, FIN, 0)
  const pitch = (width - 0.03) / (fins - 1)
  for (let i = 0; i < fins; i += 1) g.box(x - w + i * pitch, x - w + i * pitch + 0.03, top - height + 0.1, top - 0.04, z - d, z + d, FIN, 0)
  g.box(x - w, x + w, top - 0.04, top, z - d, z + d, COVER, 0)
  // A sloped edge in front leads the air in, and four screws hold the cooler.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cylinder([x + sx * (w - 0.07), top, z + sz * (d - 0.07)], 0.028, 0.02, 1, MAT.steel2, 8)
  g.box(x - w * 0.5, x + w * 0.5, top, top + 0.012, z - d * 0.5, z + d * 0.5, color, 0)
}

/**
 * A GPU without its cooler: the chip in the middle, its memory at both sides and the power parts around them.
 * `at` is the top middle, and the board starts at `base`.
 */
export function gpuModule(g: Geometry, [x, chip, z]: Vec3, base: number) {
  const top = chip - 0.05
  g.box(x - 0.39, x + 0.39, base, top - 0.06, z - 0.73, z + 0.73, MAT.pcb, 0)
  g.box(x - 0.29, x + 0.29, top - 0.06, top - 0.02, z - 0.29, z + 0.29, MAT.pkg, 0)
  for (const s of [-1, 1]) {
    g.box(x + s * 0.275 - 0.015, x + s * 0.275 + 0.015, top - 0.02, top + 0.01, z - 0.29, z + 0.29, MAT.stiff, 0)
    g.box(x - 0.26, x + 0.26, top - 0.02, top + 0.01, z + s * 0.275 - 0.015, z + s * 0.275 + 0.015, MAT.stiff, 0)
    for (const stack of [-1, 0, 1]) g.box(x + s * 0.195 - 0.05, x + s * 0.195 + 0.05, top - 0.02, top + 0.015, z + stack * 0.115 - 0.052, z + stack * 0.115 + 0.052, CHIP, 0)
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 7; i += 1) {
        const [px, pz] = [x - 0.3 + i * 0.1, z + s * (0.38 + row * 0.12)]
        g.box(px - 0.035, px + 0.035, top - 0.06, top - 0.06 + (row === 1 ? 0.07 : 0.04), pz - 0.04, pz + 0.04, row === 1 ? MAT.cap : MAT.dark, 0)
      }
    }
  }
  g.box(x - 0.13, x + 0.13, top - 0.02, top + 0.02, z - 0.16, z + 0.16, MAT.die, 0)
}
