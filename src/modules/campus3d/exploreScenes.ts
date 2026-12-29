// Where the camera goes in Explore, what stands out and which labels show.
import { around, type Shot } from '../rack3d/camera'
import type { Vec3 } from '../rack3d/vector'
import { ALL_SITES, CAMPUS, CORRIDOR, GAS, HUB, LINE_BUS_Z, SITE_BUS_Z, SOLAR, SUBSTATION, TRANSFORMER_Z, hubZ, inSite, keyOf, sitePlace, type Thing } from './layout'
import type { CampusPlan } from './plan'
import type { State } from './state'

export const CAMPUS_SHOT: Shot = {
  low: [-990, 0, -1230],
  high: [990, 30, 860],
  yaw: 0.36,
  pitch: 0.76,
  labelsAbove: true,
}
export const CORRIDOR_SHOT: Shot = { low: [-260, 0, -560], high: [260, 20, 560], yaw: 0.3, pitch: 0.72, labelsAbove: true }
export const siteShot = (n: number): Shot => {
  const { x, z } = sitePlace(n)
  return { low: [x - 300, 0, z - 340], high: [x + 300, 14, z + 190], yaw: 0.36, pitch: 0.68, labelsAbove: true }
}
export const hubShot = (n: number): Shot => ({ ...around([0, 0, hubZ(n)], [90, 24, 84]), yaw: 0.5, pitch: 0.48, labelsAbove: true })

export function addExplore(plan: CampusPlan, { thing }: State) {
  const { kind, n } = thing
  const say = (text: string, at: Vec3, to: Thing | null = null) =>
    plan.labels.push({ text, at, action: to && { type: 'thing', thing: to } })
  const light = (...keys: string[]) => {
    plan.lit = new Set(keys)
  }
  switch (kind) {
    case 'campus':
      plan.shot = CAMPUS_SHOT
      for (const site of ALL_SITES) say(`Data center ${site}`, inSite(site, [0, 12, 0]), { kind: 'site', n: site })
      say('Substation', [0, 40, TRANSFORMER_Z], { kind: 'substation', n: 1 })
      say('Gas plant', [GAS.x, 26, GAS.z], { kind: 'gas', n: 1 })
      say('Network hub', [0, HUB.height + 3, hubZ(1)], { kind: 'hub', n: 1 })
      break
    case 'site':
      plan.shot = siteShot(n)
      light(keyOf(thing), `line ${n}`)
      say('Its own substation', inSite(n, [0, 14, -292]), { kind: 'substation', n: 1 })
      say('Cooling plant', inSite(n, [263, 15, 0]))
      say('Four halls under one roof', inSite(n, [-116, 10, 55]))
      say('Network core', inSite(n, [0, 11, 52]), { kind: 'hub', n: n > 2 ? 2 : 1 })
      break
    case 'hub':
      plan.shot = hubShot(n)
      light('hub', 'ground')
      say('Switches inside', [0, HUB.height + 3, hubZ(n)])
      say('To data centers in the west', [-34, 1, hubZ(n) + 60], { kind: 'site', n: n === 1 ? 1 : 3 })
      say('To data centers in the east', [34, 1, hubZ(n) - 60], { kind: 'site', n: n === 1 ? 2 : 4 })
      break
    case 'duct':
      plan.shot = CORRIDOR_SHOT
      light('ground', 'hub')
      say('Hub north', [0, HUB.height + 3, hubZ(1)], { kind: 'hub', n: 1 })
      say('Hub south', [0, HUB.height + 3, hubZ(2)], { kind: 'hub', n: 2 })
      say('Fiber ducts', [-34, 1, 90])
      break
    case 'substation':
      plan.shot = { ...around([0, 0, (SUBSTATION.north + SUBSTATION.south) / 2], [SUBSTATION.halfX, 40, 150]), yaw: 0.42, pitch: 0.46, labelsAbove: true }
      light('substation', 'gridLines')
      say('500 kV from the grid', [95, 46, CAMPUS.north + 20])
      say('Transformers', [42, 14, TRANSFORMER_Z])
      say('500 kV bus', [-120, 27, LINE_BUS_Z])
      say('230 kV bus', [-120, 18, SITE_BUS_Z])
      break
    case 'gas':
      plan.shot = { ...around([GAS.x, 0, GAS.z], [GAS.halfX, 24, GAS.halfZ]), yaw: 0.5, pitch: 0.46, labelsAbove: true }
      light('gas')
      say('Exhaust stack', [GAS.x - 104, 25, GAS.z - 34])
      say('Air intake', [GAS.x + 52, 15, GAS.z - 54])
      say('Gas pipe', [GAS.x - 40, 3, GAS.z + 72])
      break
    case 'solar':
      plan.shot = { ...around([SOLAR.x, 0, SOLAR.z], [SOLAR.halfX, 6, SOLAR.halfZ]), yaw: 0.36, pitch: 0.5, labelsAbove: true }
      light('solar')
      say('Rows of panels', [SOLAR.x, 4, SOLAR.z])
      break
    case 'gate':
      plan.shot = { low: [-CORRIDOR, 0, 760], high: [CORRIDOR, 14, CAMPUS.south], yaw: 0.34, pitch: 0.46, labelsAbove: true }
      light('ground')
      say('Main gate', [0, 7, CAMPUS.south - 29])
      say('Carrier fiber comes in here', [12, 1, 820], { kind: 'hub', n: 2 })
      break
  }
}
