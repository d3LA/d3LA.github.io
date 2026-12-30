// What Run it and Break something show.
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { ALL_RACKS, ALL_SERVERS, GPUS, HERO, OUT, SERVERS, TILES, TILE_GB, gpuAt, inServer, isTurned, rackOf } from './layout'
import { CHIPS, BLOCK_RATE, budget, glassMs, SERVER_RATE, conversations, freeGb, modelGb, notesGb, readSeconds, seconds, waitAfter, whole, writeSeconds } from './numbers'
import { BLOCK_SHOT, MEMORY_SHOT, OVER_NETWORK, TO_NETWORK, back, gpuPathsOf, gpusShot, overRack, toServers } from './paths'
import { AT_NEXT_DOOR, CUT_SHOT, DOOR_SHOT, EXCHANGE_IN, INSIDE, LONG_EAST, LONG_WEST, OUT as WAY, OUTWARD, OVER, OVER_WEST, TO_NEXT_DOOR, TRIP_SHOT, atRack, siteShot } from './outside/paths'
import { AIR_UNITS } from './site/layout'
import { AIR_SHOT, ALL_LINES, BUS_SHOT, COLD, OVER_UNIT, YARD_SHOT, busTo, feedTo, generatorAt, generatorTo, transformerAt } from './site/paths'
import { clearFloor, fill, heroKey, type InferPlan } from './plan'
import type { State } from './state'
import { ANSWER } from './systems'

const onTray = (at: Vec3) => inServer(HERO, at, OUT)
const beside = (gb: number): Vec3 => {
  const [x, y, z] = gpuAt(4)
  return onTray([x + 0.3, y + 0.1 + (gb / TILE_GB) * 0.1, z + 0.5])
}
/** The servers that a router would fill first: from the front row to the back. */
const ORDER = [...ALL_SERVERS].sort((a, b) => Number(b > SERVERS / 2) - Number(a > SERVERS / 2) || a - b)

function talk(plan: InferPlan, repeat: number, tail = 1.6) {
  const paths = gpuPathsOf(HERO)
  Object.assign(plan.flows.data, { cables: route([paths, paths.map(back)]), radius: 0.02, repeat, swell: 0, bend: 0.1 })
  plan.ride = { via: [], light: [0, 0.4], tail, speed: 0.8 }
}
function openHero(plan: InferPlan) {
  plan.open.set(HERO, 'gpus')
  plan.shot = gpusShot(HERO)
  plan.lit = new Set([heroKey, `rack ${rackOf(HERO)}`])
}
/** The whole block with light on its way to these servers. */
function rush(plan: InferPlan, servers: number[], repeat: number) {
  plan.shot = BLOCK_SHOT
  Object.assign(plan.flows.data, { cables: route([...TO_NETWORK, ...toServers(servers)]), radius: 0.05, repeat })
  plan.ride = { via: [], light: [0, 0.4], tail: 2, speed: 0.8 }
}

/** The land with light on its way. */
function overLand(plan: InferPlan, stages: Vec3[][][]) {
  plan.world = 'land'
  Object.assign(plan.flows.data, { cables: route(stages), radius: 0.9, repeat: 0.0012, swell: 0.0028, bend: 30 })
  plan.ride = { via: [], light: [0, 0.4], tail: 2.4, speed: 0.8 }
}
const milliseconds = (value: number) => `${whole(value)} ms`

export function addSystem(plan: InferPlan, state: State) {
  const { system, chip, bits, tokens, rate } = state
  const say = (text: string, at: Vec3, isAlert = false) => plan.labels.push({ text, at, action: null, isAlert })
  switch (system) {
    case 'trip': {
      const { hello, there, read, first } = budget(state)
      overLand(plan, OUTWARD)
      plan.shot = TRIP_SHOT
      say(`First word after ${milliseconds(first)}`, OVER.home)
      say(`Greeting ${milliseconds(hello)}`, state.hasDoor ? OVER.edge : OVER.exchange)
      say(`Fiber ${milliseconds(glassMs(state.km))}`, OVER.fiber)
      say(`GPUs read ${milliseconds(read)}`, OVER.center)
      if (!state.hasDoor) plan.paint.push({ key: 'cover edge', tone: 'faded', amount: 0.9 })
      plan.flows.data.repeat = 0.0006 + 1 / there / 100
      break
    }
    case 'memory': {
      openHero(plan)
      plan.shot = MEMORY_SHOT
      const [model, free] = [modelGb(bits) / GPUS, freeGb(chip, bits)]
      const used = (conversations(chip, bits, tokens) * notesGb(tokens)) / GPUS
      plan.tiles = fill(chip, model, used)
      if (free < 0) {
        say(`Too large for eight ${CHIPS[chip].name}`, beside(model - 6), true)
        break
      }
      say('The model', beside(model / 2))
      const count = conversations(chip, bits, tokens)
      say(`${whole(count)} ${count === 1 ? 'conversation' : 'conversations'}`, beside(model + used / 2))
      break
    }
    case 'speed':
      openHero(plan)
      talk(plan, 0.35)
      say(`Reads for ${seconds(readSeconds(tokens))}`, onTray(gpuAt(8)))
      say(`Writes for ${seconds(ANSWER * writeSeconds('h200', tokens))}`, onTray(gpuAt(1)))
      break
    case 'rush': {
      const busy = Math.min(SERVERS, Math.ceil(rate / SERVER_RATE))
      const isOver = rate > BLOCK_RATE
      const servers = ORDER.slice(0, busy)
      rush(plan, servers, Math.min(0.06, 0.012 + rate / 4000))
      for (const n of servers) plan.paint.push({ key: `server ${n}`, tone: isOver ? 'slower' : 'highlight', amount: 0.6, parts: /^Server$/ })
      say(`${busy} of ${SERVERS} servers busy`, overRack(14))
      if (isOver) say(`Wait after one minute: ${seconds(waitAfter(60, rate))}`, OVER_NETWORK, true)
      break
    }
  }
}

