// Builds shapes as lists of triangles. Boxes have small beveled edges, because real metal
// never ends in a perfectly sharp edge and the bevel is what catches the light.
import { add, cross, dot, length, normalize, scale, subtract, type Vec3 } from './vector'

export type Material = { rgb: Vec3; metal: number; rough: number; glow: number }
/** A rectangle in the texture sheet: left, top, right, bottom, each from 0 to 1. */
export type Area = [number, number, number, number]
/** Which sides of a box show a drawing, such as '+z' for the front, and which drawing. */
export type Decal = { faces: string; area: Area }
export type Part = { name: string; id: number; min: Vec3; max: Vec3 }
type Point2 = [number, number]

const TURN = 6.28318
/** How many pieces make up a bend. */
export const EVERY_CORNER = 8
const AXES = [0, 1, 2]
const SIDES = [1, -1]
/** Position 3, normal 3, shade 1, texture 2, color 3, metal, rough, glow and part number. */
export const VERTEX_SIZE = 16
/** Added to the part number of a beveled edge. See-through parts draw their edges brighter. */
export const EDGE = 128

export class Geometry {
  readonly vertices: number[] = []
  readonly triangles: number[] = []
  readonly parts: Part[] = []
  private current: Part | null = null
  private readonly shade: (point: Vec3) => number

  /** `shade` darkens points that little light reaches, such as the bottom of a tray. */
  constructor(shade: (point: Vec3) => number = () => 1) {
    this.shade = shade
  }

  /** Everything drawn inside `draw` belongs to one named part that can be picked and colored. */
  part(name: string, draw: () => void) {
    this.current = { name, id: this.parts.length + 1, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
    draw()
    this.parts.push(this.current)
    this.current = null
  }

  private vertex(point: Vec3, normal: Vec3, material: Material, texture: Point2 = [0, 0], edge = false) {
    const [x, y, z] = point
    const [nx, ny, nz] = normal
    const [u, v] = texture
    const { rgb, metal, rough, glow } = material
    const [red, green, blue] = rgb
    const id = (this.current?.id ?? 0) + (edge ? EDGE : 0)
    // A site has hundreds of thousands of these. Single values are much faster to add than spread lists.
    this.vertices.push(x, y, z, nx, ny, nz, this.shade(point), u, v, red, green, blue, metal, rough, glow, id)
    this.reach(x, y, z)
    return this.vertices.length / VERTEX_SIZE - 1
  }

  /** Makes the box around the current part large enough for this point. */
  private reach(x: number, y: number, z: number) {
    if (!this.current) return
    const { min, max } = this.current
    if (x < min[0]) min[0] = x
    if (y < min[1]) min[1] = y
    if (z < min[2]) min[2] = z
    if (x > max[0]) max[0] = x
    if (y > max[1]) max[1] = y
    if (z > max[2]) max[2] = z
  }

  quad(corners: Vec3[], normal: Vec3, material: Material, texture?: Point2[], edge = false) {
    const a = this.vertex(corners[0], normal, material, texture?.[0], edge)
    for (let i = 1; i < 4; i += 1) this.vertex(corners[i], normal, material, texture?.[i], edge)
    this.triangles.push(a, a + 1, a + 2, a, a + 2, a + 3)
  }

  /** Adds a finished shape again: smaller or larger, turned by quarter turns to the right and moved. */
  copy(shape: Geometry, at: Vec3, size = 1, quarters = 0) {
    const first = this.vertices.length / VERTEX_SIZE
    const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][((quarters % 4) + 4) % 4]
    const from = shape.vertices
    const id = this.current?.id ?? 0
    for (let v = 0; v < from.length; v += VERTEX_SIZE) {
      const x = at[0] + (from[v] * cos + from[v + 2] * sin) * size
      const y = at[1] + from[v + 1] * size
      const z = at[2] + (from[v + 2] * cos - from[v] * sin) * size
      this.vertices.push(x, y, z, from[v + 3] * cos + from[v + 5] * sin, from[v + 4], from[v + 5] * cos - from[v + 3] * sin)
      for (let k = 6; k < 15; k += 1) this.vertices.push(from[v + k])
      this.vertices.push(id + (from[v + 15] >= EDGE ? EDGE : 0))
      this.reach(x, y, z)
    }
    for (const corner of shape.triangles) this.triangles.push(first + corner)
  }

