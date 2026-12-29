import { Geometry } from '../../rack3d/geometry'
import type { Art } from '../../rack3d/parts/helpers'
import type { Vec3 } from '../../rack3d/vector'
import { gpuRack, supportRack } from '../../hall3d/shapes/racks'
import type { SupportKind } from '../../hall3d/layout'
import { HALLS, WALL_HEIGHT } from '../layout'
import { gallery, hallInside } from './block'
import { SPINE_BOX, fiberRooms, hallBox, offices, roof, shell, spineInside } from './building'
import { land } from './ground'
import { LOOKS, type Shade } from './materials'
import { CABINETS, farUnit, nearUnit } from './unit'
import * as yard from './yard'

/** Less light reaches the floor between machines than their tops. */
const nearFloor = (height: number) => ([, y]: Vec3) => 0.6 + 0.4 * Math.min(1, Math.max(0, y / height))
const build = (draw: (g: Geometry) => void, shade?: (point: Vec3) => number) => {
  const g = new Geometry(shade)
  draw(g)
  return g
}

/** Everything that looks the same in both themes. */
function machines(art: Art) {
  const rack = build((g) => gpuRack(g, art), nearFloor(12))
  const cabinets: Partial<Record<SupportKind, Geometry>> = {}
  for (const kind of new Set(CABINETS)) cabinets[kind] = build((g) => supportRack(g, art, kind), nearFloor(12))
  return {
    farUnit: build((g) => farUnit(g, art), nearFloor(1.4)),
    nearUnit: build((g) => nearUnit(g, rack, cabinets)),
    gallery: build((g) => gallery(g, art), nearFloor(2)),
    spine: build((g) => spineInside(g, art), nearFloor(1.6)),
    batteries: build((g) => yard.batteries(g, art), nearFloor(1.6)),
    generators: build((g) => yard.generators(g, art), nearFloor(1.6)),
    coolers: build((g) => yard.coolers(g, art), nearFloor(2)),
    bridges: build(yard.bridges),
  }
}

/** Everything that has a light and a dark version. */
function surroundings(art: Art, shade: Shade) {
  const look = LOOKS[shade]
  const roofs = Array.from({ length: HALLS }, (_, i) => build((g) => roof(g, hallBox(i + 1), WALL_HEIGHT, look)))
  return {
    land: build((g) => land(g, look)),
    shell: build((g) => shell(g, art, look, shade), nearFloor(3)),
    hallInside: build((g) => hallInside(g, look), nearFloor(2)),
    fiberRooms: build((g) => fiberRooms(g, art, look), nearFloor(2)),
    offices: build((g) => offices(g, look), nearFloor(2)),
    substation: build((g) => yard.substation(g, art, look), nearFloor(3)),
    switchgear: build((g) => yard.switchgear(g, art, look, shade), nearFloor(3)),
    switchgearRoof: build((g) => yard.switchgearRoof(g, look)),
    plant: build((g) => yard.plant(g, art, look, shade), nearFloor(3)),
    plantRoof: build((g) => yard.plantRoof(g, look)),
    roof1: roofs[0],
    roof2: roofs[1],
    roof3: roofs[2],
    roof4: roofs[3],
    spineRoof: build((g) => roof(g, SPINE_BOX, WALL_HEIGHT + 1.5, look)),
  }
}

export const buildMachines = machines
export const buildSurroundings = surroundings
export type MachineShape = keyof ReturnType<typeof machines>
export type SurroundingShape = keyof ReturnType<typeof surroundings>