export function addFault(plan: InferPlan, { fault }: State) {
  const alert = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null, isAlert: true })
  const say = (text: string, at: Vec3) => plan.labels.push({ text, at, action: null })
  const paint = (key: string, tone: 'broken' | 'slower', amount: number, parts?: RegExp) => plan.paint.push({ key, tone, amount, parts })
  const overGpu = onTray(gpuAt(6))
  switch (fault) {
    case 'cut': {
      overLand(plan, [[back(LONG_WEST)]])
      plan.shot = CUT_SHOT
      const cut = Math.round(LONG_EAST.length * 0.52)
      Object.assign(plan.flows.broken, { cables: route([[LONG_EAST.slice(0, cut)]]), radius: 0.9, repeat: 0.002, swell: 0.0028, bend: 30 })
      const [x, y, z] = LONG_EAST[cut - 1]
      alert('Cut here', [x, y + 40, z])
      say('The other route', OVER_WEST)
      say('Data center', OVER.center)
      say('Front door', OVER.edge)
      break
    }
    case 'door': {
      overLand(plan, [[EXCHANGE_IN], [TO_NEXT_DOOR]])
      plan.shot = DOOR_SHOT
      paint('cover edge', 'broken', 0.7)
      alert('No power here', OVER.edge)
      say('To the next front door', AT_NEXT_DOOR)
      say('Internet exchange', OVER.exchange)
      break
    }
    case 'names':
      overLand(plan, WAY.carrier.slice(0, INSIDE + 2))
      Object.assign(plan.flows.data, { radius: 0.05, bend: 2, repeat: 0.01 })
      plan.site = 'carrier'
      plan.shot = siteShot('carrier')
      paint('inside carrier', 'broken', 0.75, /^DNS servers$/)
      alert('No answer', atRack('carrier', 4))
      say('Gateway', atRack('carrier', 2))
      break
    case 'grid':
      plan.world = 'land'
      plan.shot = YARD_SHOT
      Object.assign(plan.flows.power, { cables: route([ALL_LINES.map(generatorTo)]), radius: 0.5, repeat: 0.015 })
      plan.ride = { via: [], light: [0, 0.3], tail: 2, speed: 0.8 }
      paint('backup', 'broken', 0.7, /^Transformer/)
      alert('No power from here', transformerAt(1))
      for (const line of ALL_LINES) say(`Generator ${'ABC'[line]}`, generatorAt(line))
      break
    case 'line': {
      plan.shot = BUS_SHOT
      const racks = ALL_RACKS.filter((rack) => !isTurned(rack))
      Object.assign(plan.flows.power, { cables: route([[0, 2].map((line) => feedTo(line, 1)), [0, 2].flatMap((line) => racks.map((rack) => busTo(line, rack)))]), radius: 0.16, repeat: 0.05 })
      plan.ride = { via: [], light: [0, 0.4], tail: 2, speed: 0.8 }
      paint('bus 1', 'broken', 0.85, /^Busway B$/)
      paint('feed 1', 'broken', 0.85, /^Cables of line B$/)
      paint('rack', 'broken', 0.7, /^Power strip 2$/)
      alert('Line B is dead', [-27, 32, 11.4])
      say('Line A', [-27, 32, 7])
      say('Line C', [4, 32, 16])
      break
    }
    case 'fan':
      plan.shot = AIR_SHOT
      clearFloor(plan)
      Object.assign(plan.flows.cold, { cables: route([COLD[0].slice(3), COLD[1]]), radius: 0.7, repeat: 0.04, bend: 3 })
      plan.ride = { via: [], light: [0, 0.4], tail: 2, speed: 0.8 }
      paint('air 1', 'broken', 0.75, /^Air unit 1$/)
      alert('This unit stands still', OVER_UNIT(1))
      say(`${AIR_UNITS - 1} units go on`, OVER_UNIT(3))
      break
    case 'full':
      openHero(plan)
      plan.shot = MEMORY_SHOT
      plan.tiles = fill('h200', modelGb(8) / GPUS, 141)
      for (let i = TILES - 2; i <= TILES; i += 1) paint(`memory ${i}`, 'broken', 0.85)
      alert('No room for the next token', beside(136))
      say('Notes of all conversations', beside(90))
      say('The model', beside(25))
      break
    case 'slow':
      openHero(plan)
      talk(plan, 0.35)
      paint(heroKey, 'slower', 0.3, /^GPU \d/)
      paint(heroKey, 'slower', 0.95, /^GPU 6$/)
      alert('This GPU is slow', overGpu)
      break
    case 'dead':
      openHero(plan)
      paint(heroKey, 'slower', 0.3, /^GPU \d/)
      paint(heroKey, 'broken', 0.9, /^GPU 6$/)
      alert('This GPU has failed', overGpu)
      break
    case 'long':
      openHero(plan)
      talk(plan, 0.5)
      paint(heroKey, 'slower', 0.6, /^GPU \d/)
      alert('All eight read one question', overGpu)
      break
    case 'rush':
      rush(plan, ALL_SERVERS, 0.06)
      paint('server', 'slower', 0.6, /^Server$/)
      paint('network 1', 'slower', 0.5, /^Entry switch/)
      alert('New questions wait here', OVER_NETWORK)
      say('Every server is full', overRack(14))
      break
    case 'router':
      rush(plan, [HERO], 0.06)
      paint(heroKey, 'broken', 0.75, /^Server$/)
      alert('Everything goes to this server', overRack(rackOf(HERO)))
      say('31 servers have time', overRack(3))
      break
  }
}