  /** Makes everything drawn so far larger around the origin, then moves it up or down. */
  grow(by: number, up = 0) {
    const all = this.vertices
    for (let v = 0; v < all.length; v += VERTEX_SIZE) {
      all[v] *= by
      all[v + 1] = all[v + 1] * by + up
      all[v + 2] *= by
    }
    for (const { min, max } of this.parts) {
      for (const point of [min, max]) for (let k = 0; k < 3; k += 1) point[k] = point[k] * by + (k === 1 ? up : 0)
    }
  }

  /** A box between two corners. */
  box(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    material: Material,
    bevel = 0.01,
    decal?: Decal,
  ) {
    const low: Vec3 = [x0, y0, z0]
    const high: Vec3 = [x1, y1, z1]
    const size = subtract(high, low)
    const cut = Math.min(bevel, size[0] / 2.01, size[1] / 2.01, size[2] / 2.01)
    // The corner on the given sides, moved in by the bevel along the axes where `inset` is set.
    const corner = (side: Vec3, inset: Vec3) =>
      AXES.map((k) => (side[k] > 0 ? high[k] : low[k]) - (inset[k] ? side[k] * cut : 0)) as Vec3

    for (const axis of AXES) {
      const u = (axis + 1) % 3
      const w = (axis + 2) % 3
      for (const side of SIDES) {
        const normal: Vec3 = [0, 0, 0]
        normal[axis] = side
        const inset: Vec3 = [1, 1, 1]
        inset[axis] = 0
        const at = (sideU: number, sideW: number) => {
          const sides: Vec3 = [0, 0, 0]
          sides[axis] = side
          sides[u] = sideU
          sides[w] = sideW
          return corner(sides, inset)
        }
        const corners = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
        if (side < 0) corners.reverse()
        const face = (side > 0 ? '+' : '-') + 'xyz'[axis]
        const texture = decal?.faces.includes(face)
          ? corners.map((point) => onFace(point, low, size, axis, side, decal.area))
          : undefined
        this.quad(corners, normal, material, texture)
      }
    }
    if (cut <= 0) return

    // Twelve beveled edges.
    for (const axis of AXES) {
      const u = (axis + 1) % 3
      const w = (axis + 2) % 3
      for (const sideU of SIDES) {
        for (const sideW of SIDES) {
          const normal: Vec3 = [0, 0, 0]
          normal[u] = sideU * 0.7071
          normal[w] = sideW * 0.7071
          const at = (end: number, onU: boolean) => {
            const sides: Vec3 = [0, 0, 0]
            sides[axis] = end
            sides[u] = sideU
            sides[w] = sideW
            const inset: Vec3 = [0, 0, 0]
            inset[axis] = 1
            inset[onU ? w : u] = 1
            return corner(sides, inset)
          }
          const corners = [at(-1, true), at(1, true), at(1, false), at(-1, false)]
          const facing = cross(subtract(corners[1], corners[0]), subtract(corners[2], corners[0]))
          if (dot(facing, normal) < 0) corners.reverse()
          this.quad(corners, normal, material, undefined, true)
        }
      }
    }

    // Eight small triangles where three edges meet.
    for (const x of SIDES) {
      for (const y of SIDES) {
        for (const z of SIDES) {
          const sides: Vec3 = [x, y, z]
          const points = [corner(sides, [0, 1, 1]), corner(sides, [1, 0, 1]), corner(sides, [1, 1, 0])]
          if (x * y * z < 0) points.reverse()
          const normal = scale(sides, 0.5774)
          this.triangles.push(...points.map((point) => this.vertex(point, normal, material, undefined, true)))
        }
      }
    }
  }

