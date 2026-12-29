import { PLACES, POD_Z, fanPlace, placeOf, rackIn, rowZ, supportIn } from './layout'
import {
  airPaths,
  chillerPaths,
  coolantPaths,
  managementPath,
  podUnits,
  powerPath,
} from './paths'
import type { HallPlan } from './plan'
import { BUSWAYS, MAINS, PIPES } from './shapes/overhead'
import type { State } from './state'
import type { Vec3 } from '../rack3d/vector'

export function addUtility(plan: HallPlan, { utility }: State) {
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const row6 = PLACES.filter(({ row }) => row === 6)
  const z6 = rowZ(6)
  plan.dimRest = 0.72
  switch (utility) {
    case 'power': {
      plan.shot = { low: [-84, 0, -20], high: [50, 44, 92], yaw: -0.42, pitch: 0.42, labelsAbove: true }
      plan.lit = new Set(['feeders', 'busways 6', ...row6.map(({ kind, n }) => `${kind} ${n}`)])
      plan.hidden.add('glass').add('tray').add('cross').add('pipes')
      const { power } = plan.flows
      power.radius = 0.42
      power.repeat = 0.03
      for (let busway = 0; busway < 4; busway += 1) {
        for (const rack of [1, 2, 3, 4, 5, 6, 7, 8]) {
          power.paths.push(powerPath(placeOf('gpu', rackIn(6, rack)), busway))
        }
      }
      say('From the power rooms', [-76, 41, 0])
      say('Busway A', [-46, BUSWAYS[0].y, z6 + BUSWAYS[0].z])
      say('Busway C', [-46, BUSWAYS[2].y, z6 + BUSWAYS[2].z])
      say('Tap-off boxes', [10.3, 27, z6 + 0.5])
      say('GPU racks', [21, 12, z6 + 5])
      break
    }
    case 'liquid': {
      plan.shot = { low: [-32, 0, 34], high: [152, 40, 92], yaw: 0.5, pitch: 0.6, labelsAbove: true }
      plan.lit = new Set(['pipes 3', 'headers 3', 'mains', 'cdu 7', 'cdu 8', 'cdu 9'])
      const { cold, hot } = plan.flows
      cold.radius = hot.radius = 0.95
      cold.repeat = hot.repeat = 0.035
      for (const row of [5, 6]) {
        for (let rack = 1; rack <= 8; rack += 1) {
          const n = rackIn(row, rack)
          plan.lit.add(`gpu ${n}`)
          const paths = coolantPaths(n, podUnits(3)[rack % 3])
          cold.paths.push(paths.cold)
          hot.paths.push(paths.hot)
        }
      }
      for (const unit of podUnits(3)) {
        const paths = chillerPaths(unit)
        cold.paths.push(paths.cold)
        hot.paths.push(paths.hot)
      }
      plan.hidden.add('glass').add('tray').add('cross').add('busways').add('feeders')
      say('To the racks, 40 °C', [40, PIPES.y, POD_Z[2] - PIPES.z])
      say('Back from the racks, 50 °C', [52, PIPES.y, POD_Z[2] + PIPES.z])
      say('Coolant units', [134, 22, POD_Z[2]])
      say('To the chillers, 47 °C', [MAINS.x, MAINS.backY, 110])
      say('GPU racks', [-9, 12, z6 + 5])
      break
    }
    case 'air': {
      plan.shot = { low: [-126, 0, 10], high: [126, 50, 126], yaw: 0.3, pitch: 0.5, labelsAbove: true }
      plan.lit = new Set(['fan', 'gpu', 'support'])
      plan.dimRest = 0.8
      const { cold, hot } = plan.flows
      cold.radius = hot.radius = 0.8
      cold.repeat = hot.repeat = 0.018
      cold.bend = hot.bend = 9
      const targets: [fan: number, place: ReturnType<typeof placeOf>][] = [
        [3, supportIn(6, 'ethernet')],
        [3, placeOf('gpu', rackIn(6, 2))],
        [6, placeOf('gpu', rackIn(6, 7))],
        [6, supportIn(6, 'control')],
        [2, supportIn(4, 'spine')],
        [2, placeOf('gpu', rackIn(4, 3))],
        [5, placeOf('gpu', rackIn(4, 6))],
        [5, supportIn(4, 'core')],
      ]
      targets.forEach(([fan, place], i) => {
        const paths = airPaths(fan, place, i % 3)
        cold.paths.push(paths.cold)
        hot.paths.push(paths.hot)
      })
      plan.hidden.add('busways').add('tray').add('cross').add('pipes').add('feeders').add('headers')
      say('Fan wall', [fanPlace(3).x, 26, fanPlace(3).z])
      say('28 °C into the cold aisle', [-60, 10, 92])
      say('Sealed hot aisle', [0, 40, POD_Z[2] + 10])
      say('Hot air back over the ceiling', [60, 50, POD_Z[2]])
      break
    }
    case 'network': {
      plan.shot = { low: [-64, 0, 66], high: [64, 38, 92], yaw: 0.28, pitch: 0.3, labelsAbove: true }
      plan.lit = new Set(['tray 6', ...row6.map(({ kind, n }) => `${kind} ${n}`)])
      plan.hidden.add('glass')
      const { data } = plan.flows
      data.radius = 0.24
      data.repeat = 0.05
      data.bend = 1
      row6.forEach((place, i) => {
        if (place.kind !== 'empty' && place.support !== 'control') data.paths.push(managementPath(place, i))
      })
      const control = supportIn(6, 'control')
      say('Management switches', [control.x, 11, control.z + 5])
      say('Every rack reports', [-9, 14, z6 + 5])
      break
    }
  }
}
