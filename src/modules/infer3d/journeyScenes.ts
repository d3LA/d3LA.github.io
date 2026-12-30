// What every step of a journey shows: where the camera goes, where light runs and what stands out.
import type { Shot } from '../rack3d/camera'
import { endOf, route, type Cable } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { JOURNEYS, TALKS, TALK_TOKENS } from './journeys'
import { ALL_RACKS, ALL_SERVERS, GPUS, HERO, OUT, PLUGS, PORT, PROCESSOR, TILES, TILE_GB, deep, gpuAt, inServer, isTurned, nvSwitchAt, rackOf, type Opening } from './layout'
import { BALANCER_AT, BORDER_AT, CENTER_SHOT, FIBER_SHOT, GATE_SHOT, HOMEWARD, INSIDE, OUT as WAY, OVER, OVER_PHONE, PANEL_AT, PHONE_SHOT, TO_ENTRY, TOWER_AT, TOWER_SHOT, TRIP_SHOT, WAVE, atRack, siteShot } from './outside/paths'
import type { SiteName } from './outside/layout'
import { GROUND } from './site/layout'
import { AIR_SHOT, AISLE_SHOT, ALL_LINES, BATTERY_AT, BUS_SHOT, COLD, GEAR_AT, GEAR_SHOT, GRID_AT, GRID_SHOT, INTO, OVER_AISLE_SHOT, OVER_UNIT, ROOF_SHOT, TO_ROOF, UNDER_SHOT, UPS_AT, UPS_SHOT, WARM_BACK, WARM_OUT, WARM_SHOT, YARD_SHOT, batteryTo, busTo, cords, feedTo, gearTo, generatorAt, generatorTo, gridTo, transformerAt, transformerTo } from './site/paths'
import { modelGb, notesGb } from './numbers'
import { ENTRY_SHOT, HANDOVER, MEMORY_SHOT, OVER_HANDOVER, BLOCK_SHOT, TO_HERO, back, backOf, boardPath, gpuPathsOf, gpusShot, loadPaths, overRack, pieceShot, rackShot } from './paths'
import { clearBack, clearFloor, fill, heroKey, type InferPlan } from './plan'
import type { State } from './state'

const heroRack = `rack ${rackOf(HERO)}`
const gpuPaths = gpuPathsOf(HERO)
/** One round between the GPUs and the switches. */
const talk: Vec3[][][] = [gpuPaths, gpuPaths.map(back)]
const onTray = (at: Vec3) => inServer(HERO, at, OUT)
/** Air from the cold aisle into the fans of our server. */
const intoHero = [-1.6, -0.8, 0, 0.8, 1.6].flatMap((x) => [-0.4, 1].map((y): Vec3[] => [inServer(HERO, [x, y - 1.6, -11]), inServer(HERO, [x, y, -9.4]), inServer(HERO, [x, y, -7.2])]))
/** What the model and the conversations take on one GPU. */
const MODEL = modelGb(8) / GPUS
const NOTES = (TALKS * notesGb(TALK_TOKENS)) / GPUS

