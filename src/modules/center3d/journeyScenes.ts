// What every step of a journey shows. The steps of one journey share a route, so the light runs on from
// where it was and the camera follows it across the site.
import { around, type Shot } from '../rack3d/camera'
import { endOf, route, type Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { BUILDING_SHOT, SITE_SHOT, YARD_SHOT, hallShot } from './exploreScenes'
import { JOURNEYS } from './journeys'
import {
  COOLERS,
  HALLS,
  PLANT,
  RACKS_PER_UNIT,
  UNITS,
  blockOf,
  blockPlace,
  hallOf,
  hallPlace,
  inUnit,
  rackPlace,
  switchgearX,
  transformerX,
  unitPlace,
  unitsOf,
} from './layout'
import {
  back,
  batteryToBus,
  boardToRack,
  carrierPath,
  coreToUnit,
  entranceToCore,
  gridToTransformer,
  inBlock,
  leafToSpine,
  loopPath,
  loopToBoard,
  plume,
  pumpToPlant,
  rackToLeaf,
  rackToPump,
  throughPlant,
  toCooler,
  transformerToSwitchgear,
  unitToStorage,
} from './paths'
import type { Channel } from './flows'
import type { CenterPlan } from './plan'
import { PUMP_X, PUMP_Z, SWITCHBOARD, TRANSFORMER_X, TRANSFORMER_Z } from './shapes/block'
import { HERO, HERO_RACK, type State } from './state'

const HALL = hallOf(HERO)
const BLOCK = blockOf(HERO)
const RACKS = Array.from({ length: RACKS_PER_UNIT }, (_, i) => i + 1)
const others = (hall: number) => unitsOf(hall).filter((unit) => unit !== HERO)
const hero = unitPlace(HERO)
const hall = hallPlace(HALL)

// ---- Views the camera passes or stops at ----

const [rackX, , rackZ] = inUnit(HERO, [rackPlace(HERO_RACK).x, 0, rackPlace(HERO_RACK).z])
const RACK_SHOT: Shot = { ...around([rackX + 0.4, 0.2, rackZ], [0.5, 3.1, 1.5]), yaw: 1.12, pitch: 0.2, labelsAbove: true }
const UNIT_SHOT: Shot = { ...around([hero.x, 0, hero.z], [3.6, 3.6, 7.6]), yaw: 0.92, pitch: 0.46, labelsAbove: true }
const LEAVES: Shot = { ...around([hero.x, 2, hero.z + 7], [5, 3, 6]), yaw: 0.6, pitch: 0.5 }
/** From our unit to the network spine. */
const WAY_SHOT: Shot = { low: [-30, 0, -18], high: [hero.x + 8, 9, hero.z + 14], yaw: 0.2, pitch: 0.72, labelsAbove: true }
const HALL_AND_SPINE: Shot = { low: [-30, 0, -18], high: [194, 9, 103], yaw: 0.24, pitch: 0.8, labelsAbove: true }
const CLOSE_TO_SPINE: Shot = { ...around([14, 0, 10], [20, 6, 14]), yaw: 0.3, pitch: 0.55 }
const EAST_CORE: Shot = { ...around([18, 0, 28], [19, 5, 10]), yaw: 0.5, pitch: 0.62, labelsAbove: true }
const gallery = blockPlace(BLOCK)
const GALLERY_SHOT: Shot = { ...around([gallery.x, 0, gallery.z - 33], [19, 4.5, 12]), yaw: 0.42, pitch: 0.6, labelsAbove: true }
const PLANT_SHOT: Shot = { ...around([PLANT.x, 0, -4], [PLANT.halfX, 12, PLANT.halfZ + 6]), yaw: 0.42, pitch: 0.72, labelsAbove: true }
const COOLERS_SHOT: Shot = { ...around([COOLERS.x, 0, -236], [24, 22, 92]), yaw: 0.62, pitch: 0.42, labelsAbove: true }

// ---- The pieces of the routes ----

const inOurUnit = RACKS.map((rack) => rackToLeaf(HERO, rack, rack <= 8 ? (rack - 1) % 3 : 6 + ((rack - 1) % 3)))
const ourWay = [0, 1, 2, 3].map((lane) => leafToSpine(HERO, lane))
const outTo = (units: number[], lanes: number[]) => units.flatMap((unit) => lanes.map((lane) => back(leafToSpine(unit, lane))))

/** The links in our rack, drawn over its front: every tray to the switches in the middle. */
const inRack = Array.from({ length: 9 }, (_, i): Vec3[] => {
  const { x, z } = rackPlace(HERO_RACK)
  const y = i < 5 ? 0.32 + i * 0.1 : 1.32 + (i - 5) * 0.15
  const side = i % 2 ? 1 : -1
  return ([[x + 0.52, y, z + side * 0.1], [x + 0.6, y, z + side * 0.2], [x + 0.6, 0.98, z + side * 0.2], [x + 0.53, 0.98, z]] as Vec3[]).map(
    (point) => inUnit(HERO, point),
  )
})

const request = {
  street: [carrierPath(2)],
  enter: [entranceToCore(2)],
  toUnit: [coreToUnit(2, HERO)],
  toRack: [back(rackToLeaf(HERO, HERO_RACK, 3))],
}

const WIRES = [-1, 0, 1]
const lines = [1, 2, 3, 4].flatMap((n) => WIRES.map((wire) => gridToTransformer(n, wire)))
const toGear = [1, 2, 3, 4].map(transformerToSwitchgear)
const loop = loopPath(HALL)
/** The part of the loop from its start to our block. */
const ourLoop = [...loop.out, ...loop.along.slice(1)]
const boards = TRANSFORMER_X.map((_, k) => loopToBoard(BLOCK, k))
const toRacks = RACKS.map((rack) => boardToRack(HERO, rack, rack % 4))

const warm = {
  racks: RACKS.map((rack) => rackToPump(HERO, rack, rack % 6)),
  pumps: PUMP_X.map((_, pump) => pumpToPlant(BLOCK, pump)),
  plant: [throughPlant(1, hero.z)],
  coolers: coolerRows((column, row) => toCooler(1, column, row)),
  air: coolerRows((column, row) => plume(1, column, row)),
}
const cold = {
  coolers: coolerRows((column, row) => back(toCooler(1, column, row, true))),
  plant: [back(throughPlant(1, hero.z, true))],
  pumps: PUMP_X.map((_, pump) => back(pumpToPlant(BLOCK, pump, true))),
  racks: RACKS.map((rack) => back(rackToPump(HERO, rack, rack % 6, true))),
}
function coolerRows(path: (column: number, row: number) => Vec3[]) {
  return [0, 1, 2, 3].flatMap((column) => [2, 7, 12, 17].map((row) => path(column, row + column)))
}

export function addStep(plan: CenterPlan, { journey, step }: State) {
  const { scene, count } = JOURNEYS[journey].steps[step]
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  plan.nearUnit = HERO
  plan.dimRest = 0.72
  plan.clearTop = 64
  plan.count = count ?? null
  plan.isClose = true

  /** Light on a route. It keeps a width that a visitor can see from any distance. */
  const light = (channel: Channel, cables: Cable[], repeat = 0.02, bend = 1.2) => {
    Object.assign(plan.flows[channel], { cables, repeat, bend, radius: 0.03, swell: 0.0012 })
    return cables
  }
  /** Marks where a piece of the route ends, from 0 to 1. */
  const ride = (from: number, arrive: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
    plan.ride = { via, light: [from, arrive], tail, speed: 0.62 }
  }
  const lit = (...keys: string[]) => {
    plan.lit = new Set(['building', ...keys])
  }
  const units = (list: number[]) => list.map((unit) => `unit ${unit}`)

  switch (scene) {
    case 'rack':
      plan.shot = RACK_SHOT
      lit(`unit ${HERO}`, `inside ${HALL}`)
      light('data', route([inRack]), 1.4, 0.05)
      Object.assign(plan.flows.data, { radius: 0.008, swell: 0.0012 })
      ride(0, 0.1, 1.6, { shot: hallShot(HALL), light: 0 }, { shot: UNIT_SHOT, light: 0 })
      say('72 GPUs in 18 trays', inUnit(HERO, [2, 1.9, rackPlace(HERO_RACK).z]))
      say('9 NVLink switch trays', inUnit(HERO, [2, 1, rackPlace(HERO_RACK).z]))
      break
    case 'unit': {
      plan.shot = UNIT_SHOT
      lit(`unit ${HERO}`, `inside ${HALL}`)
      light('data', route([inOurUnit]), 0.35, 0.3)
      ride(0, 0.45, 1.6, { shot: RACK_SHOT, light: 0.05 })
      say('Our rack', inUnit(HERO, [2, 2.3, rackPlace(HERO_RACK).z]))
      say('Leaf switches', inUnit(HERO, [2.3, 2.3, 2.7]))
      break
    }
    case 'way': {
      plan.shot = WAY_SHOT
      lit(`unit ${HERO}`, `inside ${HALL}`, 'spine')
      const cables = light('data', route([inOurUnit, ourWay]), 0.05)
      const before = endOf(cables, 1)
      plan.joins = before
      ride(before, 0.97, 0.7, { shot: LEAVES, light: before + 0.05 })
      say('Our unit', [hero.x, 3, hero.z])
      say('Fiber route of hall 4', [80, 5, hall.z])
      say('Network spine', [6, 4, 10])
      break
    }
    case 'hall': {
      plan.shot = HALL_AND_SPINE
      lit(`inside ${HALL}`, 'spine', ...units(unitsOf(HALL)))
      const cables = light('data', route([inOurUnit, ourWay, outTo(others(HALL), [0])]), 0.04)
      const before = endOf(cables, 2)
      plan.joins = before
      ride(before, before + 0.08, 3, { shot: CLOSE_TO_SPINE, light: before })
      say('Our unit', [hero.x, 3, hero.z])
      say('Hall 4, 24 units', [176, 4, 80])
      say('Network spine', [6, 4, 10])
      break
    }
    case 'site': {
      plan.shot = BUILDING_SHOT
      lit('spine', 'unit', 'inside')
      const rest = [1, 2, 3].flatMap(unitsOf)
      const cables = route([inOurUnit, ourWay, outTo(rest, [0])])
      const before = endOf(cables, 2)
      plan.joins = before
      // Our own hall is lit already.
      for (const path of outTo(others(HALL), [0])) cables.push({ path, before: cables[cables.length - 1].before, span: [0, before] })
      light('data', cables, 0.03)
      plan.flows.data.swell = 0.0008
      ride(before, before + 0.05, 3.4)
      for (let n = 1; n <= HALLS; n += 1) {
        const { x, z } = hallPlace(n)
        say(`Hall ${n}`, [x + 30, 4, z])
      }
      say('Network spine', [0, 4, 0])
      break
    }
    case 'answer':
      plan.shot = { ...BUILDING_SHOT, yaw: -0.3, pitch: 0.7 }
      lit('spine', 'unit', 'inside')
      light('data', route([outTo(Array.from({ length: UNITS }, (_, i) => i + 1), [1])]), 0.03)
      plan.flows.data.swell = 0.0008
      ride(0, 0.16, 3.6)
      say('96 units, 110,592 GPUs', [116, 4, 55])
      break
    case 'storage': {
      plan.shot = { low: [-38, 0, -84], high: [hero.x + 6, 9, hero.z + 12], yaw: -0.2, pitch: 0.8, labelsAbove: true }
      lit(`unit ${HERO}`, `inside ${HALL}`, 'spine')
      light('data', route([[back(request.toRack[0])], [0, 1, 2, 3].map((lane) => unitToStorage(HERO, lane))]), 0.05)
      ride(0.02, 0.9, 1, { shot: LEAVES, light: 0.08 })
      say('Our unit', [hero.x, 3, hero.z])
      say('Storage racks', [0, 3, -60])
      break
    }

    case 'street': {
      plan.shot = { low: [-40, 0, -70], high: [226, 10, 246], yaw: 0.5, pitch: 0.62, labelsAbove: true }
      lit('entrance', 'spine')
      light('data', route([request.street]), 0.03, 6)
      ride(0, 0.55, 1.8, { shot: { ...around([5, 0, 300], [70, 10, 60]), yaw: 0.3, pitch: 0.5 }, light: 0.06 })
      say('From the street', [5, 1, 330])
      say('Under the open lane', [130, 1, 3])
      say('Network core', [10, 4, 40])
      break
    }
    case 'meet': {
      plan.shot = EAST_CORE
      lit('entrance', 'spine')
      const cables = light('data', route([request.street, request.enter]), 0.1)
      const before = endOf(cables, 1)
      ride(before - 0.05, 0.99, 0.6)
      say('Fiber entrance', [33, 3, 26])
      say('Tenant network', [6, 3, 32])
      break
    }
    case 'tenant': {
      plan.shot = { low: [-4, 0, 16], high: [hero.x + 8, 8, hero.z + 14], yaw: 0.3, pitch: 0.72, labelsAbove: true }
      lit('spine', `unit ${HERO}`, `inside ${HALL}`)
      const cables = light('data', route([request.street, request.enter, request.toUnit, request.toRack]), 0.06)
      const before = endOf(cables, 2)
      ride(before, 0.99, 0.7, { shot: { ...EAST_CORE, yaw: 0.3 }, light: before + 0.03 })
      say('Tenant network', [6, 3, 32])
      say('Our unit', [hero.x, 3, hero.z])
      break
    }
    case 'reply':
      plan.shot = RACK_SHOT
      lit(`unit ${HERO}`, `inside ${HALL}`)
      light('data', route([inRack]), 1.4, 0.05)
      Object.assign(plan.flows.data, { radius: 0.008, swell: 0.0012 })
      ride(0, 0.2, 1.4, { shot: UNIT_SHOT, light: 0 })
      say('72 GPUs share every token', inUnit(HERO, [2, 1.9, rackPlace(HERO_RACK).z]))
      break
    case 'leave':
      plan.shot = { ...SITE_SHOT, low: [-230, 0, -150], high: [230, 10, 250], yaw: 0.24 }
      lit('spine', 'entrance', `unit ${HERO}`, `inside ${HALL}`)
      light('data', route([request.toRack.map(back), request.toUnit.map(back), request.enter.map(back), request.street.map(back)]), 0.03)
      ride(0, 0.6, 1.8, { shot: UNIT_SHOT, light: 0.01 })
      say('Our unit', [hero.x, 3, hero.z])
      say('Back to the street', [120, 1, 239])
      say('Second entrance', [-33, 4, -28])
      break

    case 'grid': {
      plan.shot = { ...YARD_SHOT, low: [-110, 0, -372], high: [110, 26, -226], pitch: 0.46 }
      lit('substation')
      light('power', route([lines]), 0.03, 2)
      ride(0, 0.45, 2.2)
      say('Lines from the grid', [39, 28, -360])
      say('Grid transformers', [transformerX(3), 7, -262])
      break
    }
    case 'switchgear': {
      plan.shot = { low: [-124, 0, -276], high: [124, 14, -166], yaw: 0.32, pitch: 0.62, labelsAbove: true }
      lit('substation', 'switchgear', 'battery', 'generators')
      const cables = route([lines, toGear])
      const before = endOf(cables, 1)
      for (const side of [-1, 1]) for (const column of [0, 2, 4]) cables.push({ path: batteryToBus(side, column), before: 0, span: [before, 1] })
      light('power', cables, 0.04)
      plan.joins = before
      ride(before, 0.9, 1.6)
      say('Main switchgears', [0, 9, -194])
      say('Batteries', [-96, 4, -194])
      say('Standby generators', [47, 5, -194])
      break
    }
    case 'loop': {
      plan.shot = { low: [-26, 0, -216], high: [212, 9, 103], yaw: 0.34, pitch: 0.82, labelsAbove: true }
      lit('switchgear', `inside ${HALL}`, ...[19, 20, 21, 22, 23, 24].map((n) => `block ${n}`))
      light('power', route([[ourLoop]]), 0.03, 3)
      ride(0, 0.72, 1.8, { shot: { low: [-26, 0, -214], high: [60, 10, -140], yaw: 0.4, pitch: 0.7 }, light: 0.06 })
      say(`Main switchgear ${HALL}`, [switchgearX(HALL), 6, -186])
      say('Hall 4', [hall.x + 20, 3, hall.z])
      say('34.5 kV loop', [201, 1.5, -60])
      break
    }
    case 'gallery':
      plan.shot = GALLERY_SHOT
      lit(`block ${BLOCK}`, `inside ${HALL}`)
      light('power', route([boards]), 0.12, 0.6)
      plan.joins = 0.5
      ride(0, 0.6, 1.4)
      say('34.5 kV switchboard', inBlock(BLOCK, [SWITCHBOARD.x, 3.3, SWITCHBOARD.z]))
      say('Transformers', inBlock(BLOCK, [TRANSFORMER_X[2], 3.4, TRANSFORMER_Z]))
      say('480 V switchboards', inBlock(BLOCK, [TRANSFORMER_X[3], 2.6, -35.4]))
      break
    case 'busway': {
      plan.shot = UNIT_SHOT
      lit(`block ${BLOCK}`, `inside ${HALL}`, `unit ${HERO}`)
      const cables = light('power', route([boards, toRacks]), 0.2, 0.4)
      const before = endOf(cables, 1)
      plan.joins = 0.8
      ride(before, 0.95, 1.2, { shot: { ...around([gallery.x + 4, 0, gallery.z - 24], [12, 4, 10]), yaw: 0.6, pitch: 0.5 }, light: before + 0.2 })
      say('Busways', inUnit(HERO, [1.6, 3.2, -8]))
      say('Power shelves in every rack', inUnit(HERO, [2, 2.2, rackPlace(HERO_RACK).z]))
      break
    }

    case 'warm':
      plan.shot = UNIT_SHOT
      lit(`unit ${HERO}`, `inside ${HALL}`)
      light('hot', route([warm.racks]), 0.25, 0.3)
      ride(0, 0.4, 1.4, { shot: hallShot(HALL), light: 0 })
      say('GPU racks', inUnit(HERO, [2, 2.3, rackPlace(HERO_RACK).z]))
      say('Warm liquid', inUnit(HERO, [0.45, 3.6, -7]))
      break
    case 'pump': {
      plan.shot = { ...around([gallery.x, 0, gallery.z - 24], [17, 5, 9]), yaw: 0.36, pitch: 0.52, labelsAbove: true }
      lit(`block ${BLOCK}`, `inside ${HALL}`, `unit ${HERO}`)
      const cables = light('hot', route([warm.racks, warm.pumps]), 0.1, 0.4)
      const before = endOf(cables, 1)
      ride(before * 0.5, before + 0.06, 1.2)
      say('Coolant units', inBlock(BLOCK, [PUMP_X[3], 2.8, PUMP_Z]))
      say('Water of the site', inBlock(BLOCK, [PUMP_X[5], 5.8, -29.6]))
      break
    }
    case 'bridge': {
      plan.shot = { low: [hero.x - 24, 0, -34], high: [292, 12, 68], yaw: 0.3, pitch: 0.7, labelsAbove: true }
      lit(`block ${BLOCK}`, `inside ${HALL}`, 'bridges', 'plant 2')
      const cables = light('hot', route([warm.racks, warm.pumps, warm.plant]), 0.05, 0.8)
      ride(endOf(cables, 1), endOf(cables, 2), 0.8)
      say('Our block', [gallery.x, 4, gallery.z - 26])
      say('Pipe bridge', [211, 6, 25])
      say('Cooling plant', [PLANT.x, 9, 0])
      break
    }
    case 'plant': {
      plan.shot = PLANT_SHOT
      lit('plant 2', 'coolers 2', 'bridges')
      const cables = light('hot', route([warm.pumps, warm.plant]), 0.05, 1)
      ride(endOf(cables, 1) - 0.05, 0.85, 1.2)
      say('Chillers', [PLANT.x + 14, 5, -16])
      say('Pumps', [PLANT.x, 3, 30])
      say('To the dry coolers', [PLANT.x, 9, -50])
      break
    }
    case 'coolers': {
      plan.shot = COOLERS_SHOT
      lit('coolers 2', 'plant 2')
      const cables = light('hot', route([warm.plant, warm.coolers, warm.air]), 0.04, 1)
      ride(endOf(cables, 1) - 0.12, 0.9, 1.6)
      say('Warm water in', [COOLERS.x - 9, 3, -150])
      say('Warm air out', [COOLERS.x + 5, 25, -240])
      break
    }
    case 'cool': {
      plan.shot = { low: [hero.x - 24, 0, -330], high: [292, 12, 68], yaw: 0.36, pitch: 0.78, labelsAbove: true }
      lit(`block ${BLOCK}`, `inside ${HALL}`, `unit ${HERO}`, 'bridges', 'plant 2', 'coolers 2')
      light('cold', route([cold.coolers, cold.plant, cold.pumps, cold.racks]), 0.03, 1)
      ride(0, 0.6, 2)
      say('Dry coolers', [COOLERS.x, 5, -240])
      say('Cooling plant', [PLANT.x, 9, 0])
      say('Our unit', [hero.x, 3, hero.z])
      break
    }
  }
}
