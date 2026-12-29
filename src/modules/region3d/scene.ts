// The map in the live 3D view: the land, the campuses, the cities, the fiber routes and the light that
// moves between them.
import { Geometry, type Part } from '../rack3d/geometry'
import type { Tone } from '../rack3d/plan'
import type { Hit, Item, Mesh } from '../rack3d/renderer'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { Viewer, type Looks, type SceneElements } from '../rack3d/viewer'
import { drawCenterSheets } from '../center3d/drawings'
import { CHANNELS, type Channel } from '../center3d/flows'
import { LOOKS, type Shade } from '../center3d/shapes/materials'
import { ALL_CAMPUSES, ALL_CITIES, MAP, above, campusPlace, entryPlace, type Thing } from './layout'
import { FLOOR } from './land'
import { thingName } from './places'
import type { RegionPlan } from './plan'
import { ALL_STRETCHES, LONG_ROUTES, stretchEnds } from './routes'
import { LAND_LOOKS, land, towns } from './shapes/land'
import { campus, city, entryPoint, hut, route } from './shapes/places'
import type { Action } from './state'

const COLORS: Record<Channel, string> = { data: '--data', power: '--power', cold: '--cold', hot: '--warm', broken: '--red' }

export class RegionScene extends Viewer<RegionPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `campus 3` or `route 1`. */
  private readonly keys = new Map<Item, string>()
  private readonly byKey = new Map<string, Item[]>()
  /** Everything has a light and a dark version. */
  private readonly shades = new Map<Item, Shade>()
  private readonly built = new Set<Shade>()
  private readonly areas: ReturnType<typeof drawCenterSheets>['areas']
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(elements: SceneElements, onAction: (action: Action) => void, onNarrow: (isNarrow: boolean) => void) {
    const sheets = drawCenterSheets()
    super(elements, sheets, onNarrow)
    this.onAction = onAction
    this.areas = sheets.areas
    this.flows = Object.fromEntries(
      CHANNELS.map((name) => [name, [this.addFlow(), this.addFlow()]]),
    ) as typeof this.flows
    this.flies = true
    this.begin()
  }

  /** The map in the colors of one theme. The other theme waits until somebody asks for it. */
  private buildShade(shade: Shade) {
    if (this.built.has(shade)) return
    this.built.add(shade)
    const mesh = (draw: (g: Geometry) => void) => {
      const g = new Geometry()
      draw(g)
      return this.renderer.mesh(g)
    }
    const put = (key: string, shape: Mesh, at: Vec3 = [0, 0, 0]) => {
      const item = this.renderer.place(shape, at)
      this.keys.set(item, key)
      this.byKey.set(key, [...(this.byKey.get(key) ?? []), item])
      this.shades.set(item, shade)
    }
    const [look, ground, art] = [LOOKS[shade], LAND_LOOKS[shade], this.areas]
    put('land 1', mesh((g) => land(g, ground)))
    put('towns 1', mesh((g) => towns(g, ground)))
    const campusMesh = mesh((g) => campus(g, art, look, shade))
    for (const n of ALL_CAMPUSES) put(`campus ${n}`, campusMesh, above(campusPlace(n), FLOOR + 1))
    const entryMesh = mesh((g) => entryPoint(g, art, look, shade))
    for (const n of ALL_CITIES) {
      put(`city ${n}`, mesh((g) => city(g, n, shade)))
      put(`entry ${n}`, entryMesh, above(entryPlace(n), FLOOR + 0.4))
    }
    const hutShape = new Geometry()
    hut(hutShape, look, shade)
    for (const n of ALL_STRETCHES) put(`route ${n}`, mesh((g) => route(g, n, ground, hutShape)))
  }

  protected looksFor(plan: RegionPlan) {
    const looks: Looks = new Map()
    const shade = this.theme.dark ? 'dark' : 'light'
    this.buildShade(shade)
    for (const [item, key] of this.keys) {
      const layer = key.split(' ')[0]
      const isLit = !plan.lit || plan.lit.has(key) || plan.lit.has(layer) || layer === 'land' || layer === 'towns'
      looks.set(item, {
        offset: item.home,
        visible: this.shades.get(item) === shade ? 1 : 0,
        dim: isLit ? 0 : plan.dimRest,
        ghost: false,
        arrives: plan.arrivals.get(key),
      })
    }
    return looks
  }

  protected setFlows({ flows }: RegionPlan, looks: Looks) {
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

  protected applyPaint(plan: RegionPlan) {
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      highlight: hexToRgb(this.color('--accent')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    this.renderer.clearPaint()
    // Amber shines on a dark map, so a thinner coat keeps the buildings visible.
    const coat = this.theme.dark ? 0.55 : 1
    for (const { key, parts, tone, amount } of plan.paint) {
      const items = key.includes(' ') ? (this.byKey.get(key) ?? []) : [...this.keys].filter(([, k]) => k.startsWith(`${key} `)).map(([item]) => item)
      for (const item of items) {
        for (const part of item.mesh.parts) {
          if (!parts || parts.test(part.name)) this.renderer.paint(item, part, colors[tone], amount * coat)
        }
      }
    }
    this.renderer.sendPaint()
  }

  /** What a click on this part means. */
  private thingAt({ item, part }: Hit): Thing | null {
    const [layer, text] = (this.keys.get(item) ?? '').split(' ')
    const n = Number(text)
    if (layer === 'campus') return { kind: 'campus', n }
    if (layer === 'entry' || layer === 'city') return { kind: 'entry', n }
    if (layer !== 'route') return null
    if (part.name === 'Amplifier hut') return { kind: 'hut', n: 1 }
    const long = LONG_ROUTES.findIndex(({ stretches }) => stretches.includes(n))
    // A short route to a city belongs to its entry point.
    return long >= 0 ? { kind: 'route', n: long + 1 } : { kind: 'entry', n: Number(stretchEnds(n)[1].split(' ')[1]) }
  }

  protected canSelect(_: RegionPlan, __: Item, { name }: Part) {
    return !!name
  }

  protected select(_: RegionPlan, hit: Hit | null) {
    const thing = hit && this.thingAt(hit)
    if (thing) this.onAction({ type: 'thing', thing })
  }

  protected tipFor(_: RegionPlan, hit: Hit) {
    const thing = this.thingAt(hit)
    return thing ? thingName(thing) : hit.part.name
  }

  protected footprintFor() {
    return 0
  }

  protected reachFor() {
    return 2 * (MAP.halfX + MAP.halfZ)
  }

  /** The map is wide and flat, so labels stay at their places. */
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
