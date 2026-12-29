// What every step of a journey shows. The steps share one route, so the light runs on from where it was
// and the camera follows it along the cables.
import type { Shot } from '../rack3d/camera'
import { LAYOUTS, SLIDE, TRAY_Z, laneChip, laneTray, linkPath, slotOf } from '../rack3d/layout'
import { planFor as rackPlanFor, type PartBoxes } from '../rack3d/plan'
import { START as RACK_START, type State as RackState } from '../rack3d/state'
import { endOf, route, type Cable } from '../rack3d/tracks'
import { add, type Vec3 } from '../rack3d/vector'
import { JOURNEYS } from './journeys'
import {
  DEVICES,
  POD_Z,
  WALL_Z,
  coreAt,
  keyOf,
  leafAt,
  placeOf,
  rackIn,
  rowZ,
  spineAt,
  supportIn,
  unitY,
} from './layout'
import { deviceAt, fiberPath, fromOutside, openTrayFront, toEveryRack, toStorage, trayFront } from './paths'
import type { HallPlan } from './plan'
import { HERO, type State } from './state'

const TRAY = 12
const GPU = 1
const ROW = 6
const RAILS = [0, 1, 2, 3]
const OTHERS = [1, 2, 3, 4, 5, 6, 7, 8].map((rack) => rackIn(ROW, rack)).filter((n) => n !== HERO)
const NEXT_ROW = [1, 2, 3, 4, 5, 6, 7, 8].map((rack) => rackIn(ROW - 1, rack))
const home = placeOf('gpu', HERO)
const at: Vec3 = [home.x, 0, home.z]
const trayY = slotOf(LAYOUTS.nvl72, 'compute', TRAY).y
/** A point in the open tray, measured from its front edge. */
const inTray = (x: number, y: number, dz: number): Vec3 => add([x, trayY + y, TRAY_Z + SLIDE + dz], at)

const GPU_AT = [-1.5, -0.55, 0.55, 1.5]
const CARD_AT = [-1.5, -0.62, 0.62, 1.5]
/** Where BlueField-3 sits, and where its fiber leaves the tray. */
const ETHERNET_AT = -1.4
/** The tray in the other racks that a rail goes to. */
const trayOf = (rail: number) => 6 + rail * 3
const portOf = (rail: number) => -1.6 + rail * 0.35

// ---- The pieces of the route ----

const insideTray = RAILS.map((rail) => {
  const side = rail < 2 ? -1 : 1
  const lane = side * 1.02 + (rail % 2 ? 0.12 : -0.12)
  return [
    inTray(GPU_AT[rail], 0.14, -6.6),
    inTray(GPU_AT[rail], 0.4, -6.3),
    inTray(lane, 0.4, -5.8),
    inTray(lane, 0.4, -5.3),
    inTray(CARD_AT[rail], 0.4, -4.9),
    inTray(CARD_AT[rail], 0.32, -4.4),
    inTray(CARD_AT[rail], 0.32, 0.25),
  ]
})
const rails = (path: (rail: number) => Vec3[]) => RAILS.map(path)
const racks = (list: number[], path: (rack: number, rail: number) => Vec3[]) =>
  list.flatMap((rack) => RAILS.map((rail) => path(rack, rail)))
const toOurLeaves = rails((rail) => fiberPath(openTrayFront(HERO, TRAY, CARD_AT[rail], rail), leafAt(HERO, rail), rail))
const toSpines = rails((rail) => fiberPath(leafAt(HERO, rail), spineAt(ROW, rail, rail), rail))
const spinesToRow = racks(OTHERS, (rack, rail) => fiberPath(spineAt(ROW, rail, rail), leafAt(rack, rail), rail))
const intoRow = racks(OTHERS, (rack, rail) =>
  fiberPath(leafAt(rack, rail), trayFront(rack, trayOf(rail), portOf(rail)), rail))
