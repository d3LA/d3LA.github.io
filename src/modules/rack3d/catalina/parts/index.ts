// Every shape of the two-rack system. The tray shapes share their names with the NVL72, so the
// scene can open, lift and color them in the same way.
import type { Geometry } from '../../geometry'
import { deck, lid, trayShell } from '../../parts/computeTray'
import type { Art } from '../../parts/helpers'
import type { Build, TrayKind } from '../../parts'
import { MAT } from '../../parts/materials'
import { switchChips, switchPlates } from '../../parts/switchTray'
import type { Vec3 } from '../../vector'
import { bundles, trayCables, trunkCables } from './cables'
import { CAT } from './materials'
import * as rack from './rack'
import { switchInside, trayChips, trayInside, trayPlates } from './trays'

type Shade = (point: Vec3) => number

export function catalinaParts(art: Art, build: Build, shades: { inTray: Shade; underLid: Shade }) {
  const trays: Record<TrayKind, Geometry> = {
    trayShell: build((g) => trayShell(g, art, 'trayFront', CAT.front, false), art),
    switchShell: build((g) => trayShell(g, art, 'switchFront', MAT.dark, false), art),
    // The whole cover comes off, so the ports and drives at the front show.
    lid: build((g) => {
      lid(g)
      g.part('Lid', () => deck(g))
    }, art),
    trayInside: build(trayInside, art, shades.inTray),
    trayPlates: build(trayPlates, art, shades.underLid),
    switchInside: build(switchInside, art, shades.inTray),
    switchPlates: build(switchPlates, art),
    trayChips: build(trayChips, art),
    switchChips: build(switchChips, art),
  }
  return {
    ...trays,
    shelf: build(rack.powerShelf, art),
    battery: build(rack.batteryShelf, art),
    frontend: build(rack.frontEndSwitch, art),
    controller: build(rack.controller, art),
    patch: build(rack.patchPanel, art),
    management: build(rack.managementSwitch, art),
    frame: build(rack.frame, art),
    leftSide: build((g) => rack.side(g, -1), art),
    rightSide: build((g) => rack.side(g, 1), art),
    rear: build(rack.rear, art),
    bundles: build(bundles, art),
    // Three versions of each cable set, so neighbors don't look copied.
    trunk0: build((g) => trunkCables(g, 0), art),
    trunk1: build((g) => trunkCables(g, 1), art),
    trunk2: build((g) => trunkCables(g, 2), art),
    trayCables0: build((g) => trayCables(g, 0), art),
    trayCables1: build((g) => trayCables(g, 1), art),
    trayCables2: build((g) => trayCables(g, 2), art),
    coolingRack: build(rack.coolingRack, art),
    floor: build(rack.floor, art),
  }
}