  /** A cylinder along one axis (0 is x, 1 is y and 2 is z), starting at the center of its base. */
  cylinder(base: Vec3, radius: number, size: number, axis: number, material: Material, sides = 18) {
    const u = (axis + 1) % 3
    const w = (axis + 2) % 3
    const direction = (i: number) => {
      const out: Vec3 = [0, 0, 0]
      out[u] = Math.cos((i / sides) * TURN)
      out[w] = Math.sin((i / sides) * TURN)
      return out
    }
    const at = (i: number, along: number) => {
      const point = add(base, scale(direction(i), radius))
      point[axis] += along
      return point
    }
    const wall: Point2[] = []
    for (let i = 0; i <= sides; i += 1) {
      wall.push([
        this.vertex(at(i, 0), direction(i), material),
        this.vertex(at(i, size), direction(i), material),
      ])
    }
    for (let i = 0; i < sides; i += 1) {
      const [a, d] = wall[i]
      const [b, c] = wall[i + 1]
      this.triangles.push(a, b, c, a, c, d)
    }
    for (const end of [0, 1]) {
      const normal: Vec3 = [0, 0, 0]
      normal[axis] = end ? 1 : -1
      const middle: Vec3 = [...base]
      middle[axis] += end * size
      const center = this.vertex(middle, normal, material)
      const rim: number[] = []
      for (let i = 0; i <= sides; i += 1) rim.push(this.vertex(at(i, end * size), normal, material))
      for (let i = 0; i < sides; i += 1) {
        this.triangles.push(center, ...(end ? [rim[i], rim[i + 1]] : [rim[i + 1], rim[i]]))
      }
    }
  }

  /**
   * A hose through a list of points, with rounded corners. `flow` stores the distance along the
   * hose in the texture position, so the renderer can move light along it. `before` and `span` place
   * the hose in a longer route. `steps` is how many pieces make up each bend.
   */
  tube(
    points: Vec3[],
    radius: number,
    material: Material,
    bend = 0.25,
    sides = 8,
    flow?: { repeat: number; start?: number; before?: number; span?: [number, number] },
    steps = EVERY_CORNER,
  ) {
    const path = roundCorners(points, bend, steps)
    const total = flow?.span ? path.reduce((sum, point, i) => (i ? sum + length(subtract(point, path[i - 1])) : 0), 0) : 1
    let outward: Vec3 | null = null
    let previous: number[] | null = null
    let distance = 0
    path.forEach((point, i) => {
      const next = path[Math.min(i + 1, path.length - 1)]
      const before = path[Math.max(i - 1, 0)]
      const ahead = normalize(subtract(next, before))
      outward = outward
        ? normalize(subtract(outward, scale(ahead, dot(outward, ahead))))
        : normalize(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
      const sideways = cross(ahead, outward)
      if (i) distance += length(subtract(point, before))
      const { span } = flow ?? {}
      const look = span ? placed(material, span[0] + ((span[1] - span[0]) * distance) / total) : material
      const ring: number[] = []
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * TURN
        const normal = add(scale(outward, Math.cos(angle)), scale(sideways, Math.sin(angle)))
        const texture: Point2 | undefined = flow && [
          ((flow.before ?? 0) + distance) * flow.repeat + 1e-4,
          flow.start ?? 0,
        ]
        ring.push(this.vertex(add(point, scale(normal, radius)), normal, look, texture))
      }
      if (previous) {
        for (let side = 0; side < sides; side += 1) {
          const [a, b, c, d] = [previous[side], previous[side + 1], ring[side + 1], ring[side]]
          this.triangles.push(a, b, c, a, c, d)
        }
      }
      previous = ring
    })
  }

