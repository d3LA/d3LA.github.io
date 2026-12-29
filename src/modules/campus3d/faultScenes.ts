// What the drawing shows when something breaks.
import { around } from '../rack3d/camera'
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { back } from '../center3d/paths'
import { CAMPUS_SHOT, CORRIDOR_SHOT, siteShot } from './exploreScenes'
import { gasToBus, gridPaths, intoSite, throughTransformers } from './journeyScenes'
import { ALL_SITES, CAMPUS, GAS, HERO, SUBSTATION, TRANSFORMER_Z, hubZ, inSite, turbinePlace } from './layout'
import { SITE_LINES, siteToHub } from './lines'
import type { CampusPlan } from './plan'
import type { State } from './state'

/** A cut in a cable: the two ends stop a little apart. */
function cut(path: Vec3[], at: number): [Vec3[], Vec3] {
  const [a, b] = [path[at], path[at + 1]]
  const middle: Vec3 = [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]
  return [[...path.slice(0, at + 1), middle], middle]
}

export function addFault(plan: CampusPlan, { fault, target }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const lose = (key: string, parts?: RegExp) => plan.paint.push({ key, parts, tone: 'broken', amount: 0.85 })
  const slow = (key: string, parts?: RegExp) => plan.paint.push({ key, parts, tone: 'slower', amount: 0.5 })
  const { data, power, broken } = plan.flows
  plan.dimRest = 0.66
  plan.ride = { via: [], light: [0, 0.4], tail: 1.8, speed: 0.8 }
  broken.repeat = 0
  broken.swell = 0.0016
  const n = target + 1

  switch (fault) {
    case 'gpu':
    case 'rack': {
      const at = inSite(HERO, [112, 10, 65])
      plan.shot = siteShot(HERO)
      plan.lit = new Set([`site ${HERO}`])
      broken.cables = route([[[[at[0], 9, at[2]], [at[0], 34, at[2]]]]])
      alert(fault === 'gpu' ? 'One GPU of 110,592' : 'One rack of 1,536', [at[0], 34, at[2]])
      say('Hall 4', inSite(HERO, [60, 10, 30]))
      break
    }
    case 'site':
      plan.shot = CAMPUS_SHOT
      lose(`site ${n}`, /./)
      data.cables = route([ALL_SITES.filter((other) => other !== n).flatMap((other) => [1, 2].map((hub) => siteToHub(other, hub)))])
      alert(`Data center ${n} is dark`, inSite(n, [0, 12, 0]))
      for (const other of ALL_SITES) if (other !== n) say(`Data center ${other}`, inSite(other, [0, 12, 0]))
      break
    case 'fiber': {
      plan.shot = CAMPUS_SHOT
      plan.lit = new Set(['hub', `site ${n}`])
      const lost = n <= 2 ? 1 : 2
      const path = siteToHub(n, lost)
      const [stub, hole] = cut(path, path.length - 4)
      broken.cables = route([[stub]])
      data.cables = route([[siteToHub(n, 3 - lost)]])
      alert('Cut here', [hole[0], 4, hole[2]])
      say('This route still works', [siteToHub(n, 3 - lost)[2][0], 2, siteToHub(n, 3 - lost)[2][2]])
      slow(`site ${n}`, /Hall|Loading|Entrance|Operations|spine|Network/i)
      break
    }
    case 'hub': {
      plan.shot = { ...CORRIDOR_SHOT, low: [-420, 0, -620], high: [420, 20, 620] }
      plan.lit = new Set(['hub', 'site'])
      lose(`hub ${n}`)
      broken.cables = route([ALL_SITES.map((site) => back(siteToHub(site, n)).slice(0, 3))])
      data.cables = route([ALL_SITES.map((site) => siteToHub(site, 3 - n))])
      alert(`Hub ${n === 1 ? 'north' : 'south'} is off`, [0, 14, hubZ(n)])
      say('This hub carries all', [0, 14, hubZ(3 - n)])
      break
    }
    case 'line':
      plan.shot = { low: [-260, 0, CAMPUS.north], high: [260, 60, SUBSTATION.south], yaw: 0.42, pitch: 0.46, labelsAbove: true }
      plan.lit = new Set(['gridLines', 'substation'])
      lose('gridLines', new RegExp(`line ${n}`))
      power.cables = route([[gridPaths[2 - n]], throughTransformers])
      alert('This line is dead', [n === 1 ? -95 : 95, 58, SUBSTATION.north - 8])
      say('This one carries all', [n === 1 ? 95 : -95, 58, SUBSTATION.north - 8])
      break
    case 'grid':
      plan.shot = CAMPUS_SHOT
      lose('gridLines')
      for (const other of ALL_SITES) if (other !== 2) lose(`site ${other}`, /./)
      power.cables = route([[gasToBus], [SITE_LINES[1]], [intoSite(2)]])
      alert('No power from the grid', [0, 58, SUBSTATION.north - 8])
      say('Gas plant', [GAS.x, 26, GAS.z])
      say('Enough for one', inSite(2, [0, 12, 0]))
      break
    case 'turbine': {
      const { x, z } = turbinePlace(n)
      plan.shot = { ...around([(GAS.x + 60) / 2, 0, GAS.z], [GAS.x / 2 + 150, 30, 120]), yaw: 0.4, pitch: 0.5, labelsAbove: true }
      plan.lit = new Set(['gas', 'substation'])
      lose('gas', new RegExp(`turbine ${n}$`))
      power.cables = route([gridPaths, throughTransformers])
      power.cables.push(...route([[gasToBus]]))
      alert(`Turbine ${n} is off`, [x, 26, z + 12])
      say('The grid gives more', [0, 30, TRANSFORMER_Z])
      break
    }
  }
}
