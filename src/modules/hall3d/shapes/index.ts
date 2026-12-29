import { Geometry } from '../../rack3d/geometry'
import type { Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { ROWS, WALL_Z, rowZ, type SupportKind } from '../layout'
import { aislePipes, busways, cableTray, crossTray, feeders, mains, unitPipes } from './overhead'
import { emptyRack, gpuRack, supportRack } from './racks'
import * as room from './room'

/** Less light reaches the floor between the racks than the top of them. */
const nearFloor = ([, y]: Vec3) => 0.62 + 0.38 * Math.min(1, Math.max(0, y / 12))

function build(draw: (g: Geometry) => void, shade?: (point: Vec3) => number) {
  const g = new Geometry(shade)
  draw(g)
  return g
}

const support = (kind: SupportKind, art: Art) => build((g) => supportRack(g, art, kind), nearFloor)

export function buildHall(art: Art) {
  const rows = Array.from({ length: ROWS }, (_, i) => ({ z: rowZ(i + 1), side: i % 2 ? 1 : -1 }) as const)
  return {
    gpuRack: build((g) => gpuRack(g, art), nearFloor),
    emptyRack: build((g) => emptyRack(g, art), nearFloor),
    storage: support('storage', art),
    ethernet: support('ethernet', art),
    spine: support('spine', art),
    leaf: support('leaf', art),
    core: support('core', art),
    control: support('control', art),
    management: support('management', art),
    buswaysLeft: build((g) => busways(g, -1)),
    buswaysRight: build((g) => busways(g, 1)),
    feeders: build((g) => feeders(g, rows)),
    cableTray: build(cableTray),
    crossTray: build(crossTray),
    aislePipes: build(aislePipes),
    unitPipes: build(unitPipes),
    mains: build((g) => mains(g, WALL_Z)),
    containment: build(room.containment),
    podFrame: build(room.podFrame, nearFloor),
    fanWall: build((g) => room.fanWall(g, art), nearFloor),
    galleryPipes: build(room.galleryPipes),
    coolantUnit: build((g) => room.coolantUnit(g, art), nearFloor),
    ceiling: build((g) => room.ceiling(g, art)),
    floorLight: build((g) => room.floor(g, art, false)),
    floorDark: build((g) => room.floor(g, art, true)),
    wallsLight: build((g) => room.walls(g, art, false)),
    wallsDark: build((g) => room.walls(g, art, true)),
  }
}
export type HallShape = keyof ReturnType<typeof buildHall>
