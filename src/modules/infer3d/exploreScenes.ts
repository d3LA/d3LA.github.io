// What Explore shows for every place.
import type { Vec3 } from '../rack3d/vector'
import { ALL_RACKS, ALL_SERVERS, CHIP_Y, HERO, PIECES, SERVER, SERVER_BACK, STRIP_UNITS, deep, gpuAt, inRoom, inServer, isTurned, keyOf, networkX, nvSwitchAt, rackOf, travelOf, unitY, upperIn, type Thing } from './layout'
import type { SiteName } from './outside/layout'
import { route } from '../rack3d/tracks'
import { BALANCER_AT, BORDER_AT, CENTER_SHOT, FIBER_SHOT, GATE_SHOT, HUT_AT, LONG_EAST, LONG_WEST, OUTWARD, OVER, OVER_PHONE, PANEL_AT, PHONE_SHOT, TOWER_AT, TOWER_SHOT, TRIP_SHOT, WAVE, atRack, siteShot } from './outside/paths'
import { BLOCKS, GROUND, HALLS, blockZ, hallX } from './site/layout'
import { AIR_SHOT, BATTERY_AT, BUILDING_SHOT, COLD, DOCK_SHOT, GEAR_AT, HALL_SHOT, OVER_UNIT, PEOPLE_SHOT, POWER_SHOT, UPS_AT, YARD_SHOT, generatorAt, overRoom, transformerAt } from './site/paths'
import { NETWORK_SHOT, OVER_NETWORK, backOf, chipShot, pieceShot, rackShot, stepsShot } from './paths'
import { clearBack, clearFloor, type InferPlan } from './plan'
import { NETWORK_FRONT, networkY } from './racks'
import type { State } from './state'

/** Light over the land. It gets wider with the distance, so it shows on the map too. */
export function glow(plan: InferPlan, stages: Vec3[][][], swell = 0.0028) {
  Object.assign(plan.flows.data, { cables: route(stages), radius: 0.4, repeat: 0.001, swell, bend: 30 })
  plan.ride = { via: [], light: [0, 0.4], tail: 3, speed: 0.8 }
}