const toCore = rails((rail) => fiberPath(spineAt(ROW, rail, rail), coreAt(ROW - 1, rail * 2), rail))
const coreToSpines = rails((rail) => fiberPath(coreAt(ROW - 1, rail * 2), spineAt(ROW - 1, rail, rail), rail))
const spinesToNextRow = racks(NEXT_ROW, (rack, rail) =>
  fiberPath(spineAt(ROW - 1, rail, rail), leafAt(rack, rail), rail))
const intoNextRow = racks(NEXT_ROW, (rack, rail) =>
  fiberPath(leafAt(rack, rail), trayFront(rack, trayOf(rail), portOf(rail)), rail))

const control = supportIn(ROW, 'control')
const fromStreet = fromOutside(ROW)
const requestTray = openTrayFront(HERO, TRAY, ETHERNET_AT)
const toOurTray = fiberPath(deviceAt(control, 0), requestTray, 1)
const toGrace = [
  inTray(ETHERNET_AT, 0.32, 0.25),
  inTray(ETHERNET_AT, 0.3, 0.1),
  inTray(ETHERNET_AT, 0.52, -0.5),
  inTray(ETHERNET_AT, 0.52, -3.4),
  inTray(-1.02, 0.52, -4.4),
  inTray(-1.02, 0.36, -5.66),
]
const back = (path: Vec3[]) => [...path].reverse()

/** From one GPU over all 18 switch chips to the other 71 GPUs. */
function linksInRack() {
  const layout = LAYOUTS.nvl72
  const inRack = (path: Vec3[]) => path.map((point) => add(point, at))
  const link = (tray: number, gpu: number, lane: number) =>
    inRack(linkPath(layout, tray, gpu, laneTray(lane), laneChip(lane), lane))
  const out = Array.from({ length: 18 }, (_, lane) => link(TRAY, GPU, lane))
  const all = Array.from({ length: 72 }, (_, i) => ({ tray: Math.floor(i / 4) + 1, gpu: i % 4, lane: (i * 5) % 18 }))
  const others = all.filter(({ tray, gpu }) => tray !== TRAY || gpu !== GPU)
  return route([out, others.map(({ tray, gpu, lane }) => back(link(tray, gpu, lane)))])
}

// ---- Views the camera passes on the way ----

/** The open tray and the fibers that leave it. */
const AT_TRAY: Shot = {
  low: [home.x - 3, trayY - 1, home.z + 4],
  high: [home.x + 4.5, trayY + 3, home.z + 15],
  yaw: 0.5,
  pitch: 0.42,
}
/** The fibers on their way up to the fiber tray. */
const UP_THE_RACK: Shot = {
  low: [home.x - 5, trayY + 2, home.z + 2],
  high: [home.x + 6, 33, home.z + 10],
  yaw: 0.36,
  pitch: 0.12,
}
const WHOLE_ROW: Shot = {
  low: [-54, 0, rowZ(ROW) - 6],
  high: [54, 35, rowZ(ROW) + 8],
  yaw: 0.24,
  pitch: 0.24,
  labelsAbove: true,
}
const WHOLE_POD: Shot = {
  low: [-60, 0, POD_Z[2] - 26],
  high: [60, 40, POD_Z[2] + 24],
  yaw: 0.34,
  pitch: 0.62,
  labelsAbove: true,
}

