// Where the camera goes in Explore, what stands out and which labels show.
import type { Shot } from '../rack3d/camera'
import type { Vec3 } from '../rack3d/vector'
import {
  BASIN,
  COOLERS,
  HALL,
  HALLS,
  PLANT,
  ROOMS,
  SPINE,
  SWITCHGEAR,
  WALL_HEIGHT,
  YARD,
  blockOf,
  blockPlace,
  blocksOf,
  hallOf,
  hallPlace,
  inUnit,
  keyOf,
  unitPlace,
  unitsOf,
  type Thing,
} from './layout'
import type { CenterPlan } from './plan'
import { PUMP_X, SWITCHBOARD, TRANSFORMER_X, TRANSFORMER_Z } from './shapes/block'
import type { State } from './state'

export const SITE_SHOT: Shot = {
  low: [-300, 0, -340],
  high: [300, 12, 190],
  yaw: 0.36,
  pitch: 0.74,
  labelsAbove: true,
}
export const BUILDING_SHOT: Shot = {
  low: [-206, 0, -114],
  high: [206, 14, 122],
  yaw: 0.34,
  pitch: 0.78,
  labelsAbove: true,
}
export const YARD_SHOT: Shot = {
  low: [-128, 0, -334],
  high: [128, 16, -164],
  yaw: 0.42,
  pitch: 0.5,
  labelsAbove: true,
}

/** A box around a place, for the camera. */
export const around = ([x, y, z]: Vec3, [dx, dy, dz]: Vec3): Pick<Shot, 'low' | 'high'> => ({
  low: [x - dx, Math.max(0, y - dy), z - dz],
  high: [x + dx, y + dy, z + dz],
})

export function hallShot(hall: number): Shot {
  const { x, z } = hallPlace(hall)
  return { ...around([x, 0, z], [HALL.x, 10, HALL.z]), yaw: 0.3, pitch: 0.74, labelsAbove: true }
}
export function unitShot(unit: number): Shot {
  const { x, z } = unitPlace(unit)
  return { ...around([x, 0, z], [4.4, 3.6, 8.4]), yaw: 0.86, pitch: 0.5, labelsAbove: true }
}

