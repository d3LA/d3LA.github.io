// The campus in the live 3D view: four data centers, the grid connection, the gas plant, the network
// hubs and the light that moves between them.
import type { Geometry, Part } from '../rack3d/geometry'
import type { Tone } from '../rack3d/plan'
import type { Hit, Item, Mesh } from '../rack3d/renderer'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { Viewer, type Look, type Looks, type SceneElements } from '../rack3d/viewer'
import { drawCenterSheets } from '../center3d/drawings'
import { CHANNELS, type Channel } from '../center3d/flows'
import { COOLERS, PLANT } from '../center3d/layout'
import { ALL_SITES, CAMPUS, hubZ, inSite, thingName, type Thing, type ThingKind } from './layout'
import type { CampusPlan } from './plan'
import { buildMachines, buildSurroundings } from './shapes'
import type { Action } from './state'

const COLORS: Record<Channel, string> = {
  data: '--data',
  power: '--power',
  cold: '--cold',
  hot: '--warm',
  broken: '--red',
}
/** What a click on each layer opens. */
const THINGS: Record<string, ThingKind> = {
  site: 'site', pad: 'site', cranes: 'site', hub: 'hub', substation: 'substation', gridLines: 'substation', line: 'substation', gas: 'gas', solar: 'solar',
}

export class CampusScene extends Viewer<CampusPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `site 3` or `hub 1`. */
  private readonly keys = new Map<Item, string>()
  private readonly byKey = new Map<string, Item[]>()
  /** The theme that an item belongs to, for the items that have two versions. */
  private readonly shades = new Map<Item, 'light' | 'dark'>()
  private readonly built = new Set<'light' | 'dark'>()
  private readonly areas: ReturnType<typeof drawCenterSheets>['areas']
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(elements: SceneElements, onAction: (action: Action) => void, onNarrow: (isNarrow: boolean) => void) {
    const sheets = drawCenterSheets()
    super(elements, sheets, onNarrow)
    this.onAction = onAction
    this.areas = sheets.areas
    const machines = this.load(buildMachines(sheets.areas))
    for (const n of ALL_SITES) {
      const key = `site ${n}`
      const at = (point: Vec3) => inSite(n, point)
      this.put(key, machines.batteries, at([0, 0, 0]))
      this.put(key, machines.generators, at([0, 0, 0]))
      this.put(key, machines.bridges, at([0, 0, 0]))
      for (const s of [-1, 1]) this.put(key, machines.coolers, at([s * COOLERS.x, 0, 0]))
      this.put(`cranes ${n}`, machines.cranes, at([0, 0, 0]))
      this.put(`line ${n}`, machines[`line${n}` as 'line1'])
    }
    this.put('gridLines 1', machines.gridLines)

    this.flows = Object.fromEntries(
      CHANNELS.map((name) => [name, [this.addFlow(), this.addFlow()]]),
    ) as typeof this.flows
    this.flies = true
    this.begin()
  }

  private load<T extends string>(shapes: Record<T, Geometry>) {
    return Object.fromEntries(
      Object.entries(shapes).map(([name, shape]) => [name, this.renderer.mesh(shape as Geometry)]),
    ) as Record<T, Mesh>
  }

  private put(key: string, mesh: Mesh, at: Vec3 = [0, 0, 0]) {
    const item = this.renderer.place(mesh, at)
    this.keys.set(item, key)
    this.byKey.set(key, [...(this.byKey.get(key) ?? []), item])
    return item
  }

  /** The land and the buildings in the colors of one theme. The other theme waits until somebody asks for it. */
  private buildShade(shade: 'light' | 'dark') {
    if (this.built.has(shade)) return
    this.built.add(shade)
    const made = this.load(buildSurroundings(this.areas, shade))
    const pair = (key: string, mesh: Mesh, at?: Vec3) => this.shades.set(this.put(key, mesh, at), shade)
    pair('ground 1', made.ground)
    pair('substation 1', made.substation)
    pair('gas 1', made.gas)
    pair('solar 1', made.solar)
    for (const n of [1, 2]) pair(`hub ${n}`, made.hub, [0, 0, hubZ(n)])
    for (const n of ALL_SITES) {
      for (const shape of ['land', 'building', 'yard'] as const) pair(`site ${n}`, made[shape], inSite(n, [0, 0, 0]))
      for (const s of [-1, 1]) pair(`site ${n}`, made.plant, inSite(n, [s * PLANT.x, 0, 0]))
      pair(`pad ${n}`, made.pad, inSite(n, [0, 0, 0]))
    }
  }

  protected looksFor(plan: CampusPlan) {
    const looks: Looks = new Map()
    const shade = this.theme.dark ? 'dark' : 'light'
    this.buildShade(shade)
    for (const [item, key] of this.keys) {
      const layer = key.split(' ')[0]
      const itemShade = this.shades.get(item)
      const isLit = !plan.lit || plan.lit.has(key) || plan.lit.has(layer) || (layer === 'ground' && !plan.lit.has('noGround'))
      const isHidden = plan.hidden.has(layer) || plan.hidden.has(key) || (itemShade !== undefined && itemShade !== shade)
      const look: Look = {
        offset: item.home,
        visible: isHidden ? 0 : 1,
        dim: isLit ? 0 : plan.dimRest,
        ghost: false,
        arrives: plan.arrivals.get(key),
      }
      looks.set(item, look)
    }
    return looks
  }

  protected setFlows({ flows }: CampusPlan, looks: Looks) {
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

  protected applyPaint(plan: CampusPlan) {
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      highlight: hexToRgb(this.color('--accent')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    this.renderer.clearPaint()
    for (const { key, parts, tone, amount } of plan.paint) {
      const items = key.includes(' ') ? (this.byKey.get(key) ?? []) : [...this.keys].filter(([, k]) => k.startsWith(`${key} `)).map(([item]) => item)
      for (const item of items) {
        for (const part of item.mesh.parts) {
          if (!parts || parts.test(part.name)) this.renderer.paint(item, part, colors[tone], amount)
        }
      }
    }
    this.renderer.sendPaint()
  }

  /** What a click on this part means. */
  private thingAt({ item, part }: Hit): Thing | null {
    const [layer, n] = (this.keys.get(item) ?? '').split(' ')
    if (layer === 'ground') return part.name === 'Main gate' ? { kind: 'gate', n: 1 } : { kind: 'duct', n: 1 }
    const kind = THINGS[layer]
    return kind ? { kind, n: kind === 'site' || kind === 'hub' ? Number(n) : 1 } : null
  }

  protected canSelect(_: CampusPlan, item: Item, { name }: Part) {
    return !!name || (this.keys.get(item) ?? '').startsWith('site')
  }

  protected select(_: CampusPlan, hit: Hit | null) {
    const thing = hit && this.thingAt(hit)
    if (thing) this.onAction({ type: 'thing', thing })
  }

  protected tipFor(_: CampusPlan, hit: Hit) {
    const thing = this.thingAt(hit)
    return thing ? thingName(thing) : hit.part.name
  }

  protected footprintFor() {
    return 0
  }

  protected reachFor() {
    return CAMPUS.south - CAMPUS.north + 1600
  }

  /** The campus is wide and flat, so labels stay at their places. */
  protected sideFor() {
    return 'close' as const
  }

  protected narrowBelow() {
    return 560
  }

  protected leavesLast() {
    return false
  }
}
