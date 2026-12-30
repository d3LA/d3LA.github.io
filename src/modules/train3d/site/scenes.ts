// What the steps outside the racks show: the way of the text and the model, the power, the air and the rooms.
import type { Shot } from '../../rack3d/camera'
import { endOf, route, type Cable } from '../../rack3d/tracks'
import type { Vec3 } from '../../rack3d/vector'
import type { SceneName } from '../journeys'
import { ALL_COPIES, FRONT, HERO, OPEN_STAGE, RACK, SERVER_Y, SHELVES, numbersTo, rackOf, rackX, seatOf, unitY, copyPlace, type Area, type Thing } from '../layout'
import { COPY_SHOT, LINE, hero, rackShot } from '../paths'
import type { TrainPlan } from '../plan'
import type { FaultKind } from '../state'
import { BOARD_Z, SMALL_Z } from './gear'
import { AIR, BOARDS, COLD_AISLES, GENERATOR_Z, LOFT, MIDDLE, NETWORK_ROOM, OFFICES, ROOF, ROWS, SUBSTATION, TRANSFORMER_Z, WING, boardX, columnX, hotAisleZ, rowZ } from './layout'
import {
  AISLE_SHOT, APART, AVERAGE, BOARD_SHOT, BOTH_SHOT, CAMPUS_SHOT, CLEANING, CLEAN_OUT, CLEAN_SHOT, CORE, DOWN, DRIVES_SHOT, DRIVE_SHOT, FIBER_SHOT, FRESH, FROM_PANEL, FROM_STORAGE, FROM_WORLD, GRID_SHOT, HALL_SHOT,
  JUDGES, LEARNERS, LINES_IN, LOFT_SHOT, LOOP, MIXED, NETWORK_SHOT, PANEL_AT, PANEL_SHOT, PEOPLE_SHOT, POWER_SHOT, ROOF_SHOT, SIDE_SHOT, STORE_SHOT, STORE_X, SUBSTATION_AT, THROUGH, TOGETHER, TO_BUILDING, TO_STORAGE,
  TO_WORLD, TRANSFORMED, WALLS_SHOT, WARM, WARM_SHOT, WRITERS, YARD_SHOT, back, copiesIn, copiesOf, generated, heroBoard, heroFeed, overBuilding, overClean, overColumn, overDrives, toPanels, toSmall,
} from './paths'
import { BACK_X, DUCT } from './loft'

const TOP = RACK.height
const ALL_BOARDS = numbersTo(BOARDS)
const copyKey = (n: number) => (n === HERO ? 'hero 1' : `copy ${n}`)
/** The copies in our hall. */
const IN_HALL = ALL_COPIES.filter((n) => seatOf(n).hall === 1)

/** What the scenes of this file need again and again. */
function tools(plan: TrainPlan) {
  const { data } = plan.flows
  return {
    say: (text: string, at: Vec3, thing: Thing | null = null, isAlert = false) => {
      plan.labels.push({ text, at, action: thing && { type: 'thing', thing }, isAlert })
    },
    light: (cables: Cable[], radius: number, repeat: number, flow = data) => {
      Object.assign(flow, { cables, radius, repeat })
      return cables
    },
    /** `from` and `arrive` say how much of the route is lit at the start and when the camera arrives. */
    ride: (from: number, arrive: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
      plan.ride = { via, light: [from, arrive], tail, speed: 0.62 }
    },
    paint: (key: string, tone: 'broken' | 'slower' | 'highlight' | 'faded', amount: number, parts?: RegExp) => plan.paint.push({ key, tone, amount, parts }),
  }
}
/** Shows the building from the side, with the cooling floor on top of the hall. */
function cutOpen(plan: TrainPlan) {
  Object.assign(plan.view, { ours: 'loft', aisles: true })
  // From here the next building and the trees would stand in front.
  for (const key of ['shell 3', 'trees 1']) plan.hidden.add(key)
  for (const flow of Object.values(plan.flows)) Object.assign(flow, { bend: 6 })
}
/** Hides what stands between the camera and the back of our row. */
export function clearBehind(plan: TrainPlan) {
  for (const n of IN_HALL) if (copyPlace(n).z < hero.z - 1) plan.hidden.add(copyKey(n))
  plan.hidden.add('gear 1')
}

