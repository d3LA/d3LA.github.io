// Turns the page state into a drawing plan: where the camera goes, what stands out and which labels show.
// It only calculates. The scene does the drawing.
import type { Vec3 } from '../rack3d/vector'
import type { BasePlan } from '../rack3d/viewer'
import type { Channel, Flow, Paint } from '../center3d/flows'
import { addExplore } from './exploreScenes'
import type { Count } from './journeys'
import { addStep } from './journeyScenes'
import { HERO, TILES, TILE_GB, isTurned, rackOf, rackPlace, type Opening } from './layout'
import { CHIPS, type Chip } from './numbers'
import type { SiteName } from './outside/layout'
import { BLOCK_SHOT } from './paths'
import type { Screen } from './racks'
import { addFault, addSystem } from './runScenes'
import type { Action, State } from './state'

export type Label = { text: string; at: Vec3; action: Action | null; isAlert?: boolean }
/** What one tile of the memory columns stands for. */
export type Tile = 'model' | 'notes' | 'reserved' | 'free' | 'over'
/** What the picture shows: the roof with the phone, the land, the open building or only the halls. */
export type World = 'roof' | 'land' | 'building' | 'hall'
export type InferPlan = BasePlan & {
  world: World
  /** The building on the way that stands open. */
  site: SiteName | null
  labels: Label[]
  /** What keeps its color while the rest fades back. Null means everything. */
  lit: Set<string> | null
  dimRest: number
  /** Which servers stand open, and what has come out. */
  open: Map<number, Opening>
  /** What would stand between the camera and its goal. */
  hidden: Set<string>
  /** The raised floor turns to glass, so the air under it shows. */
  isFloorClear: boolean
  /** The columns on the GPUs, from the bottom up. */
  tiles: Tile[]
  screen: Screen
  paint: Paint[]
  flows: Record<Channel, Flow>
  /** How much of the route is lit when it reaches each place. */
  arrivals: Map<string, number>
  /** How much of the route is lit when the counter starts. */
  joins: number
  count: Count | null
}

const flow = (): Flow => ({ cables: [], radius: 0.03, repeat: 0.04, bend: 1.2, swell: 0.0024 })

/** Fills the columns: the model at the bottom, then the notes. The rest is free. Values are gigabytes on one GPU. */
export function fill(chip: Chip, model: number, notes: number, reserved = 0): Tile[] {
  const room = Math.min(TILES, Math.round(CHIPS[chip].gb / TILE_GB))
  const [first, second, third] = [model, model + notes, model + notes + reserved].map((gb) => Math.round(gb / TILE_GB))
  const count = Math.max(room, Math.min(TILES, first))
  return Array.from({ length: count }, (_, i) => (i >= room ? 'over' : i < first ? 'model' : i < second ? 'notes' : i < third ? 'reserved' : 'free'))
}

/** Hides what stands between the camera and the back of this server. */
export function clearBack(plan: InferPlan, server: number) {
  const rack = rackOf(server)
  const hide = (...keys: string[]) => keys.forEach((key) => plan.hidden.add(key))
  // Behind the back row stands the next block, and behind the front row stand the switches.
  if (isTurned(rack)) {
    hide('other 2', 'other 3', 'other spine')
    if (rackPlace(rack).x < 0) hide('air 1')
    return
  }
  hide('storage 1')
  if (rackPlace(rack).x < 5) hide('network 1', 'trays 1')
}

/** Turns the raised floor to glass and takes away what would cover the air below it. */
export function clearFloor(plan: InferPlan) {
  plan.isFloorClear = true
  for (const key of ['network 1', 'storage 1', 'trays 1']) plan.hidden.add(key)
}

export function planFor(state: State): InferPlan {
  const plan: InferPlan = {
    world: 'hall',
    site: null,
    shot: BLOCK_SHOT,
    cameraResets: state.cameraResets,
    labels: [],
    lit: null,
    dimRest: 0.6,
    open: new Map(),
    hidden: new Set(),
    isFloorClear: false,
    tiles: [],
    screen: 'asks',
    paint: [],
    flows: { data: flow(), power: flow(), cold: flow(), hot: flow(), broken: flow() },
    arrivals: new Map(),
    joins: 0,
    count: null,
  }
  switch (state.mode) {
    case 'explore':
      addExplore(plan, state)
      break
    case 'follow':
      addStep(plan, state)
      break
    case 'run':
      addSystem(plan, state)
      break
    case 'fault':
      addFault(plan, state)
      break
  }
  return plan
}
export const heroKey = `server ${HERO}`