export function addExplore(plan: InferPlan, { thing, server }: State) {
  const say = (text: string, at: Vec3, to: Thing | null = null) =>
    plan.labels.push({ text, at, action: to && { type: 'thing', thing: to } })
  /** A label on a part of the open server that has slid out this far. */
  const part = (text: string, at: Vec3, out: number, to: Thing | null = null) => say(text, inServer(server, at, out), to)
  /** A building on the way without its roof. */
  const open = (name: SiteName, ...racks: [string, number][]) => {
    plan.world = 'land'
    plan.site = name
    plan.shot = siteShot(name)
    for (const [text, rack] of racks) say(text, atRack(name, rack))
  }
  switch (thing.kind) {
    case 'trip':
      plan.world = 'land'
      plan.shot = TRIP_SHOT
      glow(plan, OUTWARD)
      say('Your phone', OVER.home, { kind: 'phone', n: 1 })
      say('Cell tower', OVER.tower, { kind: 'tower', n: 1 })
      say('Phone company', OVER.carrier, { kind: 'carrier', n: 1 })
      say('Internet exchange', OVER.exchange, { kind: 'exchange', n: 1 })
      say('Front door', OVER.edge, { kind: 'edge', n: 1 })
      say('Long fiber', OVER.fiber, { kind: 'fiber', n: 1 })
      say('Data center', OVER.center, { kind: 'center', n: 1 })
      break
    case 'tower':
      plan.world = 'land'
      plan.shot = TOWER_SHOT
      glow(plan, [[WAVE]])
      say('Antennas', TOWER_AT.antennas)
      say('Radios', TOWER_AT.radios)
      say('Power and network', TOWER_AT.cabinet)
      break
    case 'carrier':
      open('carrier', ['Fibers', 1], ['Gateway', 2], ['DNS servers', 4], ['Its own servers', 6])
      break
    case 'exchange':
      open('exchange', ['Phone company', 2], ['Another network', 3], ['Exchange', 4], ['The service', 6])
      break
    case 'edge':
      open('edge', ['Router', 2], ['Load balancers', 3], ['Front end servers', 5])
      break
    case 'fiber':
      plan.world = 'land'
      plan.shot = FIBER_SHOT
      glow(plan, [[LONG_EAST, LONG_WEST]], 0.0016)
      say('Amplifiers inside', [HUT_AT[0], HUT_AT[1] + 50, HUT_AT[2]])
      break
    case 'center':
      plan.world = 'land'
      plan.shot = CENTER_SHOT
      glow(plan, [[LONG_EAST, LONG_WEST]], 0.0016)
      say('Look inside', OVER.center, { kind: 'building', n: 1 })
      break
    case 'building':
      plan.world = 'building'
      plan.shot = BUILDING_SHOT
      say('Our hall', [hallX(1), 34, -60], { kind: 'hall', n: 1 })
      for (let hall = 2; hall <= HALLS; hall += 1) say(`Hall ${hall}`, [hallX(hall), 34, -60])
      say('Fiber room', overRoom('Fiber room west'), { kind: 'gate', n: 1 })
      say('Deliveries', overRoom('Receiving'), { kind: 'dock', n: 1 })
      say('People', overRoom('Entrance'), { kind: 'people', n: 1 })
      say('Power rooms', [hallX(1), 34, -270], { kind: 'power', n: 1 })
      say('Generators', [hallX(3), 40, -455], { kind: 'yard', n: 1 })
      break
    case 'gate':
      plan.world = 'building'
      plan.shot = GATE_SHOT
      say('Fibers end here', [PANEL_AT[0], 18.6, PANEL_AT[2]])
      say('Router', [BORDER_AT[0], 15, BORDER_AT[2]])
      say('Load balancers', [BALANCER_AT[0], 8, BALANCER_AT[2]])
      break
    case 'hall':
      plan.shot = HALL_SHOT
      say('Our block', [0, 32, blockZ(1)], { kind: 'block', n: 1 })
      for (let block = 2; block <= BLOCKS; block += 1) say(`Block ${block}`, [0, 32, blockZ(block)])
      say('Air units', OVER_UNIT(9), { kind: 'air', n: 1 })
      say('Switches', OVER_NETWORK, { kind: 'network', n: 1 })
      break
    case 'air':
      plan.shot = AIR_SHOT
      clearFloor(plan)
      Object.assign(plan.flows.cold, { cables: route(COLD), radius: 0.7, repeat: 0.03, bend: 3 })
      say('Warm air in', OVER_UNIT(2))
      say('Fans under the floor', [-50, GROUND + 3, 42])
      say('Filters', OVER_UNIT(1))
      break
    case 'power':
      plan.world = 'building'
      plan.shot = POWER_SHOT
      say('Switchgear', GEAR_AT)
      say('Battery backup', UPS_AT)
      say('Batteries', [BATTERY_AT[0], BATTERY_AT[1], BATTERY_AT[2] + 28])
      say('Line B', [0, 30, -300])
      say('Line C', [41, 30, -300])
      break
    case 'yard':
      plan.world = 'land'
      plan.shot = YARD_SHOT
      for (const line of [0, 1, 2]) say(`Generator ${'ABC'[line]}`, generatorAt(line))
      say('Transformers', transformerAt(1))
      break
    case 'dock':
      plan.world = 'building'
      plan.shot = DOCK_SHOT
      say('Receiving', overRoom('Receiving'))
      say('Staging', overRoom('Staging room'))
      say('Corridor to the halls', [100, 26, 94])
      break
    case 'people':
      plan.world = 'building'
      plan.shot = PEOPLE_SHOT
      say('Entrance with gates', overRoom('Entrance'))
      say('Operations', overRoom('Operations'))
      break
    case 'block':
      say('Switches', OVER_NETWORK, { kind: 'network', n: 1 })
      say(`Server ${HERO}`, backOf(HERO), { kind: 'server', n: HERO })
      break
    case 'phone':
      plan.world = 'roof'
      plan.shot = PHONE_SHOT
      say('A question', [OVER_PHONE[0] + 0.3, OVER_PHONE[1] - 1.7, OVER_PHONE[2]])
      break
    case 'network': {
      plan.shot = NETWORK_SHOT
      plan.lit = new Set(['network 1', 'trays 1'])
      const at = (rack: number, from: number, units = 1): Vec3 => [networkX(rack) + 1.6, networkY(from, units), NETWORK_FRONT]
      say('For the GPUs', at(1, 8))
      say('Network manager', at(2, 18))
      say('Entry switch', at(4, 30, 2))
      say('Management servers', at(3, 35, 2))
      say('For the storage', at(5, 7))
      say('For management', at(5, 38))
      break
    }
    case 'rack': {
      const upper = upperIn(thing.n)
      plan.shot = rackShot(thing.n)
      clearBack(plan, upper)
      const at = (x: number, y: number): Vec3 => inRoom(thing.n, [x, y, SERVER_BACK + 0.4])
      say('Power strips', at(1.4, unitY(STRIP_UNITS[1] + 1.5)))
      say(`Server ${upper}`, backOf(upper, 0.8), { kind: 'server', n: upper })
      say('Network cables', at(-2.7, unitY(25)))
      say('Power cords', at(2.5, unitY(13)))
      say(`Server ${upper + 8}`, backOf(upper + 8, 0.8), { kind: 'server', n: upper + 8 })
      break
    }
    case 'server': {
      plan.open.set(server, 'all')
      plan.shot = stepsShot(server)
      plan.lit = new Set([keyOf(thing), `rack ${rackOf(server)}`])
      clearBack(plan, server)
      const tray = (text: string, n: number, at: Vec3) => part(text, at, travelOf(PIECES[n - 1], 'all'), { kind: 'tray', n })
      tray('GPUs', 1, gpuAt(8))
      tray('NVLink switches', 1, nvSwitchAt(1))
      tray('Processors', 2, [1.05, -0.6, deep(300)])
      tray('Memory', 2, [-1.83, -0.8, deep(300)])
      tray('Network chips', 2, [-1.07, -0.76, deep(600)])
      tray('Network ports', 2, [0, -0.7, deep(60)])
      tray('Power supplies', 3, [1.1, -1.32, deep(60)])
      break
    }
    case 'tray': {
      const piece = PIECES[thing.n - 1]
      const out = travelOf(piece, piece)
      plan.open.set(server, piece)
      plan.shot = pieceShot(server, piece)
      plan.lit = new Set([`server ${server}`, `rack ${rackOf(server)}`])
      if (piece === 'front') {
        // The other row and everything above the racks would stand in the way.
        const other = ALL_RACKS.filter((rack) => isTurned(rack) !== isTurned(rackOf(server)))
        plan.hidden = new Set([...other.map((rack) => `rack ${rack}`), ...ALL_SERVERS.filter((n) => other.includes(rackOf(n))).map((n) => `server ${n}`), 'trays 1', 'network 1', 'storage 1', 'aisle 1', 'bus 1', ...(isTurned(rackOf(server)) ? [] : ['other 2'])])
        part('12 fan modules', [0.53, 1.2, -SERVER.depth / 2 - 0.1], out)
        part('Flash drives', [1.2, -1.55, -SERVER.depth / 2], out)
        break
      }
      clearBack(plan, server)
      if (piece === 'gpus') {
        part('GPU 8', gpuAt(8), out, { kind: 'gpu', n: 8 })
        part('NVLink switches', nvSwitchAt(1), out)
        part('Plugs to the midplane', [-1.5, 0.2, deep(700)], out)
      } else if (piece === 'board') {
        part('Processor', [1.05, -0.6, deep(300)], out)
        part('Memory', [-1.83, -0.8, deep(300)], out)
        part('PCIe switches', [0.33, -0.66, deep(445)], out)
        part('Network chips for the GPUs', [-1.07, -0.76, deep(600)], out)
        part('Ports to the other servers', [0, -0.7, deep(60)], out)
        part('Network card', [-1.49, -0.7, deep(120)], out)
        part('Boot drives', [1.3, -0.58, deep(90)], out)
      } else {
        part('Six power supplies', [-0.7, -1.34, deep(100)], out)
        part('Inlet', [1.12, -1.5, SERVER.depth / 2], out)
      }
      break
    }
    case 'gpu': {
      plan.open.set(server, 'chips')
      plan.shot = chipShot(server, thing.n)
      clearBack(plan, server)
      const [x, , z] = gpuAt(thing.n)
      const out = travelOf('gpus', 'chips')
      part(`GPU ${thing.n}`, [x, CHIP_Y, z], out)
      part('Memory', [x + 0.2, CHIP_Y, z + 0.12], out)
      part('Power parts', [x - 0.2, CHIP_Y, z - 0.5], out)
      break
    }
  }
}