/** Draws one step of the three journeys around the racks. Returns false when the step belongs to another file. */
export function addSiteStep(plan: TrainPlan, scene: SceneName): boolean {
  const { say, light, ride, paint } = tools(plan)
  const { power, cold, hot } = plan.flows
  switch (scene) {
    // ---- From text to a model ----

    case 'raw':
      plan.view = { ours: 'closed', store: false, aisles: false }
      plan.shot = FIBER_SHOT
      light(route([[FROM_WORLD]]), 4, 0.004)
      ride(0, 0.4, 2.4, { shot: CAMPUS_SHOT, light: 0 })
      say('Storage building', overBuilding(2))
      say('Fiber from outside', FROM_WORLD[0])
      break
    case 'clean':
      plan.view = { ours: 'closed', store: true, aisles: false }
      plan.shot = CLEAN_SHOT
      light(route(CLEANING), 0.9, 0.03)
      ride(0, 0.35, 3)
      ;['Private data out', 'Text out of the page', 'Copies out', 'Noise out', 'Quality check', 'Code and languages'].forEach((text, i) => say(text, overClean(i + 1)))
      break
    case 'tokens':
      plan.view = { ours: 'closed', store: true, aisles: false }
      plan.shot = STORE_SHOT
      light(route([CLEANING.at(-1) ?? [], ...CLEAN_OUT]), 1, 0.02)
      ride(0, 0.45, 2.2)
      say('Servers cut the text into tokens', overClean(6))
      say('Racks with drives', overDrives(1))
      break
    case 'store':
      plan.view = { ours: 'closed', store: true, aisles: false }
      plan.shot = DRIVE_SHOT
      light(route(CLEAN_OUT), 0.12, 0.05)
      ride(0.6, 0.9, 1.4, { shot: DRIVES_SHOT, light: 0.8 })
      say('Flash drives', [STORE_X + columnX(3), TOP * 0.6, rowZ(ROWS - 1) + 5.5])
      break
    case 'load':
      plan.view.store = true
      plan.shot = BOTH_SHOT
      light(route(FROM_STORAGE), 1, 0.012)
      ride(0, 0.4, 2.6)
      say('Storage', overBuilding(2))
      say('Training', overBuilding(1))
      break
    case 'learn': {
      plan.shot = COPY_SHOT
      plan.lit = new Set(['hero'])
      const there = route([...LINE, ...[...LINE].reverse().map((stage) => stage.map(back))])
      light(there, 0.3, 0.06)
      ride(0, 0.3, 2.8)
      paint('server', 'highlight', 0.4, /Server/)
      say('One copy of the model', [hero.x, TOP + 3, hero.z])
      break
    }
    case 'repeat': {
      const cables = light(route([...TOGETHER, ...APART]), 0.8, 0.02)
      ride(0, endOf(cables, 3) * 0.8, 2.4)
      paint('copy', 'highlight', 0.35)
      paint('hero 1', 'highlight', 0.35)
      say('128 copies of the model', [hero.x, TOP + 6, hero.z])
      break
    }
    case 'save':
      plan.view.store = true
      plan.shot = BOTH_SHOT
      light(route(TO_STORAGE), 1, 0.012, power)
      ride(0, 0.4, 2.6)
      say('Training', overBuilding(1))
      say('Storage', overBuilding(2))
      break
    case 'average':
      plan.view.store = true
      plan.shot = { ...DRIVES_SHOT, low: [STORE_X - 260, 0, 40], high: [STORE_X + 260, 44, 170], pitch: 0.5 }
      light(route([AVERAGE]), 0.7, 0.03, power)
      ride(0, 0.35, 2)
      for (const n of [1, 2, 3, 5, 6]) paint('plain 1', 'slower', 0.4, new RegExp(`^Drives ${n}$`))
      paint('plain 1', 'highlight', 0.6, /^Drives 4$/)
      say('Saved states', overDrives(1))
      say('The finished base model', overDrives(3))
      break
    case 'school': {
      plan.isCalm = true
      plan.shot = HALL_SHOT
      const cables = light(route(LOOP), 0.5, 0.03)
      ride(0, endOf(cables, 1), 2.6)
      const mark = (columns: number[], tone: 'highlight' | 'slower', amount: number) => columns.flatMap(copiesIn).forEach((n) => paint(copyKey(n), tone, amount))
      mark(WRITERS, 'highlight', 0.5)
      mark(JUDGES, 'slower', 0.6)
      say('These write answers', overColumn(0))
      say('These score them', overColumn(2))
      say('These learn', overColumn(LEARNERS[1]))
      break
    }
    case 'pack':
      plan.isCalm = true
      plan.shot = { ...rackShot(rackOf(OPEN_STAGE)), labelsAbove: true }
      paint(`server ${OPEN_STAGE}`, 'highlight', 0.65)
      paint(`server ${OPEN_STAGE - 1}`, 'slower', 0.35)
      say('Enough for the small version', [hero.x + rackX(rackOf(OPEN_STAGE)) + 1.6, SERVER_Y[1], hero.z + FRONT])
      say('The large version needs this one too', [hero.x + rackX(rackOf(OPEN_STAGE)) + 1.6, SERVER_Y[0], hero.z + FRONT])
      break
    case 'leave':
      plan.view = { ours: 'closed', store: false, aisles: false }
      plan.shot = FIBER_SHOT
      light(route(TO_WORLD), 4, 0.004, power)
      ride(0.1, 0.45, 2.6)
      say('Storage building', overBuilding(2))
      say('To the servers that answer', FROM_WORLD[0])
      break

    // ---- The power ----

    case 'grid': {
      plan.view = { ours: 'closed', store: false, aisles: false }
      plan.shot = GRID_SHOT
      light(route([LINES_IN, TO_BUILDING]), 3, 0.005, power)
      Object.assign(power, { bend: 14 })
      ride(0, 0.5, 2.6)
      say('Substation', SUBSTATION_AT)
      say('Power lines', [SUBSTATION.x - 380, 300, -3300])
      say('Our building', overBuilding(1))
      break
    }
    case 'boards': {
      plan.shot = POWER_SHOT
      const cables = light(route([TRANSFORMED, ALL_BOARDS.flatMap(toSmall)]), 0.9, 0.025, power)
      ride(0, endOf(cables, 1), 1.8)
      say('Transformer', [boardX(4) - 26, 40, TRANSFORMER_Z])
      say('Main switchboard', [boardX(3), 32, BOARD_Z])
      say('Smaller boards', [boardX(2), 30, SMALL_Z])
      break
    }
    case 'engine':
      plan.shot = YARD_SHOT
      light(route([ALL_BOARDS.map(generated)]), 1, 0.02, power)
      ride(0, 0.4, 1.8)
      paint('yard 1', 'faded', 0.6, /^Transformer/)
      say('Generator', [boardX(3), 52, GENERATOR_Z])
      say('Nothing from here', [boardX(1) - 26, 36, TRANSFORMER_Z])
      break
    case 'panels': {
      plan.shot = { ...HALL_SHOT, low: [-290, 0, -300], yaw: 0.2, pitch: 0.86 }
      const cables = light(route([toSmall(heroBoard), toPanels(heroBoard)]), 0.7, 0.03, power)
      ride(0, endOf(cables, 1), 2.4, { shot: { ...BOARD_SHOT }, light: 0.05 })
      for (const n of copiesOf(heroBoard)) paint(copyKey(n), 'highlight', 0.4)
      paint('server', 'highlight', 0.4, /Server/)
      say('One main switchboard', [boardX(heroBoard), 32, BOARD_Z])
      say('Its twelve rows', [columnX(2), TOP + 8, rowZ(ROWS - 1)])
      break
    }
    case 'panel':
      plan.shot = PANEL_SHOT
      light(route([[heroFeed], ...FROM_PANEL.slice(1)]), 0.35, 0.06, power)
      ride(0.5, 0.8, 1.8)
      say('Panel', [PANEL_AT[0], 14, hero.z + 4])
      say('Eight racks, one copy', [hero.x - 10, TOP + 5, hero.z])
      break
    case 'bar': {
      const rack = rackOf(OPEN_STAGE)
      const x = hero.x + rackX(rack)
      plan.shot = { ...rackShot(rack), low: [x - 3.1, 0, hero.z - 7], high: [x + 3.1, TOP, hero.z - 3], yaw: Math.PI - 0.4, pitch: 0.2 }
      clearBehind(plan)
      const z = hero.z - 4.2
      const shelf = unitY(SHELVES.power[1])
      light(route([[[[x, TOP + 4, z], [x, TOP + 0.3, z], [x - 1.2, TOP - 1, z], [x - 1.2, shelf, z]]], [[[x, shelf, z], [x, SERVER_Y[1], z]], [[x, shelf, z], [x, SERVER_Y[0], z]]]]), 0.09, 0.2, power)
      ride(0, 0.4, 2)
      say('Copper bar', [x, unitY(30), z])
      say('Power shelves', [x + 2, shelf, z])
      break
    }
    case 'gap': {
      const rack = rackOf(OPEN_STAGE)
      const at = (y: number): Vec3 => [hero.x + rackX(rack) - 2.4, y, hero.z + FRONT]
      plan.shot = rackShot(rack)
      // Over the row to its front, so the camera does not cross the panel.
      ride(0, 0, 1.6, { shot: { ...PANEL_SHOT, pitch: 0.85 }, light: 0 })
      paint('hero 1', 'highlight', 0.75, new RegExp(`^Batteries ${rack}$`))
      say('Batteries', at(unitY(SHELVES.battery[1] + 1)))
      say('Power shelves', at(unitY(SHELVES.power[1])))
      break
    }
    case 'limit':
      plan.isCalm = true
      light(route([ALL_BOARDS.flatMap(toSmall), ALL_BOARDS.flatMap(toPanels)]), 0.9, 0.02, power)
      ride(0, 0.4, 2.2)
      paint('copy', 'slower', 0.55)
      paint('spare', 'slower', 0.55)
      paint('hero 1', 'slower', 0.55)
      paint('server', 'slower', 0.55, /Server/)
      say('Our hall', [hero.x, TOP + 6, hero.z])
      break

    // ---- The air ----

    case 'fresh':
      cutOpen(plan)
      plan.shot = LOFT_SHOT
      light(route([FRESH[0]]), 3, 0.012, cold)
      ride(0, 0.5, 1.8)
      say('Slats', [0, ROOF + 4, AIR.slats])
      say('The cooling floor', [40, LOFT + 34, 60])
      break
    case 'filter':
      cutOpen(plan)
      plan.shot = WALLS_SHOT
      light(route([FRESH[0], FRESH[1]]), 2.2, 0.02, cold)
      light(route([[MIXED(BACK_X[0])]]), 2.2, 0.02, hot)
      ride(0.2, 0.6, 1.8)
      say('Slats', [WING.x[0] + 4, LOFT + 44, AIR.slats + 3])
      say('Filters', [WING.x[0] + 4, LOFT + 24, AIR.filters])
      say('Warm air on cold days', [WING.x[0] + 70, DUCT.high + 16, AIR.fans + 8])
      break
    case 'wet':
      cutOpen(plan)
      plan.shot = WALLS_SHOT
      light(route(FRESH), 2.2, 0.02, cold)
      ride(0.5, 0.75, 1.6)
      say('Mist', [WING.x[0] + 4, LOFT + 44, AIR.mist])
      say('Fans', [WING.x[0] + 4, LOFT + 24, AIR.fans])
      break
    case 'down':
      cutOpen(plan)
      plan.shot = SIDE_SHOT
      light(route([FRESH[3], DOWN]), 1.6, 0.02, cold)
      ride(0, 0.4, 2.2)
      say('Fan wall', [WING.x[0] + 6, LOFT + 40, AIR.fans])
      say('Opening in the floor', [columnX(0), LOFT, COLD_AISLES[1]])
      say('Cold aisle', [columnX(0) - 24, 12, COLD_AISLES[1]])
      break
    case 'through':
      cutOpen(plan)
      plan.shot = AISLE_SHOT
      light(route([DOWN.map((path) => path.slice(-2)), THROUGH]), 0.8, 0.03, cold)
      light(route([WARM[0].map(([from, to]): Vec3[] => [from, [to[0], 48, to[2]]])]), 0.8, 0.03, hot)
      ride(0, 0.5, 2)
      say('Cold aisle', [WING.x[0] + 30, 40, 70])
      say('Closed warm aisle', [WING.x[0] + 30, 46, hotAisleZ(3)])
      break
    case 'out':
      cutOpen(plan)
      plan.shot = WARM_SHOT
      light(route(WARM), 1.8, 0.016, hot)
      ride(0, 0.45, 2.2)
      say('Fans to the outside', [WING.x[0], DUCT.high - 4, hotAisleZ(2)])
      say('Back to the slats', [BACK_X[0], DUCT.high + 16, hotAisleZ(1)])
      say('Closed warm aisle', [columnX(0) - 24, 12, hotAisleZ(1)])
      break
    default:
      return false
  }
  return true
}

