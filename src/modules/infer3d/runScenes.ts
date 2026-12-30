// What Run it and Break something show.
import { route } from '../rack3d/tracks'
import type { Vec3 } from '../rack3d/vector'
import { ALL_SERVERS, GPUS, HERO, OUT, SERVERS, TILES, TILE_GB, gpuAt, inServer, rackOf } from './layout'
import { CHIPS, ROOM_RATE, budget, glassMs, SERVER_RATE, conversations, freeGb, modelGb, notesGb, readSeconds, seconds, waitAfter, whole, writeSeconds } from './numbers'
import { MEMORY_SHOT, OVER_NETWORK, ROOM_SHOT, TO_NETWORK, back, gpuPathsOf, gpusShot, overRack, toServers } from './paths'
import { SITES, TO_EXCHANGE, along, onLand } from './outside/layout'
import { LONG_EAST, LONG_WEST, OUT as WAY, OUTWARD, OVER, TRIP_SHOT, atRack, siteShot } from './outside/paths'
import { fill, heroKey, type InferPlan } from './plan'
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
/** The whole room with light on its way to these servers. */
function rush(plan: InferPlan, servers: number[], repeat: number) {
  plan.shot = ROOM_SHOT
  Object.assign(plan.flows.data, { cables: route([...TO_NETWORK, ...toServers(servers)]), radius: 0.05, repeat })
  plan.ride = { via: [], light: [0, 0.4], tail: 2, speed: 0.8 }
}

/** The land with light on its way. */
function overLand(plan: InferPlan, stages: Vec3[][][]) {
  plan.world = 'land'
  Object.assign(plan.flows.data, { cables: route(stages), radius: 0.09, repeat: 0.012, swell: 0.0028, bend: 3 })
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
      if (!state.hasDoor) for (const key of ['site edge', 'cover edge']) plan.paint.push({ key, tone: 'faded', amount: 0.9 })
      plan.flows.data.repeat = 0.006 + 1 / there / 10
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
      const isOver = rate > ROOM_RATE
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
      plan.shot = { low: [-480, 0, -220], high: [-20, 60, 130], yaw: -0.5, pitch: 0.62, labelsAbove: true }
      const cut = Math.round(LONG_EAST.length * 0.52)
      Object.assign(plan.flows.broken, { cables: route([[LONG_EAST.slice(0, cut)]]), radius: 0.09, repeat: 0.02, swell: 0.0028, bend: 3 })
      const [x, y, z] = LONG_EAST[cut - 1]
      alert('Cut here', [x, y + 4, z])
      say('The other route', [-205, 60, -226])
      say('Data center', OVER.center)
      say('Front door', OVER.edge)
      break
    }
    case 'door': {
      const { x, z, halfZ } = SITES.exchange
      overLand(plan, [[along(TO_EXCHANGE, 1.4)], [along([[x + 6, z + halfZ], [x + 6, 232]], 1.4)]])
      plan.shot = { low: [-690, 0, -40], high: [-430, 40, 230], yaw: 0.5, pitch: 0.6, labelsAbove: true }
      for (const key of ['site edge', 'cover edge']) paint(key, 'broken', 0.7)
      alert('No power here', OVER.edge)
      say('To the next front door', onLand([x + 6, 222], 3))
      say('Internet exchange', OVER.exchange)
      break
    }
    case 'names':
      overLand(plan, WAY.carrier.slice(0, 4))
      plan.site = 'carrier'
      plan.shot = siteShot('carrier')
      paint('site carrier', 'broken', 0.75, /^DNS servers$/)
      alert('No answer', atRack('carrier', 4))
      say('Gateway', atRack('carrier', 2))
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