export function addStep(plan: HallPlan, { journey, step }: State, parts: PartBoxes | null) {
  const { scene, count } = JOURNEYS[journey].steps[step]
  const say = (text: string, where: Vec3) => plan.labels.push({ text, at: where, action: null })
  const { data } = plan.flows
  const z = rowZ(ROW)
  const front = z + 5.4
  plan.hidden.add('glass')
  plan.dimRest = 0.8
  plan.clearTop = 64
  plan.count = count ?? null

  // The rack stays open during the whole journey, so there is always a place to come back to.
  const openRack = (state: Partial<RackState>) => {
    const inner = rackPlanFor({ ...RACK_START, tray: TRAY, gpu: GPU, ...state }, parts)
    plan.rack = inner
    return inner
  }
  const inside = openRack({ mode: 'explore', view: 'tray', platesLifted: true })
  inside.dimRest = 0
  inside.selected = []

  /** The camera frames something inside the open rack, as the rack page does. */
  const closeUp = (state: Partial<RackState>) => {
    const inner = openRack(state)
    plan.shot = { ...inner.shot, low: add(inner.shot.low, at), high: add(inner.shot.high, at) }
    plan.lit = new Set()
    plan.labels = inner.labels.map(({ text, at: where }) => ({ text, at: add(where, at), action: null }))
    return inner
  }
  /** Light on the fibers. They keep a width a visitor can see from any distance. */
  const light = (cables: Cable[]) => Object.assign(data, { cables, radius: 0.06, repeat: 0.045, bend: 0.8, swell: 0.0009 })
  const ride = (from: number, arrive: number, tail: number, ...via: { shot: Shot; light: number }[]) => {
    plan.ride = { via, light: [from, arrive], tail, speed: 0.6 }
  }

  switch (scene) {
    case 'memory': {
      closeUp({ mode: 'token', step: 2 })
      const math = rackPlanFor({ ...RACK_START, tray: TRAY, gpu: GPU, mode: 'token', step: 3 }, parts).flow
      const paths = math.main.map((path) => path.map((point) => add(point, at)))
      Object.assign(data, { paths, radius: math.radius, repeat: math.repeat, bend: math.bend, swell: 0 })
      ride(0, 0.5, 0.8)
      break
    }
    case 'nvlink': {
      const inner = closeUp({ mode: 'token', step: 4 })
      plan.shot = {
        low: [home.x - 1.8, 4, home.z - 4.5],
        high: [home.x + 1.8, 19.5, home.z - 2.5],
        yaw: 0.72,
        pitch: 0.12,
      }
      // These two would stand between the camera and the open rack.
      for (const n of [HERO + 1, HERO + 2]) plan.hidden.add(`gpu ${n}`)
      plan.dimRest = 0.86
      const cables = linksInRack()
      plan.joins = endOf(cables, 1)
      Object.assign(data, { cables, radius: 0.012, repeat: 0.22, bend: 0.12, swell: 0.0004 })
      ride(0, 0.12, 2.8, { shot: { ...AT_TRAY, yaw: 0.3 }, light: 0 })
      inner.selected = []
      plan.labels = []
      say('Our GPU, 18 links', [home.x - 0.55, trayY + 0.2, home.z - 2.6])
      say('9 NVLink switch trays', [home.x + 1, slotOf(LAYOUTS.nvl72, 'switch', 5).y, home.z - 2.6])
      break
    }
    case 'tray in':
      closeUp({ mode: 'token', step: 0 })
      relabel(plan, 'Prompt in', 'Question in')
      light(route([[fromStreet], [toOurTray], [toGrace]]))
      ride(endOf(data.cables ?? [], 2), 1, 0, { shot: AT_TRAY, light: endOf(data.cables ?? [], 2) })
      break
    case 'tray out':
      closeUp({ mode: 'explore', view: 'tray', platesLifted: true }).selected = []
      plan.labels = []
      light(route([insideTray]))
      data.repeat = 0.12
      ride(0, 0.35, 1.4, { shot: { ...AT_TRAY, yaw: 0.2 }, light: 0 })
      say('GPU 1', inTray(-0.55, 0.12, -6.78))
      say('Grace CPU', inTray(-1.02, 0.2, -5.7))
      say('ConnectX-7', inTray(0.62, 0.2, -4.7))
      say('Four fibers out', inTray(1.5, 0.34, 0.1))
      break
    case 'leaves': {
      const leaf = supportIn(ROW, 'leaf')
      plan.shot = { low: [-39, 0, z - 6], high: [4, 34, z + 14], yaw: 0.3, pitch: 0.16, labelsAbove: true }
      plan.lit = new Set([`gpu ${HERO}`, keyOf(leaf)])
      light(route([insideTray, toOurLeaves]))
      const out = endOf(data.cables ?? [], 1)
      ride(out, 0.86, 0.9, { shot: AT_TRAY, light: out + 0.1 }, { shot: UP_THE_RACK, light: 0.42 })
      say('Our tray', inTray(2.2, 0.3, 0))
      say('Four leaf switches of this rack', [leaf.x, leafAt(HERO, 1).y, front])
      say('Fiber tray', [-18, 31, z + 5.4])
      break
    }
    case 'row': {
      const leaf = supportIn(ROW, 'leaf')
      const spine = supportIn(ROW, 'spine')
      plan.shot = WHOLE_ROW
      plan.lit = litRow()
      for (const rack of OTHERS) plan.lit.add(`gpu ${rack}`)
      light(route([insideTray, toOurLeaves, toSpines, spinesToRow, intoRow]))
      const [before, up, joins] = [2, 3, 4].map((n) => endOf(data.cables ?? [], n))
      plan.joins = joins
      const beside: Shot = { low: [spine.x - 5, 8, z], high: [leaf.x + 6, 33, z + 8], yaw: 0.34, pitch: 0.12 }
      ride(before, up + 0.08, 2.4, { shot: beside, light: (before + up) / 2 })
      say('Our rack', inTray(2.2, 0.3, 0))
      say('Leaf', [leaf.x, 14, front])
      say('Spine, rails 1 and 2', [spine.x, 15, front])
      say('Spine, rails 3 and 4', [supportIn(ROW, 'core').x, 15, front])
      break
    }
    case 'pod': {
      const core = coreAt(ROW - 1, 2).place
      plan.shot = WHOLE_POD
      plan.lit = litRow()
      for (const rack of [...OTHERS, ...NEXT_ROW]) plan.lit.add(`gpu ${rack}`)
      plan.lit.add(keyOf(core))
      for (const kind of ['leaf', 'spine', 'core'] as const) plan.lit.add(keyOf(supportIn(ROW - 1, kind)))
      plan.lit.add(keyOf(supportIn(ROW - 1, 'leaf', true)))
      const cables = route([insideTray, toOurLeaves, toSpines, toCore, coreToSpines, spinesToNextRow, intoNextRow])
      const [before, across, joins] = [3, 4, 6].map((n) => endOf(cables, n))
      plan.joins = joins
      // The rest of our row is lit already.
      const { before: far } = route([insideTray, toOurLeaves, toSpines, spinesToRow])[RAILS.length * 3]
      for (const path of [...spinesToRow, ...intoRow]) cables.push({ path, before: far, span: [0, before] })
      light(cables)
      const over: Shot = { low: [-54, 20, POD_Z[2] - 12], high: [-30, 42, POD_Z[2] + 22], yaw: 0.5, pitch: 0.46 }
      ride(before, across + 0.04, 2.8, { shot: over, light: (before + across) / 2 })
      say('Row 6, 576 GPUs', [home.x + 12, 14, front])
      say('Row 5, 576 GPUs', [placeOf('gpu', rackIn(5, 4)).x, 23, rowZ(5)])
      say('Over the hot aisle to the core switches', [-47, 38, POD_Z[2]])
      break
    }
    case 'share':
      plan.shot = { ...WHOLE_POD, yaw: -0.3, pitch: 0.7 }
      plan.lit = new Set(['gpu', 'support'])
      light(route(toEveryRack(ROW)))
      plan.joins = endOf(data.cables ?? [], 2)
      ride(0, 0.22, 3.2)
      say('16 racks, 1,152 GPUs', [0, 14, front])
      break
    case 'storage': {
      const [ethernet, storage] = [supportIn(ROW, 'ethernet'), supportIn(ROW, 'storage')]
      plan.shot = { low: [-62, 0, z - 6], high: [4, 34, z + 14], yaw: 0.34, pitch: 0.18, labelsAbove: true }
      plan.lit = new Set([`gpu ${HERO}`, keyOf(ethernet), keyOf(storage)])
      light(route([[back(toGrace)], ...toStorage(HERO, requestTray)]))
      const near: Shot = { ...AT_TRAY, low: [home.x - 10, trayY - 4, home.z + 2], yaw: 0.2 }
      ride(0, 0.6, 1.8, { shot: near, light: 0.12 })
      say('Our tray', inTray(2.2, 0.3, 0))
      say('Ethernet switches', [ethernet.x, unitY(DEVICES.ethernet[2].at + 1), front])
      say('Storage servers', [storage.x, 14, front])
      break
    }
    case 'enter':
      plan.shot = { low: [20, 0, z - 10], high: [90, 42, WALL_Z], yaw: -0.5, pitch: 0.34, labelsAbove: true }
      plan.lit = new Set([keyOf(control)])
      plan.dimRest = 0.55
      hidePipes(plan)
      light(route([[fromStreet]]))
      ride(0, 0.4, 1.6)
      say('Fiber from outside', [84, 38, 116])
      say('Ethernet switches', [control.x, deviceAt(control, 0).y, front])
      break
    case 'to tray': {
      plan.shot = { low: [-8, 0, z - 6], high: [56, 34, z + 14], yaw: -0.3, pitch: 0.18, labelsAbove: true }
      plan.lit = new Set([`gpu ${HERO}`, keyOf(control)])
      hidePipes(plan)
      light(route([[fromStreet], [toOurTray]]))
      const before = endOf(data.cables ?? [], 1)
      const beside: Shot = { low: [control.x - 9, 10, z], high: [control.x + 5, 33, z + 8], yaw: -0.3, pitch: 0.12 }
      ride(before, 0.9, 0.8, { shot: beside, light: before + 0.1 })
      say('Ethernet switches', [control.x, deviceAt(control, 0).y, front])
      say('Our tray', inTray(2.2, 0.3, 0))
      break
    }
    case 'second rack': {
      const to = rackIn(ROW, 6)
      plan.shot = WHOLE_ROW
      plan.lit = litRow()
      plan.lit.add(`gpu ${to}`)
      light(
        route([
          insideTray,
          toOurLeaves,
          toSpines,
          rails((rail) => fiberPath(spineAt(ROW, rail, rail), leafAt(to, rail), rail)),
          rails((rail) => fiberPath(leafAt(to, rail), trayFront(to, TRAY, portOf(rail)), rail)),
        ]),
      )
      ride(0, 0.7, 1.6, { shot: AT_TRAY, light: 0.08 }, { shot: UP_THE_RACK, light: 0.2 })
      say('Reads the question', inTray(2.2, 0.3, 0))
      say('Writes the answer', [placeOf('gpu', to).x, 12, front])
      say('KV cache over InfiniBand', [supportIn(ROW, 'spine').x, 31, front])
      break
    }
    case 'leave':
      plan.shot = { low: [-8, 0, z - 10], high: [90, 42, WALL_Z], yaw: -0.4, pitch: 0.34, labelsAbove: true }
      plan.lit = new Set([`gpu ${HERO}`, keyOf(control)])
      hidePipes(plan)
      light(route([[back(toGrace)], [back(toOurTray)], [back(fromStreet)]]))
      ride(0, 0.75, 1.6, { shot: { ...AT_TRAY, yaw: -0.2 }, light: 0.1 })
      say('To the person who asked', [84, 38, 116])
      say('Ethernet switches', [control.x, deviceAt(control, 0).y, front])
      say('Our tray', inTray(2.2, 0.3, 0))
      break
  }
}

function hidePipes({ hidden }: HallPlan) {
  for (const layer of ['pipes', 'headers', 'mains']) hidden.add(layer)
}

/** Our rack with the switches of its row. */
function litRow() {
  const spines = RAILS.map((rail) => keyOf(spineAt(ROW, rail, 0).place))
  const leaves = [keyOf(supportIn(ROW, 'leaf')), keyOf(supportIn(ROW, 'leaf', true))]
  return new Set([...spines, ...leaves, `gpu ${HERO}`])
}

function relabel(plan: HallPlan, from: string, to: string) {
  for (const label of plan.labels) if (label.text === from) label.text = to
}