/** Draws a fault of the building or of the data path. Returns false when the fault belongs to another file. */
export function addSiteFault(plan: TrainPlan, fault: FaultKind): boolean {
  const { say, light, ride, paint } = tools(plan)
  const { data, broken, hot } = plan.flows
  switch (fault) {
    case 'text':
      plan.view.store = true
      plan.shot = BOTH_SHOT
      light(route(FROM_STORAGE), 1, 0.004, data)
      ride(0, 0.4, 3)
      paint('plain 1', 'slower', 0.85, /^Drives 3$/)
      for (const key of ['copy', 'hero 1', 'server']) paint(key, 'slower', 0.35)
      say('These drives are slow', overBuilding(2), null, true)
      say('Everybody waits for text', overBuilding(1))
      return true
    case 'board': {
      plan.shot = { ...HALL_SHOT, low: [-290, 0, -300], yaw: 0.2, pitch: 0.86 }
      paint('gear 1', 'broken', 0.9, new RegExp(`^(Main switchboard|Smaller boards) ${heroBoard}$`))
      for (const n of copiesOf(heroBoard)) paint(copyKey(n), 'broken', 0.55)
      if (copiesOf(heroBoard).includes(HERO)) paint('server', 'broken', 0.55, /Server|GPU/)
      for (const n of ALL_COPIES) if (!copiesOf(heroBoard).includes(n)) paint(copyKey(n), 'slower', 0.25)
      light(route([toSmall(heroBoard), toPanels(heroBoard)]), 0.5, 0.01, broken)
      ride(0, 0.5, 1.6)
      say('This switchboard has failed', [boardX(heroBoard), 32, BOARD_Z], null, true)
      say('Twelve rows go dark', [columnX(2), TOP + 8, rowZ(ROWS - 1)])
      return true
    }
    case 'mist':
      cutOpen(plan)
      plan.shot = SIDE_SHOT
      paint('loft 1', 'broken', 0.8, /^Mist$/)
      light(route([FRESH[3], DOWN]), 1.6, 0.02, hot)
      ride(0, 0.4, 2.2)
      for (const key of ['copy', 'hero 1', 'server']) paint(key, 'slower', 0.3)
      say('No mist', [WING.x[0] + 4, LOFT + 44, AIR.mist], null, true)
      say('The air stays too warm', [columnX(0) - 24, 12, COLD_AISLES[1]])
      return true
  }
  return false
}

