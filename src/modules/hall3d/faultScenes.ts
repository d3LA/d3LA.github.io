import type { Vec3 } from '../rack3d/vector'
import {
  CDU_X,
  CORRIDOR_X,
  DEVICES,
  PLACES,
  POD_Z,
  RACK_HEIGHT,
  cduZ,
  fanPlace,
  keyOf,
  leafAt,
  placeOf,
  podOf,
  rackIn,
  rowZ,
  spineAt,
  supportIn,
  unitY,
  type Place,
} from './layout'
import { airPaths, coolantPaths, deviceAt, fiberPath, podUnits, powerPath, trayFront } from './paths'
import type { HallPlan } from './plan'
import { BUSWAYS } from './shapes/overhead'
import { HERO, type State } from './state'

const HERO_ROW = 6

export function addFault(plan: HallPlan, { fault, target }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const lose = (key: string, parts?: RegExp) => plan.paint.push({ key, parts, tone: 'broken', amount: 0.9 })
  const slow = (key: string, parts?: RegExp) => plan.paint.push({ key, parts, tone: 'slower', amount: 0.55 })
  const { cold, hot, power, data, broken } = plan.flows
  const z6 = rowZ(HERO_ROW)
  const row = PLACES.filter((place) => place.row === HERO_ROW)
  const rowShot = { low: [-62, 0, z6 - 7] as Vec3, high: [62, 37, z6 + 8] as Vec3, yaw: 0.3, pitch: 0.26, labelsAbove: true }
  plan.hidden.add('glass')
  plan.dimRest = 0.7

  switch (fault) {
    case 'cdu': {
      const pod = target + 1
      const middle = POD_Z[target]
      const [left, stopped, right] = podUnits(pod)
      plan.shot = {
        low: [-30, 0, middle - 30],
        high: [CORRIDOR_X, 40, middle + 30],
        yaw: 0.55,
        pitch: 0.62,
        labelsAbove: true,
      }
      plan.lit = new Set([`pipes ${pod}`, `headers ${pod}`, `cdu ${left}`, `cdu ${stopped}`, `cdu ${right}`])
      plan.hidden.add('tray').add('cross').add('busways').add('feeders')
      lose(`cdu ${stopped}`)
      slow(`cdu ${left}`)
      slow(`cdu ${right}`)
      cold.radius = hot.radius = 0.95
      cold.repeat = hot.repeat = 0.035
      PLACES.filter((place) => place.kind === 'gpu' && podOf(place.row) === pod).forEach(({ n, kind }, i) => {
        plan.lit?.add(`${kind} ${n}`)
        const paths = coolantPaths(n, i % 2 ? left : right)
        cold.paths.push(paths.cold)
        hot.paths.push(paths.hot)
      })
      alert('Stopped', [CDU_X, 22, cduZ(stopped)])
      say('Takes over', [CDU_X, 22, cduZ(right)])
      say('Takes over', [CDU_X, 22, cduZ(left)])
      break
    }
    case 'fan': {
      const stopped = target + 1
      const { x, z } = fanPlace(stopped)
      plan.shot = { low: [-126, 0, -110], high: [126, 40, 110], yaw: x < 0 ? 0.6 : -0.6, pitch: 0.75, labelsAbove: true }
      plan.hidden.add('busways').add('tray').add('cross').add('pipes').add('feeders')
      plan.lit = new Set(['fan', 'gpu', 'support', 'empty'])
      lose(`fan ${stopped}`)
      cold.radius = 0.9
      cold.repeat = 0.025
      cold.bend = 9
      for (let fan = 1; fan <= 6; fan += 1) {
        if (fan === stopped) continue
        slow(`fan ${fan}`)
        const isLeft = fan <= 3
        const rowOf = [2, 4, 6][(fan - 1) % 3]
        for (const rack of isLeft ? [1, 3] : [6, 8]) {
          cold.paths.push(airPaths(fan, placeOf('gpu', rackIn(rowOf, rack)), rack % 3).cold)
        }
        // The next fan wall also covers the row in front of the stopped one.
        if (Math.abs(fanPlace(fan).z - z) < 70 && isLeft === stopped <= 3) {
          const near = [1, 3, 5][(stopped - 1) % 3]
          cold.paths.push(airPaths(fan, placeOf('gpu', rackIn(near, isLeft ? 7 : 2)), 1).cold)
        }
      }
      alert('Stopped', [x, 30, z])
      break
    }
    case 'busway': {
      const letter = BUSWAYS[target].name
      plan.shot = { low: [-72, 0, z6 - 8], high: [40, 38, z6 + 8], yaw: 0.32, pitch: 0.3, labelsAbove: true }
      plan.lit = new Set(['busways 6', ...row.map(keyOf)])
      plan.hidden.add('tray').add('cross').add('pipes')
      lose('busways 6', new RegExp(`^(Busway|Tap-off boxes) ${letter}$`))
      power.radius = 0.4
      power.repeat = 0.04
      broken.radius = 0.4
      broken.repeat = 0.04
      const supports = row.filter(({ kind }) => kind === 'support')
      supports.forEach((place, k) => {
        // The boxes on busways A and C feed the even racks, B and D the odd ones.
        if (k % 2 === target % 2) slow(keyOf(place), /Cabinet/)
      })
      for (const place of row.filter(({ kind }) => kind === 'gpu')) {
        for (let busway = 0; busway < 4; busway += 1) {
          if (busway !== target) power.paths.push(powerPath(place, busway).slice(2))
        }
      }
      alert(`Busway ${letter} is off`, [-40, BUSWAYS[target].y, z6 + BUSWAYS[target].z + 0.6])
      say('Three busways carry the row', [12, 34, z6])
      say('Runs on one feed', [supports[4 + (target % 2)].x, 12, z6 + 5])
      break
    }
    case 'utility': {
      plan.shot = { low: [-126, 0, -133], high: [152, 44, 110], yaw: 0.5, pitch: 0.7, labelsAbove: true }
      // The batteries stand in the power rooms, so everything in the hall stays live.
      power.radius = 0.55
      power.repeat = 0.02
      for (let busway = 0; busway < 4; busway += 1) {
        for (const pod of [1, 2, 3]) {
          for (const at of [pod * 2 - 1, pod * 2]) {
            power.paths.push(powerPath(placeOf('gpu', rackIn(at, 8 - busway)), busway))
          }
        }
      }
      alert('No power from outside', [-76, 41, -133])
      say('Batteries feed every busway', [-76, 41, -30])
      say('Coolant pumps stay on', [CDU_X, 22, cduZ(5)])
      break
    }
    case 'leaf': {
      const leaf = leafAt(HERO, target)
      plan.shot = { low: [-40, 0, z6 - 7], high: [6, 35, z6 + 8], yaw: 0.34, pitch: 0.16, labelsAbove: true }
      plan.lit = new Set([keyOf(leaf.place), `gpu ${HERO}`, 'tray 6'])
      slow(`gpu ${HERO}`, /GPU rack/)
      data.radius = broken.radius = 0.2
      data.repeat = broken.repeat = 0.06
      data.bend = broken.bend = 0.8
      for (let rail = 0; rail < 4; rail += 1) {
        for (const tray of [4, 12]) {
          const path = fiberPath(trayFront(HERO, tray, -1.6 + rail * 0.35), leafAt(HERO, rail), rail)
          if (rail === target) broken.paths.push(path)
          else data.paths.push(path)
        }
      }
      alert('Failed leaf switch', [leaf.place.x, leaf.y, leaf.place.z + 5])
      say('18 GPUs without InfiniBand', [placeOf('gpu', HERO).x, 13, z6 + 6])
      break
    }
    case 'spine': {
      const failed = spineAt(HERO_ROW, target, 2)
      plan.shot = rowShot
      plan.lit = new Set(['tray 6', keyOf(failed.place), keyOf(supportIn(6, 'leaf')), keyOf(supportIn(6, 'leaf', true))])
      data.radius = broken.radius = 0.24
      data.repeat = broken.repeat = 0.04
      data.bend = broken.bend = 0.8
      for (const rack of [2, 7]) {
        const leaf = leafAt(rackIn(6, rack), target)
        for (let spine = 0; spine < 6; spine += 1) {
          const path = fiberPath(leaf, spineAt(HERO_ROW, target, spine), spine % 4)
          if (spine === 2) broken.paths.push(path)
          else data.paths.push(path)
        }
      }
      alert('Failed spine switch', [failed.place.x, failed.y, failed.place.z + 5])
      say('Leaf switches', [supportIn(6, 'leaf').x, 16, z6 + 5])
      say('Leaf switches', [supportIn(6, 'leaf', true).x, 16, z6 + 5])
      break
    }
    case 'ethernet': {
      const place = supportIn(HERO_ROW, 'ethernet')
      const racks = [1, 2, 3, 4].map((rack) => rackIn(HERO_ROW, rack))
      plan.shot = { low: [-62, 0, z6 - 7], high: [4, 36, z6 + 8], yaw: 0.32, pitch: 0.18, labelsAbove: true }
      plan.lit = new Set(['tray 6', keyOf(place), keyOf(supportIn(6, 'storage')), ...racks.map((n) => `gpu ${n}`)])
      data.radius = broken.radius = 0.24
      data.repeat = broken.repeat = 0.05
      data.bend = broken.bend = 0.8
      racks.forEach((n, i) => {
        slow(`gpu ${n}`, /GPU rack/)
        broken.paths.push(fiberPath(trayFront(n, 14), deviceAt(place, 1), i))
        data.paths.push(fiberPath(trayFront(n, 14), deviceAt(place, 0), i))
      })
      data.paths.push(fiberPath(deviceAt(place, 0), deviceAt(supportIn(6, 'storage'), 6), 2))
      const at = unitY(DEVICES.ethernet[1].at + 1)
      alert('Failed Ethernet switch', [place.x, at, place.z + 5])
      say('Storage', [supportIn(6, 'storage').x, 12, z6 + 5])
      say('Four racks on one switch', [placeOf('gpu', racks[2]).x, 12, z6 + 6])
      break
    }
    case 'leak': {
      const place: Place = placeOf('gpu', HERO)
      plan.shot = { low: [-24, 0, z6 - 7], high: [20, 35, z6 + 8], yaw: 0.34, pitch: 0.18, labelsAbove: true }
      plan.lit = new Set(row.filter(({ kind }) => kind === 'gpu').map(keyOf)).add('busways 6')
      lose(keyOf(place))
      power.radius = 0.4
      power.repeat = 0.05
      for (const other of row.filter(({ kind, n }) => kind === 'gpu' && n !== HERO)) {
        for (let busway = 0; busway < 4; busway += 1) power.paths.push(powerPath(other, busway).slice(3))
      }
      alert('Rack without power', [place.x, RACK_HEIGHT * 0.6, z6 + 6])
      say('The other racks keep running', [place.x + 18, 14, z6 + 6])
      break
    }
  }
}