export function addExplore(plan: CenterPlan, { thing }: State) {
  const { kind, n } = thing
  const say = (text: string, at: Vec3, to: Thing | null = null) =>
    plan.labels.push({ text, at, action: to && { type: 'thing', thing: to } })
  const light = (...keys: string[]) => {
    plan.lit = new Set(keys)
  }
  plan.isClose = !['site', 'building'].includes(kind)
  switch (kind) {
    case 'site':
      plan.shot = SITE_SHOT
      say('Substation', [0, 14, -292], { kind: 'substation', n: 1 })
      say('Batteries', [-96, 5, -194], { kind: 'battery', n: 1 })
      say('Dry coolers', [COOLERS.x, 6, -250], { kind: 'coolers', n: 2 })
      say('Cooling plant', [PLANT.x, PLANT.height, 0], { kind: 'plant', n: 2 })
      say('Hall 3', [-116, WALL_HEIGHT, 55], { kind: 'hall', n: 3 })
      say('Network spine', [0, WALL_HEIGHT, 0], { kind: 'spine', n: 1 })
      break
    case 'building':
      plan.shot = BUILDING_SHOT
      for (let hall = 1; hall <= HALLS; hall += 1) {
        const { x, z } = hallPlace(hall)
        say(`Hall ${hall}`, [x, 3, z], { kind: 'hall', n: hall })
      }
      say('Network spine', [0, 4, 0], { kind: 'spine', n: 1 })
      say('Entrance', [0, 8, 118], { kind: 'offices', n: 1 })
      break
    case 'hall': {
      const { x, z, side } = hallPlace(n)
      plan.shot = hallShot(n)
      light(`hall ${n}`, `inside ${n}`, 'building', ...unitsOf(n).map((unit) => `unit ${unit}`), ...blocksOf(n).map((b) => `block ${b}`))
      const [first] = unitsOf(n)
      const near = unitPlace(first + 5)
      say('One unit, 1,152 GPUs', [near.x, 3, near.z], { kind: 'unit', n: first + 5 })
      say('Electrical gallery', [x + side * 20, 3, z - 39], { kind: 'block', n: blocksOf(n)[2] })
      say('Mechanical gallery', [x - side * 20, 3, z + 25], { kind: 'block', n: blocksOf(n)[4] })
      say('Fibers to the center', [x - side * 62, 5, z], { kind: 'spine', n: 1 })
      break
    }
    case 'unit': {
      plan.shot = unitShot(n)
      plan.nearUnit = n
      light('building', `inside ${hallOf(n)}`, `unit ${n}`)
      say('16 GPU racks', inUnit(n, [1.6, 2.6, -4.2]))
      say('Network racks', inUnit(n, [1.8, 2.6, 4.2]))
      say('Coolant pipes', inUnit(n, [0.45, 3.6, -6.5]), { kind: 'block', n: blockOf(n) })
      say('Fiber trays', inUnit(n, [-1.85, 3, 7.4]), { kind: 'spine', n: 1 })
      break
    }
    case 'block': {
      const { x, z, turned } = blockPlace(n)
      const side = turned ? -1 : 1
      plan.shot = { ...around([x, 0, z - side * 31], [20, 5, 14.5]), yaw: 0.5, pitch: 0.62, labelsAbove: true }
      light('building', `inside ${Math.ceil(n / 6)}`, `block ${n}`)
      const at = (px: number, py: number, pz: number): Vec3 => [x + side * px, py, z + side * pz]
      say('Transformers', at(TRANSFORMER_X[1], 3.6, TRANSFORMER_Z))
      say('34.5 kV switchboard', at(SWITCHBOARD.x, 3.4, SWITCHBOARD.z))
      say('Coolant units', at(PUMP_X[4], 3, -26.6))
      say('Air handlers', at(-7.5, 3.8, -20.4))
      break
    }
    case 'spine':
      plan.shot = { low: [-40, 0, -24], high: [40, 8, 24], yaw: 0.34, pitch: 0.6, labelsAbove: true }
      light('spine', 'building')
      say('Switch racks', [12, 3, 14])
      say('From halls 1 and 2', [-24, 5, -20], { kind: 'hall', n: 1 })
      say('From halls 3 and 4', [24, 5, 20], { kind: 'hall', n: 4 })
      break
    case 'core': {
      const s = n === 1 ? -1 : 1
      plan.shot = { ...around([0, 0, s * 52], [39, 8, 33]), yaw: 0.34, pitch: 0.66, labelsAbove: true }
      light('spine', 'building', 'entrance')
      say('Fiber entrance', [s * 32, 4, s * 28])
      say(n === 1 ? 'Storage' : 'Control servers', [0, 3, s * 62])
      say('Tenant network', [-8, 3, s * 34])
      break
    }
    case 'substation':
      plan.shot = YARD_SHOT
      light('substation', 'switchgear')
      say('Lines from the grid', [39, 28, -340])
      say('Grid transformers', [26, 6, -262])
      say('Main switchgear', [0, 9, -194], { kind: 'switchgear', n: 1 })
      break
    case 'switchgear':
      plan.shot = {
        ...around([0, 0, (SWITCHGEAR.north + SWITCHGEAR.south) / 2], [26, 10, 22]),
        yaw: 0.44,
        pitch: 0.72,
        labelsAbove: true,
      }
      light('switchgear', 'substation')
      for (let k = 1; k <= 4; k += 1) say(`Switchgear ${k}`, [(k - 2.5) * 11, 4, -196 + (k % 2) * 12])
      break
    case 'battery':
    case 'generators':
      plan.shot = {
        ...around([0, 0, (YARD.north + YARD.south) / 2], [128, 8, 32]),
        yaw: 0.3,
        pitch: 0.5,
        labelsAbove: true,
      }
      light('battery', 'generators', 'switchgear')
      say('Batteries', [-96, 4, -194], { kind: 'battery', n: 1 })
      say('Generators', [47, 5, -194], { kind: 'generators', n: 1 })
      say('Main switchgear', [0, 9, -194], { kind: 'switchgear', n: 1 })
      break
    case 'plant': {
      const s = n === 1 ? -1 : 1
      plan.shot = { ...around([s * PLANT.x, 0, 0], [PLANT.halfX, 14, PLANT.halfZ]), yaw: 0.4, pitch: 0.72, labelsAbove: true }
      light(keyOf(thing), 'bridges')
      say('Chillers', [s * PLANT.x + 14, 5, -16])
      say('Pumps', [s * PLANT.x, 3, 30])
      say('Water to the halls', [s * 211, 6, 25], { kind: 'hall', n: s < 0 ? 3 : 4 })
      break
    }
    case 'coolers': {
      const s = n === 1 ? -1 : 1
      const middle = (COOLERS.north + COOLERS.south) / 2
      plan.shot = { ...around([s * COOLERS.x, 0, middle + 20], [26, 9, 112]), yaw: 0.6, pitch: 0.5, labelsAbove: true }
      light(keyOf(thing), 'plant')
      say('Fans pull air over the fins', [s * COOLERS.x, 5, middle])
      say('Pipes to the plant', [s * COOLERS.x, 3, -100], { kind: 'plant', n })
      break
    }
    case 'basin': {
      const s = n === 1 ? -1 : 1
      plan.shot = { ...around([s * BASIN.x, 0, (BASIN.north + BASIN.south) / 2], [40, 5, 78]), yaw: 0.4, pitch: 0.55, labelsAbove: true }
      light('land')
      break
    }
    case 'offices':
      plan.shot = { ...around([0, 0, 108], [40, 9, 30]), yaw: 0.3, pitch: 0.6, labelsAbove: true }
      light('offices', 'building')
      say('Operations center', [0, 4, ROOMS.offices[0] + 10])
      say('Main entrance', [0, 6, SPINE.south + 6])
      break
    case 'loading':
      plan.shot = { ...around([0, 0, SPINE.north - 4], [36, 8, 22]), yaw: Math.PI - 0.4, pitch: 0.42, labelsAbove: true }
      light('building')
      say('Trucks bring the racks', [16.5, 4, SPINE.north - 9])
      break
  }
}