export function addStep(plan: InferPlan, { journey, step }: State) {
  const { scene, count } = JOURNEYS[journey].steps[step]
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const { data, power, cold, hot } = plan.flows
  plan.clearTop = 64
  plan.count = count ?? null
  const light = (cables: Cable[], radius: number, repeat: number, flow = data) => {
    Object.assign(flow, { cables, radius, repeat })
    return cables
  }
  /** `from` and `arrive` say how much of the route is lit at the start and when the camera arrives. */
  const ride = (from: number, to: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
    plan.ride = { via, light: [from, to], tail, speed: 0.62 }
  }
  const open = (opening: Opening, shot: Shot) => {
    plan.open.set(HERO, opening)
    plan.shot = shot
    plan.lit = new Set([heroKey, heroRack])
  }
  /** Light between the GPUs and the switches, which share the work of every layer. */
  const between = (tail: number, flow = data) => {
    Object.assign(flow, { swell: 0, bend: 0.1 })
    light(route(talk), 0.02, 0.35, flow)
    ride(0, 0.4, tail)
  }
  const columns = (model: number, notes: number, reserved = 0) => {
    open('gpus', MEMORY_SHOT)
    plan.tiles = fill('h200', model, notes, reserved)
  }
  /** Lets the tiles from `low` to `high` appear one after the other. */
  const grow = (low: number, high: number, from: number, to: number) => {
    for (let i = low; i < high; i += 1) plan.arrivals.set(`memory ${i + 1}`, from + ((i - low) / Math.max(1, high - low)) * (to - from))
  }
  /** The height of a column that holds this many gigabytes, beside the last GPU of the front row. */
  const beside = (gb: number): Vec3 => {
    const [x, y, z] = gpuAt(4)
    return onTray([x + 0.3, y + 0.1 + (gb / TILE_GB) * 0.1, z + 0.5])
  }
  const modelTiles = Math.round(MODEL / TILE_GB)
  const fullTiles = Math.round((MODEL + NOTES) / TILE_GB)

  /** Light over the land. It gets wider with the distance, so it shows on the map too. */
  const outside = (stages: Vec3[][][], flow = data) => {
    plan.world = 'land'
    Object.assign(flow, { swell: 0.0028, bend: 20 })
    return light(route(stages), 0.3, 0.002, flow)
  }
  /** The light comes in, the roof is gone and the route inside gets its light last. */
  const visit = (name: SiteName, stages: Vec3[][][]) => {
    const cables = outside(stages)
    // The light is thin enough for the racks, and wide enough when the camera is far away.
    Object.assign(data, { radius: 0.05, bend: 2, repeat: 0.01 })
    plan.site = name
    plan.shot = siteShot(name)
    ride(0, endOf(cables, INSIDE), 2.4)
  }

  switch (scene) {
    case 'ask':
      plan.world = 'roof'
      plan.shot = PHONE_SHOT
      Object.assign(data, { swell: 0.0016, bend: 0.4 })
      light(route([[WAVE]]), 0.008, 0.03)
      ride(0, 0.3, 1.6)
      say('The question', [OVER_PHONE[0] + 0.3, OVER_PHONE[1] - 1.7, OVER_PHONE[2]])
      break
    case 'tower':
      outside(WAY.wave)
      plan.shot = TOWER_SHOT
      ride(0, 0.96, 1)
      say('Antennas', TOWER_AT.antennas)
      say('Radios', TOWER_AT.radios)
      break
    case 'carrier':
      visit('carrier', WAY.carrier)
      say('Gateway', atRack('carrier', 2))
      say('DNS servers', atRack('carrier', 4))
      break
    case 'exchange':
      visit('exchange', WAY.exchange)
      say('Phone company', atRack('exchange', 2))
      say('Exchange', atRack('exchange', 4))
      say('The service', atRack('exchange', 6))
      break
    case 'edge':
      visit('edge', WAY.edge)
      say('Router', atRack('edge', 2))
      say('Ends the encryption', atRack('edge', 4))
      break
    case 'fiber': {
      const cables = outside(WAY.fiber)
      plan.shot = CENTER_SHOT
      ride(endOf(cables, 1) * 0.6, 0.97, 1, { shot: FIBER_SHOT, light: 0.42 })
      say('The data center', OVER.center)
      break
    }
    case 'gate': {
      plan.world = 'building'
      plan.shot = GATE_SHOT
      Object.assign(data, { swell: 0.0024, bend: 0.8 })
      light(route(WAY.gate), 0.05, 0.05)
      ride(0, 0.3, 2.4)
      say('Fiber panel', [PANEL_AT[0], 18.6, PANEL_AT[2]])
      say('Router', [BORDER_AT[0], 15, BORDER_AT[2]])
      say('Load balancer', [BALANCER_AT[0], 8, BALANCER_AT[2]])
      break
    }
    case 'door': {
      plan.shot = { ...rackShot(rackOf(HERO)), yaw: 0.06 }
      clearBack(plan, HERO)
      const cables = light(route([...TO_ENTRY, ...TO_HERO]), 0.03, 0.05)
      const at = endOf(cables, 2)
      ride(0, 0.93, 1, { shot: ENTRY_SHOT, light: at })
      say(`Server ${HERO}`, backOf(HERO, 0.8))
      plan.paint.push({ key: heroKey, tone: 'highlight', amount: 0.5, parts: /^Server$/ })
      plan.arrivals.set(heroKey, 0.97)
      break
    }
    case 'inside':
      open('board', pieceShot(HERO, 'board'))
      Object.assign(data, { swell: 0, bend: 0.25 })
      light(route([[boardPath]]), 0.035, 0.2)
      ride(0, 0.3, 2.2)
      say('Network card', onTray([PORT[0], -0.6, deep(100)]))
      say('Processor', onTray(PROCESSOR))
      say('On to the GPUs', onTray(PLUGS))
      break
    case 'read':
      open('gpus', gpusShot(HERO))
      between(2.4)
      say('NVLink switches', onTray(nvSwitchAt(1)))
      break
    case 'first': {
      open('board', pieceShot(HERO, 'board'))
      Object.assign(power, { swell: 0, bend: 0.25 })
      light(route([[back(boardPath)]]), 0.035, 0.2, power)
      ride(0, 0.3, 2)
      say('From the GPUs', onTray(PLUGS))
      say('Out to the person', onTray([PORT[0], -0.6, deep(60)]))
      break
    }
    case 'write':
      open('gpus', gpusShot(HERO))
      between(3)
      say('Eight GPUs, one token', onTray(gpuAt(8)))
      break
    case 'home':
      outside(HOMEWARD, power)
      plan.shot = TRIP_SHOT
      ride(0, 0.25, 4)
      say('The phone', OVER.home)
      say('Front door', OVER.edge)
      say('The data center', OVER.center)
      break
    case 'answer':
      plan.world = 'roof'
      plan.screen = 'reads'
      plan.shot = PHONE_SHOT
      Object.assign(power, { swell: 0.0016, bend: 0.4 })
      light(route([[back(WAVE)]]), 0.008, 0.03, power)
      ride(0, 0.98, 0.6)
      break
    case 'load': {
      columns(MODEL, 0)
      Object.assign(data, { swell: 0, bend: 0.2 })
      const cables = light(route(loadPaths), 0.03, 0.25)
      grow(0, modelTiles, endOf(cables, 1), 0.95)
      ride(0, 0.4, 2.6)
      say('The model', beside(MODEL / 2))
      say('Free', beside(90))
      break
    }
    case 'notes':
      columns(MODEL, TILE_GB)
      between(2.4)
      grow(modelTiles, modelTiles + 1, 0.7, 0.8)
      say('The model', beside(MODEL / 2))
      say('Here the notes begin', beside(MODEL + TILE_GB / 2))
      break
    case 'grow':
      columns(MODEL, NOTES)
      between(4)
      grow(modelTiles + 1, fullTiles, 0.1, 0.95)
      say('The model', beside(MODEL / 2))
      say('Notes of all conversations', beside(95))
      break
    case 'full':
      columns(MODEL, 141 - MODEL)
      for (let i = TILES - 2; i <= TILES; i += 1) plan.paint.push({ key: `memory ${i}`, tone: 'broken', amount: 0.85 })
      between(1.6)
      say('Nothing is free', beside(136))
      break
    case 'blocks': {
      // The middle of the measured range.
      const used = (141 - MODEL) * 0.3
      columns(MODEL, used, 141 - MODEL - used)
      say('Real notes', beside(MODEL + used / 2))
      say('Reserved and empty', beside(110))
      break
    }
    case 'reuse':
      columns(MODEL, NOTES * 0.5)
      for (let i = modelTiles + 4; i <= TILES; i += 1) plan.paint.push({ key: `memory ${i}`, tone: 'faded', amount: 0.35 })
      between(1.6)
      say('Notes that many questions share', beside(MODEL + TILE_GB))
      say('Notes of single conversations', beside(MODEL + NOTES * 0.4))
      break
    case 'one':
      open('gpus', gpusShot(HERO))
      between(2)
      data.repeat = 0.12
      plan.paint.push({ key: heroKey, tone: 'faded', amount: 0.75, parts: /^GPU \d/ })
      say('Most computing power waits', onTray(gpuAt(8)))
      break
    case 'batch':
      open('gpus', gpusShot(HERO))
      between(2.4)
      data.repeat = 0.7
      plan.paint.push({ key: heroKey, tone: 'highlight', amount: 0.6, parts: /^GPU \d/ })
      say('Many conversations in one step', onTray(gpuAt(8)))
      break
    case 'join':
      open('board', pieceShot(HERO, 'board'))
      for (const flow of [data, power]) Object.assign(flow, { swell: 0, bend: 0.25 })
      light(route([[boardPath]]), 0.035, 0.2)
      light(route([[back(boardPath).map(([x, y, z]): Vec3 => [x + 0.34, y, z])]]), 0.035, 0.2, power)
      ride(0, 0.3, 2)
      say('New questions', onTray([PORT[0], -0.6, deep(20)]))
      say('Finished answers', onTray([PORT[0] + 0.5, -0.5, deep(200)]))
      break
    case 'stall':
      open('gpus', gpusShot(HERO))
      between(2.6)
      plan.paint.push({ key: heroKey, tone: 'slower', amount: 0.5, parts: /^GPU \d/ })
      say('Busy with one long question', onTray(gpuAt(8)))
      break
    case 'split': {
      plan.shot = BLOCK_SHOT
      const cables = light(route(HANDOVER), 0.05, 0.05, power)
      ride(0, 0.4, 2.8)
      const [readers, writers] = [ALL_SERVERS.filter((n) => isTurned(rackOf(n))), ALL_SERVERS.filter((n) => !isTurned(rackOf(n)))]
      for (const n of readers) plan.paint.push({ key: `server ${n}`, tone: 'highlight', amount: 0.6, parts: /^Server$/ })
      for (const n of writers) {
        plan.paint.push({ key: `server ${n}`, tone: 'slower', amount: 0.6, parts: /^Server$/ })
        plan.arrivals.set(`server ${n}`, endOf(cables, HANDOVER.length - 1))
      }
      say('InfiniBand switches', OVER_HANDOVER)
      say('This row reads', overRack(2))
      say('This row writes', overRack(ALL_RACKS.length - 1))
      break
    }

    // ---- The power ----

    case 'grid': {
      plan.world = 'land'
      plan.shot = GRID_SHOT
      light(route([ALL_LINES.map(gridTo)]), 0.7, 0.01, power)
      ride(0, 0.3, 2.4)
      say('Power company', GRID_AT)
      say('Transformers', transformerAt(1))
      say('Generators', generatorAt(1))
      break
    }
    case 'gear': {
      plan.world = 'building'
      plan.shot = GEAR_SHOT
      const cables = light(route([[transformerTo(0)], [1, 2, 3, 4].map((block) => gearTo(0, block))]), 0.35, 0.02, power)
      ride(0, endOf(cables, 1) * 0.6, 2.4)
      say('Switchgear', GEAR_AT)
      say('Battery backup', UPS_AT)
      break
    }
    case 'battery':
      plan.world = 'building'
      plan.shot = UPS_SHOT
      light(route([[gearTo(0, 1), batteryTo(0, 1)], [feedTo(0, 1).slice(0, 3)]]), 0.25, 0.04, power)
      ride(0, 0.4, 2)
      say('UPS', UPS_AT)
      say('Batteries', BATTERY_AT)
      break
    case 'outage':
      plan.world = 'land'
      plan.shot = YARD_SHOT
      light(route([ALL_LINES.map(generatorTo)]), 0.5, 0.015, power)
      ride(0, 0.3, 2.6)
      for (const line of ALL_LINES) say(`Generator ${'ABC'[line]}`, generatorAt(line))
      say('Nothing from here', transformerAt(1))
      for (const line of ALL_LINES) plan.paint.push({ key: 'backup 1', tone: 'faded', amount: 0.6, parts: new RegExp(`^Transformer ${'ABC'[line]}$`) })
      break
    case 'bus': {
      plan.shot = BUS_SHOT
      const racks = ALL_RACKS.filter((rack) => !isTurned(rack))
      const cables = light(route([ALL_LINES.map((line) => feedTo(line, 1)), ALL_LINES.flatMap((line) => racks.map((rack) => busTo(line, rack)))]), 0.16, 0.05, power)
      ride(0, endOf(cables, 1) * 0.9, 2.6)
      say('Line A', [-27, 32, 8.6])
      say('Line C', [-27, 32, 14.6])
      say('A box for every rack and line', [15, 31, 13])
      break
    }
    case 'strips': {
      plan.shot = { ...rackShot(rackOf(HERO)), yaw: 0.2 }
      clearBack(plan, HERO)
      Object.assign(power, { swell: 0.0012, bend: 0.16 })
      const cables = light(route([ALL_LINES.map((line) => busTo(line)), cords(ALL_LINES)]), 0.05, 0.25, power)
      ride(0, endOf(cables, 1) * 0.8, 2.4)
      say('Strips A, B and C', backOf(HERO, 5.4))
      say('Six power supplies', backOf(HERO, -1.4))
      break
    }

    // ---- The air ----

    case 'blow': {
      plan.shot = AIR_SHOT
      clearFloor(plan)
      const cables = light(route(COLD), 0.7, 0.04, cold)
      cold.bend = 3
      ride(0, endOf(cables, 1) * 0.6, 2.4)
      say('Air unit', OVER_UNIT(2))
      say('Fans under the floor', [-50, GROUND + 3, 42])
      break
    }
    case 'under': {
      plan.shot = UNDER_SHOT
      clearFloor(plan)
      const cables = light(route(COLD), 0.5, 0.05, cold)
      cold.bend = 2
      ride(endOf(cables, 1) * 0.5, endOf(cables, 1), 2.2)
      say('80 centimeters of space', [-36, GROUND + 4, 10])
      say('Tiles with holes', [0, 0.5, 3])
      break
    }
    case 'aisle':
      plan.shot = AISLE_SHOT
      // The camera stands in the next hall and looks through the wall.
      for (const key of ['air 1', 'hall 2', 'far 2']) plan.hidden.add(key)
      light(route([COLD[1], INTO]), 0.14, 0.08, cold)
      cold.bend = 1.6
      ride(0.2, 0.5, 2.2)
      say('Clear doors and a roof', [24, 24.4, 0])
      say('Cold aisle', [0, 13, 0])
      break
    case 'through':
      plan.shot = { ...pieceShot(HERO, 'front') }
      plan.open.set(HERO, 'front')
      // The camera comes from the next hall, so what it passed stays away.
      for (const key of ['trays 1', 'network 1', 'storage 1', 'aisle 1', 'bus 1', 'other 2', 'air 1', 'hall 2', 'far 2']) plan.hidden.add(key)
      for (const rack of ALL_RACKS) if (isTurned(rack)) plan.hidden.add(`rack ${rack}`)
      for (const n of ALL_SERVERS) if (isTurned(rackOf(n))) plan.hidden.add(`server ${n}`)
      light(route([intoHero]), 0.04, 0.3, cold)
      cold.bend = 0.8
      ride(0, 0.3, 1.8)
      say('24 fans in twelve modules', inServer(HERO, [0.5, 1.4, -7]))
      break
    case 'warm': {
      plan.shot = WARM_SHOT
      for (const key of ['network 1', 'storage 1', 'trays 1']) plan.hidden.add(key)
      const cables = light(route([WARM_OUT, WARM_BACK]), 0.2, 0.05, hot)
      hot.bend = 4
      // First straight up out of the aisle, then around to the back of the servers.
      ride(0, endOf(cables, 1), 2.4, { shot: OVER_AISLE_SHOT, light: 0 })
      say('Hot aisle', [0, 14, 26])
      say('Back into the unit', OVER_UNIT(7))
      break
    }
    case 'roof':
      plan.world = 'land'
      plan.shot = ROOF_SHOT
      light(route([TO_ROOF]), 0.5, 0.02, hot)
      hot.bend = 5
      ride(0, 0.5, 2.4)
      say('Condensers', [-30, 72, -60])
      say('Pipes with refrigerant', [-56, 60, 20])
      break
  }
}
