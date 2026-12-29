// The hall in the live 3D view: 108 racks, the power and the pipes above them, the room around them
// and one rack in full detail that can open.
import type { Part } from '../rack3d/geometry'
import type { PartBoxes, Tone } from '../rack3d/plan'
import { RackItems } from '../rack3d/rackItems'
import type { Hit, Item } from '../rack3d/renderer'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { trackOf, type Cable } from '../rack3d/tracks'
import { Viewer, type Look, type Looks, type SceneElements } from '../rack3d/viewer'
import { drawHallSheets } from './drawings'
import {
  CDUS,
  CDU_X,
  FAN_WALLS,
  PLACES,
  POD_Z,
  ROWS,
  cduZ,
  fanPlace,
  keyOf,
  machineName,
  placeOf,
  rowZ,
  type Machine,
} from './layout'
import { CHANNELS, type Channel, type HallPlan } from './plan'
import { buildHall, type HallShape } from './shapes'
import { HERO, type Action, type Utility } from './state'

const COLORS: Record<Channel, string> = {
  data: '--data',
  power: '--amber',
  cold: '--cold',
  hot: '--warm',
  broken: '--red',
}
/** A click on something overhead shows what it is for. */
const UTILITY_OF: Partial<Record<string, Utility>> = {
  busways: 'power',
  feeders: 'power',
  pipes: 'liquid',
  headers: 'liquid',
  mains: 'liquid',
  gallery: 'air',
  tray: 'network',
  cross: 'network',
}
/** Clicks go through these to the machines behind them. */
const NO_CLICKS = /^(glass|frame|ceiling|floor|walls)/

