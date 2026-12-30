// Finds where a line meets the real surface of a part. The box around a part is enough for a tray or a chip.
// A road, a row of huts or a bundle of cables fills little of its box, and there a click needs the surface.
import { VERTEX_SIZE, type Geometry } from './geometry'
import type { Vec3 } from './vector'

/** The three corners of every triangle for each part that can be picked, sorted by the number of the part. */
export type Surface = Map<number, Float32Array>

export function surfaceOf({ vertices, triangles, parts }: Geometry, canPick: (name: string) => boolean): Surface {
  const lists = new Map(parts.filter(({ name }) => canPick(name)).map(({ id }) => [id, [] as number[]]))
  if (!lists.size) return new Map()
  for (let i = 0; i < triangles.length; i += 3) {
    // The part number shares its value with the mark for beveled edges.
    const id = vertices[triangles[i] * VERTEX_SIZE + VERTEX_SIZE - 1] & 127
    const list = lists.get(id)
    if (!list) continue
    for (let k = 0; k < 3; k += 1) {
      const v = triangles[i + k] * VERTEX_SIZE
      list.push(vertices[v], vertices[v + 1], vertices[v + 2])
    }
  }
  return new Map([...lists].map(([id, list]) => [id, new Float32Array(list)]))
}

/** How far along the line the first triangle that faces the eye is. Null when the line misses all of them. */
export function distanceTo(corners: Float32Array, [x, y, z]: Vec3, [dx, dy, dz]: Vec3): number | null {
  let nearest = Infinity
  for (let i = 0; i < corners.length; i += 9) {
    const [ax, ay, az] = [corners[i], corners[i + 1], corners[i + 2]]
    const [ux, uy, uz] = [corners[i + 3] - ax, corners[i + 4] - ay, corners[i + 5] - az]
    const [vx, vy, vz] = [corners[i + 6] - ax, corners[i + 7] - ay, corners[i + 8] - az]
    const [px, py, pz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx]
    const facing = ux * px + uy * py + uz * pz
    // The drawing leaves out triangles that face away, so a click passes them too.
    if (facing < 1e-9) continue
    const [sx, sy, sz] = [x - ax, y - ay, z - az]
    const along = sx * px + sy * py + sz * pz
    if (along < 0 || along > facing) continue
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux]
    const across = dx * qx + dy * qy + dz * qz
    if (across < 0 || along + across > facing) continue
    const distance = (vx * qx + vy * qy + vz * qz) / facing
    if (distance > 0 && distance < nearest) nearest = distance
  }
  return nearest < Infinity ? nearest : null
}