/** What Explore shows for a place around the racks. */
export function addArea(plan: TrainPlan, kind: Area) {
  const { say } = tools(plan)
  const to = (place: Thing['kind']): Thing => ({ kind: place, n: 1 })
  switch (kind) {
    case 'campus':
      plan.view = { ours: 'closed', store: false, aisles: false }
      plan.shot = CAMPUS_SHOT
      say('Training building', overBuilding(1), to('building'))
      say('Storage building', overBuilding(2), to('storage'))
      say('Substation', SUBSTATION_AT, to('power'))
      say('Other buildings', overBuilding(4))
      break
    case 'building':
      plan.view = { ours: 'closed', store: false, aisles: false }
      plan.shot = ROOF_SHOT
      say('Halls below, air above', [0, ROOF + 10, 60], to('air'))
      say('Generators', [boardX(1), 60, GENERATOR_Z], to('power'))
      say('Network rooms', [MIDDLE.x, 110, MIDDLE.z], to('network'))
      say('Entrance and dock', [MIDDLE.x, 60, OFFICES.z[1]], to('people'))
      break
    case 'hall':
      plan.shot = HALL_SHOT
      say('Our copy', [hero.x, TOP + 6, hero.z], to('copy'))
      say('First pod', [columnX(1), TOP + 10, rowZ(0)])
      say('Second pod', [columnX(4), TOP + 10, rowZ(0)])
      say('Power room', [boardX(1), 34, BOARD_Z], to('power'))
      say('Network room', [NETWORK_ROOM.x[0] + 30, 34, 60], to('network'))
      break
    case 'storage':
      plan.view = { ours: 'closed', store: true, aisles: false }
      plan.shot = STORE_SHOT
      say('Racks with drives', overDrives(1))
      say('Servers that clean text', overClean(3))
      break
    case 'network':
      plan.shot = { ...NETWORK_SHOT, low: [NETWORK_ROOM.x[0] - 60, 0, MIDDLE.z - 90], pitch: 0.8 }
      say('Switches of our hall', [MIDDLE.x - 24, TOP + 6, 100])
      say('Switches of hall 2', [MIDDLE.x + 24, TOP + 6, 20])
      say('Between all pods', [CORE[0], TOP + 8, CORE[2]])
      break
    case 'power':
      plan.shot = POWER_SHOT
      say('Generators', [boardX(3), 52, GENERATOR_Z])
      say('Transformers', [boardX(4) - 26, 40, TRANSFORMER_Z])
      say('Main switchboards', [boardX(2), 32, BOARD_Z])
      say('Smaller boards', [boardX(1), 30, SMALL_Z])
      break
    case 'air':
      Object.assign(plan.view, { ours: 'loft', aisles: true })
      plan.shot = LOFT_SHOT
      say('Slats', [0, ROOF + 4, AIR.slats])
      say('Fan wall', [150, ROOF, AIR.fans])
      say('Openings to the cold aisles', [120, LOFT + 4, 70])
      say('Channels for warm air', [-80, LOFT + 30, hotAisleZ(2)])
      break
    case 'people':
      plan.shot = PEOPLE_SHOT
      say('Receiving', [255, 26, 240])
      say('Entrance', [345, 26, 240])
      say('Operations', [436, 26, 240])
      break
  }
}