  /** A soft surface over a grid, such as land. Where `at` gives null, the surface has a hole. */
  sheet(columns: number, rows: number, at: (column: number, row: number) => { point: Vec3; normal: Vec3; material: Material } | null) {
    const grid: (number | null)[] = []
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const spot = at(column, row)
        grid.push(spot && this.vertex(spot.point, spot.normal, spot.material))
      }
    }
    for (let row = 1; row < rows; row += 1) {
      for (let column = 1; column < columns; column += 1) {
        const i = row * columns + column
        const [a, b, c, d] = [grid[i - columns - 1], grid[i - 1], grid[i], grid[i - columns]]
        if (a !== null && b !== null && c !== null && d !== null) this.triangles.push(a, b, c, a, c, d)
      }
    }
  }

  /** A skin between outlines that have the same number of points. */
  loft(outlines: Vec3[][], material: Material, smooth = true, closed = false) {
    const count = outlines[0].length
    const spans = closed ? outlines.length : outlines.length - 1
    for (let k = 0; k < spans; k += 1) {
      const from = outlines[k]
      const to = outlines[(k + 1) % outlines.length]
      const slope = (start: number, end: number, at: number) =>
        normalize(cross(subtract(from[end], from[start]), subtract(to[at], from[at])))
      for (let i = 0; i < count; i += 1) {
        const j = (i + 1) % count
        const flat = slope(i, j, i)
        const normalAt = (at: number) => {
          if (!smooth) return flat
          const left = (at + count - 1) % count
          const right = (at + 1) % count
          return normalize(add(slope(left, at, at), slope(at, right, at)))
        }
        const a = this.vertex(from[i], normalAt(i), material)
        const b = this.vertex(from[j], normalAt(j), material)
        const c = this.vertex(to[j], normalAt(j), material)
        const d = this.vertex(to[i], normalAt(i), material)
        this.triangles.push(a, b, c, a, c, d)
      }
    }
  }
}

/** Where a corner of a box face lands in the texture sheet. */
function onFace(point: Vec3, low: Vec3, size: Vec3, axis: number, side: number, area: Area): Point2 {
  const [x, y, z] = AXES.map((k) => (point[k] - low[k]) / size[k])
  let across = axis === 0 ? z : x
  if ((axis === 2 && side < 0) || (axis === 0 && side > 0)) across = 1 - across
  const up = axis === 1 ? 1 - z : y
  const [left, top, right, bottom] = area
  return [left + (right - left) * across, bottom + (top - bottom) * up]
}

/** Light needs no color of its own, so its place on the route, from 0 to 1, goes there in two bytes. */
function placed(material: Material, share: number): Material {
  const whole = Math.round(Math.min(1, share) * 65535)
  return { ...material, rgb: [whole >> 8, whole & 255, 0] }
}

export function roundCorners(points: Vec3[], radius: number, steps: number): Vec3[] {
  const out = [points[0]]
  for (let i = 1; i < points.length - 1; i += 1) {
    const corner = points[i]
    const back = subtract(points[i - 1], corner)
    const ahead = subtract(points[i + 1], corner)
    const reach = Math.min(radius, length(back) * 0.49, length(ahead) * 0.49)
    const start = add(corner, scale(normalize(back), reach))
    const end = add(corner, scale(normalize(ahead), reach))
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps
      const curve = add(scale(start, (1 - t) * (1 - t)), scale(corner, 2 * t * (1 - t)))
      out.push(add(curve, scale(end, t * t)))
    }
  }
  out.push(points[points.length - 1])
  return out
}

/** A rectangle with rounded corners, as a list of points around its center. */
export function roundedRectangle(width: number, height: number, radius: number, steps = 8): Point2[] {
  const x = width / 2 - radius
  const y = height / 2 - radius
  const out: Point2[] = []
  for (const [centerX, centerY, quarter] of [
    [x, y, 0],
    [-x, y, 1],
    [-x, -y, 2],
    [x, -y, 3],
  ]) {
    for (let i = 0; i <= steps; i += 1) {
      const angle = ((quarter + i / steps) * Math.PI) / 2
      out.push([centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius])
    }
  }
  return out
}
