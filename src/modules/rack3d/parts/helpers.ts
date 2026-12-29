import { roundedRectangle, type Area, type Decal, type Geometry, type Material } from '../geometry'
import { add, cross, normalize, scale, subtract, type Vec3 } from '../vector'

/** Where each panel drawing sits in the texture sheet. */
export type Art = Record<string, Area>

/** Left is -1 and right is 1. */
export const SIDES = [-1, 1]
export const CPU_X = [-1.02, 1.02]
export const CHIP_X = [-0.5, 0.5]
export const NIC_X = [-1.5, -0.62, 0.62, 1.5]
/** The metal frame around a chip package: left, right, back and front of each bar. */
export const STIFFENER = [
  [-0.4, 0.4, -0.4, -0.355],
  [-0.4, 0.4, 0.355, 0.4],
  [-0.4, -0.355, -0.355, 0.355],
  [0.355, 0.4, -0.355, 0.355],
]

export function both(draw: (side: number) => void) {
  draw(-1)
  draw(1)
}

/** A box whose left and right are given for the right side of the rack, mirrored for the left. */
export function sideBox(
  g: Geometry,
  side: number,
  near: number,
  far: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  material: Material,
  bevel?: number,
  decal?: Decal,
) {
  g.box(Math.min(side * near, side * far), Math.max(side * near, side * far), y0, y1, z0, z1, material, bevel, decal)
}

/** A flat rounded plate with a rounded slot in it, such as a tray handle. */
export function slotPlate(
  g: Geometry,
  center: { x: number; z: number },
  plate: [number, number, number],
  slot: [number, number, number],
  y0: number,
  y1: number,
  material: Material,
) {
  const at = ([width, depth, radius]: [number, number, number], y: number) =>
    roundedRectangle(width, depth, radius).map(([x, z]): Vec3 => [center.x + x, y, center.z + z])
  g.loft([at(plate, y1), at(slot, y1), at(slot, y0), at(plate, y0)], material, false, true)
}

/** A flat cable between two points. */
export function ribbon(g: Geometry, from: Vec3, to: Vec3, width: number, thick: number, material: Material) {
  const along = normalize(subtract(to, from))
  const side = scale(normalize(cross(along, [0, 1, 0])), width / 2)
  const up: Vec3 = [0, thick / 2, 0]
  const outline = (point: Vec3): Vec3[] => [
    add(add(point, side), up),
    add(subtract(point, side), up),
    subtract(subtract(point, side), up),
    subtract(add(point, side), up),
  ]
  g.loft([outline(from), outline(to)], material, false)
}
