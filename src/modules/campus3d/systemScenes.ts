// What Run the campus shows for each system.
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { CAMPUS_SHOT } from './exploreScenes'
import { gasToBus, gridPaths, intoSite, throughTransformers } from './journeyScenes'
import { ALL_SITES, GAS, TRANSFORMER_Z, inSite } from './layout'
import { SITE_LINES } from './lines'
import { megawatts, SITE_MW } from './numbers'
import { buildOnly, type CampusPlan } from './plan'
import type { State } from './state'

export function addSystem(plan: CampusPlan, { system, hasGas, isStaggered, built }: State) {
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { power } = plan.flows
  plan.shot = CAMPUS_SHOT
  plan.dimRest = 0.66
  switch (system) {
    case 'power':
      power.cables = route([gridPaths, throughTransformers, SITE_LINES, ALL_SITES.map(intoSite)])
      if (hasGas) power.cables.push(...route([[gasToBus]]))
      plan.lit = new Set(['gridLines', 'substation', 'line', 'site', ...(hasGas ? ['gas'] : [])])
      plan.ride = { via: [], light: [0, 0.35], tail: 2.6, speed: 0.7 }
      say('500 kV from the grid', [95, 58, -1240])
      say(hasGas ? 'Turbines on' : 'Turbines off', [GAS.x, 26, GAS.z])
      for (const n of ALL_SITES) say(`Data center ${n}, ${megawatts(SITE_MW)}`, inSite(n, [0, 12, 0]))
      break
    case 'swings':
      power.cables = route([SITE_LINES, ALL_SITES.map(intoSite)])
      plan.lit = new Set(['substation', 'line', 'site'])
      plan.ride = { via: [], light: [0, 0.4], tail: 1.8, speed: 0.7 }
      say('The grid follows the swing', [0, 40, TRANSFORMER_Z])
      for (const n of ALL_SITES) say(isStaggered ? `Job ${n}` : 'The same job', inSite(n, [0, 12, 0]))
      break
    case 'growth':
      buildOnly(plan, built)
      power.cables = route([gridPaths, throughTransformers, SITE_LINES.slice(0, built)])
      plan.ride = { via: [], light: [0, 0.5], tail: 1.4, speed: 0.8 }
      for (const n of ALL_SITES) {
        const text = n <= built ? `Data center ${n} works` : n === built + 1 ? `Data center ${n} is being built` : `Room for data center ${n}`
        say(text, inSite(n, [0, 12, 0]))
      }
      break
  }
}
