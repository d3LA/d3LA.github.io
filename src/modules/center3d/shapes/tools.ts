// Small helpers for building at the size of a site.
import type { Area, Geometry, Material } from '../../rack3d/geometry'
import type { Vec3 } from '../../rack3d/vector'

/** A flat rectangle that faces up. */
export function flat(g: Geometry, x0: number, x1: number, z0: number, z1: number, y: number, material: Material, area?: Area) {
  const corners: Vec3[] = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]
  g.quad(corners, [0, 1, 0], material, area && fit(area))
}

/** An upright rectangle that faces along x. */
export function wallX(g: Geometry, x: number, face: number, z0: number, z1: number, y0: number, y1: number, material: Material, area?: Area) {
  const [a, b] = face > 0 ? [z1, z0] : [z0, z1]
  g.quad([[x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]], [face, 0, 0], material, area && fit(area))
}

/** An upright rectangle that faces along z. */
export function wallZ(g: Geometry, z: number, face: number, x0: number, x1: number, y0: number, y1: number, material: Material, area?: Area) {
  const [a, b] = face > 0 ? [x0, x1] : [x1, x0]
  g.quad([[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]], [0, 0, face], material, area && fit(area))
}

/** The corners of a drawing in the order the rectangles above use: from the bottom left. */
const fit = ([left, top, right, bottom]: Area): [number, number][] => [[left, bottom], [right, bottom], [right, top], [left, top]]

/** Splits a length into pieces of about this size. */
export function pieces(from: number, to: number, size: number, put: (from: number, to: number) => void) {
  const count = Math.max(1, Math.round((to - from) / size))
  const step = (to - from) / count
  for (let i = 0; i < count; i += 1) put(from + i * step, from + (i + 1) * step)
}

/** Walls around a rectangle. The outside shows a drawing that repeats every ten meters. */
export function house(
  g: Geometry,
  [x0, x1, z0, z1]: [number, number, number, number],
  height: number,
  outside: { material: Material; area: Area; step?: number },
  inside: Material,
  cap: Material,
  open: string[] = [],
) {
  const thick = 0.5
  const { material, area, step = 10 } = outside
  const isShut = (side: string) => !open.includes(side)
  if (isShut('west')) pieces(z0, z1, step, (a, b) => wallX(g, x0, -1, a, b, 0, height, material, area))
  if (isShut('east')) pieces(z0, z1, step, (a, b) => wallX(g, x1, 1, a, b, 0, height, material, area))
  if (isShut('north')) pieces(x0, x1, step, (a, b) => wallZ(g, z0, -1, a, b, 0, height, material, area))
  if (isShut('south')) pieces(x0, x1, step, (a, b) => wallZ(g, z1, 1, a, b, 0, height, material, area))
  if (isShut('west')) wallX(g, x0 + thick, 1, z0, z1, 0, height, inside)
  if (isShut('east')) wallX(g, x1 - thick, -1, z0, z1, 0, height, inside)
  if (isShut('north')) wallZ(g, z0 + thick, 1, x0, x1, 0, height, inside)
  if (isShut('south')) wallZ(g, z1 - thick, -1, x0, x1, 0, height, inside)
  if (isShut('west')) flat(g, x0, x0 + thick, z0, z1, height, cap)
  if (isShut('east')) flat(g, x1 - thick, x1, z0, z1, height, cap)
  if (isShut('north')) flat(g, x0, x1, z0, z0 + thick, height, cap)
  if (isShut('south')) flat(g, x0, x1, z1 - thick, z1, height, cap)
}

/** A flat roof with a raised edge and a few machines on it. */
export function roofOver(g: Geometry, [x0, x1, z0, z1]: [number, number, number, number], y: number, look: { roof: Material; parapet: Material; joint: Material }) {
  g.box(x0, x1, y, y + 0.5, z0, z1, look.roof, 0)
  for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.6], [x0, x1, z1 - 0.6, z1], [x0, x0 + 0.6, z0, z1], [x1 - 0.6, x1, z0, z1]]) {
    g.box(a, b, y, y + 1.5, c, d, look.parapet, 0.06)
  }
  pieces(x0, x1, 13, (a) => a > x0 && flat(g, a - 0.12, a + 0.12, z0 + 0.6, z1 - 0.6, y + 0.53, look.joint))
}