export class HallScene extends Viewer<HallPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `gpu 44` or `busways 6`. */
  private readonly keys = new Map<Item, string>()
  private readonly byKey = new Map<string, Item[]>()
  private readonly machines = new Map<Item, Machine>()
  private readonly hero: RackItems
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(
    elements: SceneElements,
    onAction: (action: Action) => void,
    onNarrow: (isNarrow: boolean) => void,
  ) {
    const sheets = drawHallSheets()
    super(elements, sheets, onNarrow)
    this.onAction = onAction
    const { renderer } = this
    const shapes = buildHall(sheets.areas)
    const meshes = Object.fromEntries(
      Object.entries(shapes).map(([name, shape]) => [name, renderer.mesh(shape)]),
    ) as Record<HallShape, ReturnType<typeof renderer.mesh>>

    const place = (key: string, shape: HallShape, at: Vec3 = [0, 0, 0], extra: Partial<Item> = {}) => {
      const item = renderer.place(meshes[shape], at, extra)
      this.keys.set(item, key)
      this.byKey.set(key, [...(this.byKey.get(key) ?? []), item])
      return item
    }
    const still = { castsShadow: false }
    place('floor light', 'floorLight', [0, 0, 0], still)
    place('floor dark', 'floorDark', [0, 0, 0], still)
    place('walls light', 'wallsLight', [0, 0, 0], still)
    place('walls dark', 'wallsDark', [0, 0, 0], still)
    place('ceiling', 'ceiling', [0, 0, 0], still)

    for (const spot of PLACES) {
      const { kind, n, x, z, turned, support } = spot
      const shape = kind === 'gpu' ? 'gpuRack' : kind === 'empty' ? 'emptyRack' : (support ?? 'storage')
      this.machines.set(place(keyOf(spot), shape, [x, 0, z], { turned }), { kind, n })
    }
    for (let row = 1; row <= ROWS; row += 1) {
      const turned = row % 2 === 1
      const at: Vec3 = [0, 0, rowZ(row)]
      place(`busways ${row}`, turned ? 'buswaysRight' : 'buswaysLeft', at, { turned })
      place(`tray ${row}`, 'cableTray', at, { turned })
    }
    POD_Z.forEach((z, i) => {
      const pod = i + 1
      place(`cross ${pod}`, 'crossTray', [0, 0, z])
      place(`pipes ${pod}`, 'aislePipes', [0, 0, z])
      place(`headers ${pod}`, 'unitPipes', [0, 0, z])
      place(`frame ${pod}`, 'podFrame', [0, 0, z])
      place(`glass ${pod}`, 'containment', [0, 0, z], { ghost: true, castsShadow: false })
    })
    place('feeders', 'feeders')
    place('mains', 'mains')
    for (let n = 1; n <= CDUS; n += 1) {
      this.machines.set(place(`cdu ${n}`, 'coolantUnit', [CDU_X, 0, cduZ(n)]), { kind: 'cdu', n })
    }
    for (let n = 1; n <= FAN_WALLS; n += 1) {
      const { x, z } = fanPlace(n)
      this.machines.set(place(`fan ${n}`, 'fanWall', [x, 0, z], { turned: x > 0 }), { kind: 'fan', n })
    }
    place('gallery left', 'galleryPipes', [-fanPlace(4).x, 0, 0])
    // The right gallery is the same pipes turned around.
    place('gallery right', 'galleryPipes', [fanPlace(4).x, 0, 0], { turned: true })

    const { x, z } = placeOf('gpu', HERO)
    this.hero = new RackItems(renderer, 'nvl72', sheets.areas, [x, 0, z], false)
    this.flows = Object.fromEntries(
      CHANNELS.map((name) => [name, [this.addFlow(), this.addFlow()]]),
    ) as typeof this.flows
    this.flies = true
    this.begin()
  }

  /** The box around every part of the detailed rack, for placing labels. */
  get parts(): PartBoxes {
    return this.hero.parts
  }

  protected looksFor(plan: HallPlan) {
    const looks: Looks = plan.rack ? this.hero.looksFor(plan.rack) : this.hero.hidden()
    const shade = this.theme.dark ? 'light' : 'dark'
    const arrivals = plan.ride ? this.arrivals(plan) : new Map<string, number>()
    for (const [item, key] of this.keys) {
      const layer = key.split(' ')[0]
      const isRoom = NO_CLICKS.test(key)
      const isLit = !plan.lit || isRoom || plan.lit.has(key) || plan.lit.has(layer)
      const isHidden =
        plan.hidden.has(layer) || plan.hidden.has(key) || key.endsWith(` ${shade}`) ||
        (!!plan.rack && key === `gpu ${HERO}`)
      const look: Look = {
        offset: item.home,
        visible: isHidden ? 0 : layer === 'glass' ? 0.55 : 1,
        dim: isLit ? 0 : plan.dimRest,
        ghost: layer === 'glass' || plan.ghosts.has(layer) || plan.ghosts.has(key),
        arrives: arrivals.get(key),
      }
      looks.set(item, look)
    }
    return looks
  }

  /** How much of the route is lit when the light reaches each machine. */
  private arrivals({ lit, flows }: HallPlan) {
    const out = new Map<string, number>()
    const { cables = [], bend } = flows.data
    const note = (key: string, share: number) => out.set(key, Math.min(share, out.get(key) ?? 1))
    const machines = PLACES.filter((place) => lit?.has(keyOf(place)) || lit?.has(place.kind))
    for (const cable of cables) {
      const { points, marks, size } = trackOf(cable, bend)
      const [from, to] = cable.span
      points.forEach(([x, y, z], i) => {
        const share = from + ((to - from) * marks[i]) / size
        if (y > 28) {
          for (let row = 1; row <= ROWS; row += 1) if (Math.abs(rowZ(row) - z) < 7) note(`tray ${row}`, share)
          return
        }
        for (const place of machines) {
          if (Math.abs(place.x - x) < 4.2 && Math.abs(place.z - z) < 8) note(keyOf(place), share)
        }
      })
    }
    return out
  }

  protected setFlows({ flows }: HallPlan, looks: Looks) {
    let hasLight = false
    for (const name of CHANNELS) {
      const { paths, radius, repeat, bend, swell } = flows[name]
      // Cables without an order start at different moments, so their pulses don't run side by side.
      const cables =
        flows[name].cables ?? paths.map((path, i): Cable => ({ path, before: (i * 0.13) / repeat, span: [0, 1] }))
      hasLight ||= cables.length > 0
      const [next, last] = this.flows[name].reverse() as [Item, Item]
      this.setPulses(next, { cables, radius, repeat, bend, swell: swell ?? 0.0006, color: COLORS[name] }, looks)
      looks.set(last, { offset: [0, 0, 0], visible: 0, dim: 0, ghost: false })
    }
    this.hasMovingLight = !this.skipsMotion() && hasLight
  }

  protected applyPaint(plan: HallPlan, looks: Looks) {
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      highlight: hexToRgb(this.color('--accent')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    this.renderer.clearPaint()
    // White doors would glow in a dark hall.
    if (this.theme.dark) this.paintDoors()
    for (const { key, parts, tone, amount } of plan.paint) {
      for (const item of this.byKey.get(key) ?? []) {
        for (const part of item.mesh.parts) {
          if (!parts || parts.test(part.name)) this.renderer.paint(item, part, colors[tone], amount)
        }
      }
    }
    if (plan.rack) {
      const put = (item: Item, part: Part, tone: Tone, amount: number) =>
        this.renderer.paint(item, part, colors[tone], amount)
      this.hero.paint(plan.rack, put)
      for (const { parts, amount } of plan.rack.selected) {
        for (const [item, { visible }] of looks) {
          if (!visible || this.keys.has(item)) continue
          for (const part of item.mesh.parts) if (parts.includes(part.name)) put(item, part, 'highlight', amount)
        }
      }
    }
    this.renderer.sendPaint()
  }

  private paintDoors() {
    for (const item of this.byKey.get('walls dark') ?? []) {
      for (const part of item.mesh.parts) {
        if (part.name === 'Door') this.renderer.paint(item, part, hexToRgb('#4a473f'), 0.85)
      }
    }
  }

  protected canSelect(_: HallPlan, item: Item, { name }: Part) {
    return !!name && !NO_CLICKS.test(this.keys.get(item) ?? 'floor')
  }

  protected select(_: HallPlan, hit: Hit | null) {
    const machine = hit && this.machines.get(hit.item)
    if (machine) {
      this.onAction({ type: 'machine', machine })
      return
    }
    const layer = hit && this.keys.get(hit.item)?.split(' ')[0]
    const utility = layer && UTILITY_OF[layer]
    if (utility) this.onAction({ type: 'utility', utility })
  }

  protected tipFor(_: HallPlan, { item, part }: Hit) {
    const machine = this.machines.get(item)
    return machine ? machineName(machine) : part.name
  }

  protected footprintFor() {
    return 0
  }

  /** The floor under the camera reaches much farther than the machine in view. */
  protected reachFor() {
    return 420
  }

  protected closestFor() {
    return 0.8
  }

  protected leavesLast(item: Item) {
    return this.hero.isInside(item)
  }
}
