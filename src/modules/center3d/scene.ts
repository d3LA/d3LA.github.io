// The site in the live 3D view: the land, the building with 96 units of racks, the power yard, the
// cooling plants and the light that moves between them.
import type { Part } from '../rack3d/geometry'
import type { Tone } from '../rack3d/plan'
import type { Hit, Item } from '../rack3d/renderer'
import { trackOf } from '../rack3d/tracks'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { Viewer, type Look, type Looks, type SceneElements } from '../rack3d/viewer'
import { drawCenterSheets } from './drawings'
import {
  BLOCKS_PER_HALL,
  COOLERS,
  HALLS,
  PLANT,
  UNITS,
  blockPlace,
  hallPlace,
  keyOf,
  thingName,
  unitPlace,
  type Thing,
} from './layout'
import { CHANNELS, type Channel } from './flows'
import type { CenterPlan } from './plan'
import { buildMachines, buildSurroundings, type MachineShape, type SurroundingShape } from './shapes'
import { HERO, type Action } from './state'

const COLORS: Record<Channel, string> = {
  data: '--data',
  power: '--power',
  cold: '--cold',
  hot: '--warm',
  broken: '--red',
}
const BLOCKS = HALLS * BLOCKS_PER_HALL

export class CenterScene extends Viewer<CenterPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `unit 44` or `plant 1`. */
  private readonly keys = new Map<Item, string>()
  private readonly byKey = new Map<string, Item[]>()
  private readonly things = new Map<Item, Thing>()
  /** The theme that an item belongs to, for the items that have two versions. */
  private readonly shades = new Map<Item, 'light' | 'dark'>()
  /** The light and the detailed version of each unit. */
  private readonly nearUnits = new Map<Item, number>()
  private readonly farUnits = new Map<Item, number>()
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(elements: SceneElements, onAction: (action: Action) => void, onNarrow: (isNarrow: boolean) => void) {
    const sheets = drawCenterSheets()
    super(elements, sheets, onNarrow)
    this.onAction = onAction
    const { renderer } = this
    const shapes = buildMachines(sheets.areas)
    const meshes = Object.fromEntries(
      Object.entries(shapes).map(([name, shape]) => [name, renderer.mesh(shape)]),
    ) as Record<MachineShape, ReturnType<typeof renderer.mesh>>

    const put = (key: string, mesh: ReturnType<typeof renderer.mesh>, at: Vec3, turned: boolean, extra: Partial<Item> = {}) => {
      const item = renderer.place(mesh, at, { turned, ...extra })
      this.keys.set(item, key)
      this.byKey.set(key, [...(this.byKey.get(key) ?? []), item])
      return item
    }
    const place = (key: string, shape: MachineShape, at: Vec3 = [0, 0, 0], turned = false) =>
      put(key, meshes[shape], at, turned)

    for (const shade of ['light', 'dark'] as const) {
      const around = buildSurroundings(sheets.areas, shade)
      const made = Object.fromEntries(
        Object.entries(around).map(([name, shape]) => [name, renderer.mesh(shape)]),
      ) as Record<SurroundingShape, ReturnType<typeof renderer.mesh>>
      const pair = (key: string, shape: SurroundingShape, at: Vec3 = [0, 0, 0], turned = false) =>
        this.shades.set(put(key, made[shape], at, turned), shade)
      pair('land 1', 'land')
      pair('building 1', 'shell')
      pair('substation 1', 'substation')
      pair('switchgear 1', 'switchgear')
      pair('roof switchgear', 'switchgearRoof')
      pair('entrance 1', 'fiberRooms')
      pair('offices 1', 'offices')
      pair('roof spine', 'spineRoof')
      for (let hall = 1; hall <= HALLS; hall += 1) {
        const { x, z, side } = hallPlace(hall)
        pair(`inside ${hall}`, 'hallInside', [x, 0, z], side < 0)
        pair(`roof hall ${hall}`, `roof${hall}` as SurroundingShape)
      }
      for (const [n, s] of [[1, -1], [2, 1]]) {
        pair(`plant ${n}`, 'plant', [s * PLANT.x, 0, 0])
        pair(`roof plant ${n}`, 'plantRoof', [s * PLANT.x, 0, 0])
      }
    }
    for (let unit = 1; unit <= UNITS; unit += 1) {
      const { x, z, turned } = unitPlace(unit)
      this.farUnits.set(place(`unit ${unit}`, 'farUnit', [x, 0.22, z], turned), unit)
      this.nearUnits.set(place(`unit ${unit}`, 'nearUnit', [x, 0.22, z], turned), unit)
    }
    for (let block = 1; block <= BLOCKS; block += 1) {
      const { x, z, turned } = blockPlace(block)
      place(`block ${block}`, 'gallery', [x, 0.22, z], turned)
    }
    place('spine 1', 'spine')
    place('battery 1', 'batteries')
    place('generators 1', 'generators')
    place('bridges 1', 'bridges')
    place('coolers 1', 'coolers', [-COOLERS.x, 0, 0])
    place('coolers 2', 'coolers', [COOLERS.x, 0, 0])

    for (const [item, key] of this.keys) {
      const [kind, n] = key.split(' ')
      this.things.set(item, { kind, n: Number(n) } as Thing)
    }
    this.flows = Object.fromEntries(
      CHANNELS.map((name) => [name, [this.addFlow(), this.addFlow()]]),
    ) as typeof this.flows
    this.flies = true
    this.begin()
  }

  protected looksFor(plan: CenterPlan) {
    const looks: Looks = new Map()
    const shade = this.theme.dark ? 'dark' : 'light'
    const near = plan.nearUnit || HERO
    const arrivals = plan.ride ? this.arrivals(plan) : new Map<string, number>()
    for (const [item, key] of this.keys) {
      const layer = key.split(' ')[0]
      const isLit = !plan.lit || layer === 'land' || plan.lit.has(key) || plan.lit.has(layer)
      const itemShade = this.shades.get(item)
      const nearUnit = this.nearUnits.get(item)
      const farUnit = this.farUnits.get(item)
      const isHidden =
        plan.hidden.has(layer) || plan.hidden.has(key) ||
        (itemShade !== undefined && itemShade !== shade) ||
        (nearUnit !== undefined && nearUnit !== near) || farUnit === near
      const look: Look = {
        offset: layer === 'roof' && isHidden ? [item.home[0], item.home[1] + 26, item.home[2]] : item.home,
        visible: isHidden ? 0 : 1,
        dim: isLit ? 0 : plan.dimRest,
        ghost: false,
        arrives: arrivals.get(key),
      }
      looks.set(item, look)
    }
    return looks
  }

  /** How much of the route is lit when the light reaches each unit. */
  private arrivals({ flows }: CenterPlan) {
    const out = new Map<string, number>()
    const { cables, bend } = CHANNELS.map((name) => flows[name]).find((flow) => flow.cables.length) ?? flows.data
    for (const cable of cables) {
      const { points, marks, size } = trackOf(cable, bend)
      const [from, to] = cable.span
      points.forEach(([x, , z], i) => {
        const share = from + ((to - from) * marks[i]) / size
        for (const [item, unit] of this.farUnits) {
          const [ux, , uz] = item.home
          if (Math.abs(ux - x) > 3.2 || Math.abs(uz - z) > 7) continue
          const key = `unit ${unit}`
          out.set(key, Math.min(share, out.get(key) ?? 1))
        }
      })
    }
    return out
  }

  protected setFlows({ flows }: CenterPlan, looks: Looks) {
    let hasLight = false
    for (const name of CHANNELS) {
      const flow = flows[name]
      hasLight ||= flow.cables.length > 0
      const [next, last] = this.flows[name].reverse() as [Item, Item]
      this.setPulses(next, { ...flow, color: COLORS[name] }, looks)
      looks.set(last, { offset: [0, 0, 0], visible: 0, dim: 0, ghost: false })
    }
    this.hasMovingLight = !this.skipsMotion() && hasLight
  }

  protected applyPaint(plan: CenterPlan) {
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      highlight: hexToRgb(this.color('--accent')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    this.renderer.clearPaint()
    for (const { key, parts, tone, amount } of plan.paint) {
      const items = key.includes(' ') ? (this.byKey.get(key) ?? []) : this.layer(key)
      for (const item of items) {
        for (const part of item.mesh.parts) {
          if (!parts || parts.test(part.name)) this.renderer.paint(item, part, colors[tone], amount)
        }
      }
    }
    this.renderer.sendPaint()
  }

  private layer(name: string) {
    return [...this.keys].filter(([, key]) => key.startsWith(`${name} `)).map(([item]) => item)
  }

  /** What a click on this part means. */
  private thingAt({ item, part }: Hit): Thing | null {
    const thing = this.things.get(item)
    if (!thing) return null
    const { kind, n } = thing
    if (part.name.startsWith('Rainwater basin')) return { kind: 'basin', n: part.name.endsWith('west') ? 1 : 2 }
    if ((kind as string) === 'entrance') return { kind: 'core', n: part.name.endsWith('west') ? 1 : 2 }
    if ((kind as string) === 'bridges') return { kind: 'plant', n: part.name.endsWith('west') ? 1 : 2 }
    if (kind === 'spine' && part.name.startsWith('Network core')) return { kind: 'core', n: part.name.endsWith('north') ? 1 : 2 }
    if ((kind as string) === 'building') {
      if (part.name.startsWith('Hall')) return { kind: 'hall', n: Number(part.name.slice(5)) }
      if (part.name === 'Loading docks') return { kind: 'loading', n: 1 }
      return { kind: 'offices', n: 1 }
    }
    return { kind, n }
  }

  protected canSelect(plan: CenterPlan, item: Item, { name }: Part) {
    const key = this.keys.get(item) ?? 'inside'
    // Close to a hall, its walls let clicks through to the racks.
    return !!name && !key.startsWith('inside') && !(plan.isClose && key.startsWith('building'))
  }

  protected select(_: CenterPlan, hit: Hit | null) {
    const thing = hit && this.thingAt(hit)
    if (thing) this.onAction({ type: 'thing', thing })
  }

  protected tipFor(_: CenterPlan, hit: Hit) {
    const thing = this.thingAt(hit)
    if (!thing) return hit.part.name
    return thing.kind === 'unit' || thing.kind === 'block' ? `${hit.part.name}, ${keyOf(thing)}` : thingName(thing)
  }

  protected footprintFor() {
    return 0
  }

  /** The land around the building reaches farther than the machine in view. */
  protected reachFor() {
    return 1400
  }

  /** The site is wide and flat, so labels stay at their places. */
  protected sideFor() {
    return 'close' as const
  }

  /** The site map takes some width, and the labels here are short. */
  protected narrowBelow() {
    return 560
  }

  protected leavesLast() {
    return false
  }
}
