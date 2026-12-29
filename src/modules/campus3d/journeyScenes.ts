// What every step of a journey shows. The steps of one journey share a route, so the light runs on from
// where it was and the camera follows it across the campus.
import { around, type Shot } from '../rack3d/camera'
import { endOf, route, type Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { hallPlace } from '../center3d/layout'
import { back } from '../center3d/paths'
import { CAMPUS_SHOT, hubShot, siteShot } from './exploreScenes'
import { JOURNEYS } from './journeys'
import {
  ALL_SITES,
  CAMPUS,
  GAS,
  HERO,
  LINE_BUS_Z,
  SITE_BUS_Z,
  SUBSTATION,
  TRANSFORMER_Z,
  gridLineX,
  hubZ,
  inSite,
  sitePlace,
  transformerX,
} from './layout'
import { SITE_LINES, carrierToHub, hubToHub, siteToHub } from './lines'
import type { Channel } from '../center3d/flows'
import type { CampusPlan } from './plan'
import type { State } from './state'

const others = ALL_SITES.filter((n) => n !== HERO)
const hero = sitePlace(HERO)
/** Above the roofs, so the light inside the building stays visible. */
const ROOF = 14

/** From the halls of a data center to its network core. */
export const hallsToCore = (n: number, end = 52): Vec3[][] =>
  [1, 2, 3, 4].flatMap((hall) => {
    const { x, z } = hallPlace(hall)
    return [-1, 1].map((s): Vec3[] => [
      inSite(n, [x + Math.sign(x) * 60, ROOF, z + s * 12]),
      inSite(n, [0, ROOF, z + s * 12]),
      inSite(n, [0, ROOF, end]),
    ])
  })

const ourHalls = hallsToCore(HERO)
const down: Vec3[] = [inSite(HERO, [0, ROOF, 52]), inSite(HERO, [0, 1.6, 122]), inSite(HERO, [0, 1.6, 239])]
const ourWay = siteToHub(HERO, 2)
/** From the road in front of the building to the hub. */
const toHub = ourWay.slice(1)
const answers = others.flatMap((n) => [1, 2].map((hub) => back(siteToHub(n, hub))))

export const gridPaths = [1, 2].map((n): Vec3[] => [
  [gridLineX(n), 46, CAMPUS.north + 6],
  [gridLineX(n), 46, SUBSTATION.north - 8],
  [gridLineX(n), 25, LINE_BUS_Z],
])
export const throughTransformers = [1, 2, 3, 4].map((n): Vec3[] => [
  [gridLineX(n <= 2 ? 1 : 2), 25, LINE_BUS_Z],
  [transformerX(n), 25, LINE_BUS_Z],
  [transformerX(n), 25, TRANSFORMER_Z - 40],
  [transformerX(n), 15, TRANSFORMER_Z],
  [transformerX(n), 16, SITE_BUS_Z],
])
/** From the end of a line to the main switchgear of the data center. */
export const intoSite = (n: number): Vec3[] => [inSite(n, [0, 27, -388]), inSite(n, [0, 12, -292]), inSite(n, [0, 9, -262]), inSite(n, [0, 9, -194])]
export const gasToBus: Vec3[] = [[GAS.x - 104, 3, GAS.z], [GAS.x + 130, 11, GAS.z], [GAS.x + 130, 27, GAS.z + 125], [160, 27, GAS.z + 125], [160, 16, SITE_BUS_Z]]

const DOOR: Shot = { ...around([hero.x, 0, hero.z + 150], [70, 16, 70]), yaw: 0.3, pitch: 0.52, labelsAbove: true }
const WAY: Shot = { low: [-60, 0, hubZ(2) - 60], high: [hero.x + 60, 16, hero.z + 260], yaw: 0.26, pitch: 0.62, labelsAbove: true }
const CENTER_AND_HUB: Shot = { low: [-60, 0, hubZ(2) - 180], high: [hero.x + 220, 20, hero.z + 260], yaw: 0.3, pitch: 0.66, labelsAbove: true }

export function addStep(plan: CampusPlan, { journey, step }: State) {
  const { scene, count } = JOURNEYS[journey].steps[step]
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  plan.dimRest = 0.66
  plan.clearTop = 64
  plan.count = count ?? null

  /** Light on a route. It keeps a width that a visitor can see from any distance. */
  const light = (channel: Channel, cables: Cable[], repeat = 0.006) => {
    Object.assign(plan.flows[channel], { cables, repeat })
    return cables
  }
  /** `from` and `arrive` say how much of the route is lit at the start and when the camera arrives. */
  const ride = (from: number, arrive: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
    plan.ride = { via, light: [from, arrive], tail, speed: 0.62 }
  }
  const lit = (...keys: string[]) => {
    plan.lit = new Set(keys)
  }
  const nameHub = () => say('Network hub south', [0, 14, hubZ(2)])
  const nameSite = (n: number) => say(`Data center ${n}`, inSite(n, [0, 12, 0]))

  switch (scene) {
    case 'inside':
      plan.shot = siteShot(HERO)
      lit(`site ${HERO}`)
      light('data', route([ourHalls]), 0.02)
      ride(0, 0.4, 1.8)
      say('Hall 4', inSite(HERO, [116, 10, 55]))
      say('Network core', inSite(HERO, [0, 14, 52]))
      break
    case 'narrow': {
      plan.shot = DOOR
      lit(`site ${HERO}`)
      const cables = light('data', route([ourHalls, [down]]), 0.02)
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.9, 1.2)
      say('Out through the entrance', inSite(HERO, [0, 5, 128]))
      say('Fiber ducts under the road', inSite(HERO, [0, 1, 236]))
      break
    }
    case 'duct': {
      plan.shot = WAY
      lit(`site ${HERO}`, 'hub 2')
      const cables = light('data', route([ourHalls, [down], [toHub]]), 0.012)
      const before = endOf(cables, 2)
      plan.joins = before
      ride(before, 0.96, 0.8, { shot: DOOR, light: before + 0.06 })
      nameSite(HERO)
      nameHub()
      break
    }
    case 'hub': {
      plan.shot = CAMPUS_SHOT
      lit('site', 'hub')
      const cables = route([ourHalls, [down], [toHub], [hubToHub(-12), hubToHub(12)].map(back), answers.map((path) => path)])
      const before = endOf(cables, 3)
      plan.joins = before
      light('data', cables)
      ride(before, before + 0.08, 3.4, { shot: hubShot(2), light: before })
      others.forEach((n) => plan.arrivals.set(`site ${n}`, 0.96))
      for (const n of ALL_SITES) nameSite(n)
      nameHub()
      say('Network hub north', [0, 14, hubZ(1)])
      break
    }
    case 'answer':
      plan.shot = { ...CAMPUS_SHOT, yaw: -0.36, pitch: 0.66 }
      lit('site', 'hub')
      light('data', route([ALL_SITES.flatMap((n) => [1, 2].map((hub) => back(siteToHub(n, hub)))), ALL_SITES.flatMap((n) => hallsToCore(n).map(back))]))
      for (const n of ALL_SITES) plan.arrivals.set(`site ${n}`, 0.8)
      ride(0, 0.2, 3.4)
      for (const n of ALL_SITES) nameSite(n)
      break
    case 'spares':
      plan.shot = CAMPUS_SHOT
      lit('site')
      light('data', route([ALL_SITES.flatMap((n) => hallsToCore(n))]))
      ride(0.6, 0.8, 1.4)
      for (const n of ALL_SITES) nameSite(n)
      break

    case 'gate':
      plan.shot = { low: [-150, 0, 640], high: [150, 14, CAMPUS.south], yaw: 0.34, pitch: 0.5, labelsAbove: true }
      lit('hub 2')
      light('data', route([[carrierToHub(2)]]), 0.012)
      ride(0, 0.6, 1.6)
      say('Main gate', [0, 7, CAMPUS.south - 29])
      say('Carrier fiber', [12, 1, 800])
      break
    case 'meet':
      plan.shot = hubShot(2)
      lit('hub 2')
      light('data', route([[carrierToHub(2)]]), 0.02)
      ride(0.6, 0.98, 0.5)
      say('Customers come in here', [12, 1, hubZ(2) + 62])
      say('Fibers for training', [34, 1, hubZ(2) - 50])
      break
    case 'choose': {
      plan.shot = CENTER_AND_HUB
      lit('hub 2', `site ${HERO}`)
      const cables = light('data', route([[carrierToHub(2)], [back(ourWay)]]), 0.01)
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.94, 0.9, { shot: hubShot(2), light: before + 0.02 })
      plan.arrivals.set(`site ${HERO}`, 0.97)
      nameHub()
      nameSite(HERO)
      break
    }
    case 'reply':
      plan.shot = { low: [-120, 0, hubZ(2) - 150], high: [hero.x + 160, 20, CAMPUS.south], yaw: 0.2, pitch: 0.7, labelsAbove: true }
      lit('hub 2', `site ${HERO}`)
      light('data', route([[ourWay], [back(carrierToHub(2))]]), 0.01)
      ride(0, 0.8, 1.4)
      nameSite(HERO)
      say('Back to the carrier', [12, 1, CAMPUS.south - 60])
      break

    case 'grid':
      plan.shot = { low: [-200, 0, CAMPUS.north], high: [200, 60, SUBSTATION.south], yaw: 0.42, pitch: 0.42, labelsAbove: true }
      lit('gridLines', 'substation')
      light('power', route([gridPaths]), 0.02)
      ride(0, 0.7, 1.2)
      say('Lines from the grid', [95, 58, SUBSTATION.north - 8])
      say('500 kV bus', [-120, 27, LINE_BUS_Z])
      break
    case 'transform': {
      plan.shot = { low: [-170, 0, LINE_BUS_Z - 10], high: [170, 26, SITE_BUS_Z + 20], yaw: 0.46, pitch: 0.5, labelsAbove: true }
      lit('gridLines', 'substation')
      const cables = light('power', route([gridPaths, throughTransformers]), 0.02)
      ride(endOf(cables, 1), 0.9, 1)
      say('Transformers', [42, 14, TRANSFORMER_Z])
      say('230 kV bus', [-120, 18, SITE_BUS_Z])
      break
    }
    case 'line': {
      plan.shot = { ...CAMPUS_SHOT, low: [-300, 0, -1100], high: [985, 30, 700], yaw: 0.3 }
      lit('substation', `line ${HERO}`, `site ${HERO}`)
      const cables = light('power', route([gridPaths, throughTransformers, [SITE_LINES[HERO - 1]]]), 0.008)
      const before = endOf(cables, 2)
      plan.joins = before
      ride(before, 0.86, 1.4, { shot: { low: [0, 0, -1040], high: [420, 40, -840], yaw: 0.4, pitch: 0.5 }, light: before + 0.12 })
      plan.arrivals.set(`site ${HERO}`, 0.97)
      say('Campus substation', [0, 30, TRANSFORMER_Z])
      nameSite(HERO)
      break
    }
    case 'yard': {
      plan.shot = { low: [hero.x - 130, 0, hero.z - 390], high: [hero.x + 130, 30, hero.z - 160], yaw: 0.42, pitch: 0.5, labelsAbove: true }
      lit(`line ${HERO}`, `site ${HERO}`)
      const cables = light('power', route([[SITE_LINES[HERO - 1]], [intoSite(HERO)]]), 0.02)
      ride(endOf(cables, 1) - 0.03, 0.97, 0.8)
      say('Line at 230 kV', inSite(HERO, [0, 32, -340]))
      say('Its transformers', inSite(HERO, [26, 8, -262]))
      say('Batteries', inSite(HERO, [-96, 5, -194]))
      break
    }
    case 'gas':
      plan.shot = { low: [-60, 0, SUBSTATION.north + 20], high: [GAS.x + GAS.halfX, 34, -920], yaw: 0.36, pitch: 0.5, labelsAbove: true }
      lit('gas', 'substation')
      light('power', route([[gasToBus]]), 0.012)
      ride(0, 0.6, 1.4)
      say('Ten gas turbines', [GAS.x, 26, GAS.z])
      say('230 kV bus', [-20, 18, SITE_BUS_Z])
      break
  }
}
