// Every part of the rack, built once and then placed as often as needed. Placement follows
// NVIDIA's DGX GB200 pictures. Sizes are read from the pictures, so they are close and not exact.
import { catalinaParts } from '../catalina/parts'
import { Geometry } from '../geometry'
import { GPU_X, type System } from '../layout'
import type { Vec3 } from '../vector'
import { lid, trayChips, trayInside, trayPlates, trayShell } from './computeTray'
import type { Art } from './helpers'
import * as rack from './rack'
import { switchChips, switchInside, switchPlates } from './switchTray'

/** The deeper a point sits in a tray, the less light reaches it. */
const inTray = ([, y]: Vec3) => 0.5 + 0.5 * Math.min(1, Math.max(0, y / 0.34))
const underLid = ([, y]: Vec3) => 0.6 + 0.4 * Math.min(1, y / 0.3)

function build(draw: (g: Geometry, art: Art) => void, art: Art, shade?: (point: Vec3) => number) {
  const g = new Geometry(shade)
  draw(g, art)
  return g
}
export type Build = typeof build

/** The shapes that make up trays, in every system. */
export type TrayKind =
  | 'trayShell'
  | 'switchShell'
  | 'lid'
  | 'trayInside'
  | 'trayPlates'
  | 'switchInside'
  | 'switchPlates'
  | 'trayChips'
  | 'switchChips'

function nvl72Parts(art: Art) {
  const trays: Record<TrayKind, Geometry> = {
    trayShell: build((g) => trayShell(g, art, 'trayFront'), art),
    switchShell: build((g) => trayShell(g, art, 'switchFront'), art),
    lid: build(lid, art),
    trayInside: build(trayInside, art, inTray),
    trayPlates: build(trayPlates, art, underLid),
    switchInside: build(switchInside, art, inTray),
    switchPlates: build(switchPlates, art),
    trayChips: build((g) => trayChips(g, GPU_X), art),
    switchChips: build(switchChips, art),
  }
  return {
    ...trays,
    shelf: build(rack.powerShelf, art),
    management: build(rack.managementSwitch, art),
    blankPanel: build(rack.blankPanel, art),
    frontBezel: build(rack.frontBezel, art),
    frame: build(rack.frame, art),
    leftSide: build(rack.leftSide, art),
    rightSide: build(rack.rightSide, art),
    rear: build(rack.rear, art),
    rearBezel: build(rack.rearBezel, art),
    floor: build(rack.floor, art),
  }
}

export type PartKind = keyof ReturnType<typeof nvl72Parts> | keyof ReturnType<typeof catalinaParts>
export type Shapes = Partial<Record<PartKind, Geometry>>

export const buildParts = (system: System, art: Art): Shapes =>
  system === 'nvl72' ? nvl72Parts(art) : catalinaParts(art, build, { inTray, underLid })
