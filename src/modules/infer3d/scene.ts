// The room in the live 3D view.
import { Geometry, type Part } from '../rack3d/geometry'
import type { Tone } from '../rack3d/plan'
import type { Hit, Item, Mesh } from '../rack3d/renderer'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { Viewer, pass, type Looks, type SceneElements } from '../rack3d/viewer'
import { CHANNELS, type Channel } from '../center3d/flows'
import type { Shade } from '../center3d/shapes/materials'
import { drawInferSheets } from './drawings'
import { ALL_RACKS, ALL_SERVERS, HERO, OUT, PIECES, TILES, inServer, isTurned, levelOf, numbersTo, rackOf, rackPlace, travelOf, type Opening, type Piece, type Thing } from './layout'
import type { InferPlan, Tile } from './plan'
import { networkRacks, phoneScreen, rack, room, serverCables, table, trays, type Screen } from './racks'
import { city, terrace, tower } from './outside/city'
import { huts, land, roads, trees } from './outside/land'
import { LAND, SITE_NAMES, type SiteName } from './outside/layout'
import { cover, gate, shell, site, yard } from './outside/sites'
import { bezel, boardTray, chassis, closedServer, front, gpuCoolers, gpuTray, powerSupplies, tiles } from './server'
import type { Action } from './state'

const COLORS: Record<Channel, string> = { data: '--data', power: '--power', cold: '--cold', hot: '--warm', broken: '--red' }
type Role = Piece | 'coolers' | 'bezel' | 'case' | 'cables' | 'closed'
/** What stands outside the room. The rest belongs to the room. */
const OUTSIDE = new Set(['land', 'roads', 'huts', 'trees', 'city', 'tower', 'site', 'cover', 'shell', 'yard'])

export class InferScene extends Viewer<InferPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `rack 3` or `server 16`. */
  private readonly keys = new Map<Item, string>()
  /** What each item of a server is. */
  private readonly roles = new Map<Item, Role>()
  /** The floor and the phone have a light and a dark version. */
  private readonly shades = new Map<Item, Shade>()
  private readonly screens = new Map<Item, Screen>()
  private readonly tiles = new Map<Item, number>()
  /** How solid each tile was before the move, and how solid it becomes. */
  private readonly melting = new Map<Item, { from: number; to: number; arrives: number }>()
  /** What appears or leaves at its own time in a flight, as shares of the flight. */
  private readonly timed = new Map<Item, { from: number; to: number; start: number; end: number }>()
  private world: InferPlan['world'] = 'room'
  private readonly built = new Set<Shade>()
  private readonly art: ReturnType<typeof drawInferSheets>['areas']
  /** When the light reaches each item, for the colors that wait for it. */
  private arrivals = new Map<string, number>()
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(elements: SceneElements, onAction: (action: Action) => void, onNarrow: (isNarrow: boolean) => void) {
    const sheets = drawInferSheets()
    super(elements, sheets, onNarrow)
    const art = sheets.areas
    this.onAction = onAction
    this.art = art
    const mesh = (draw: (g: Geometry) => void) => this.meshOf(draw)
    const put = (key: string, shape: Mesh, at?: Vec3, turned?: boolean) => this.put(key, shape, at, turned)
    for (const shade of ['light', 'dark'] as const) {
      this.shades.set(put('room 1', mesh((g) => room(g, shade))), shade)
      for (const name of ['asks', 'reads'] as const) {
        const item = put('phone 1', mesh((g) => phoneScreen(g, art, name, shade)))
        this.shades.set(item, shade)
        this.screens.set(item, name)
      }
    }
    put('phone 1', mesh(table))
    put('network 1', mesh((g) => networkRacks(g, art)))
    put('trays 1', mesh(trays))

    const shape = mesh((g) => rack(g, art))
    for (const n of ALL_RACKS) {
      const { x, z } = rackPlace(n)
      put(`rack ${n}`, shape, [x, 0, z], isTurned(n))
    }
    const shapes: [Role, Mesh][] = [
      ['closed', mesh((g) => closedServer(g, art))],
      ['case', mesh(chassis)],
      ['coolers', mesh(gpuCoolers)],
      ['gpus', mesh((g) => gpuTray(g, art))],
      ['board', mesh((g) => boardTray(g, art))],
      ['power', mesh((g) => powerSupplies(g, art))],
      ['front', mesh((g) => front(g, art))],
      ['bezel', mesh((g) => bezel(g, art))],
    ]
    const cables = [0, 1].map((level) => mesh((g) => serverCables(g, level)))
    for (const n of ALL_SERVERS) {
      const turned = isTurned(rackOf(n))
      for (const [role, part] of shapes) this.roles.set(put(`server ${n}`, part, inServer(n, [0, 0, 0]), turned), role)
      const { x, z } = rackPlace(rackOf(n))
      this.roles.set(put(`server ${n}`, cables[levelOf(n)], [x, 0, z], turned), 'cables')
    }
    for (const layer of numbersTo(TILES)) this.tiles.set(put(`memory ${layer}`, mesh((g) => tiles(g, layer)), inServer(HERO, [0, 0, 0], OUT)), layer)
    this.flows = Object.fromEntries(
      CHANNELS.map((name) => [name, [this.addFlow(), this.addFlow()]]),
    ) as typeof this.flows
    this.flies = true
    this.begin()
  }

  private meshOf(draw: (g: Geometry) => void) {
    const g = new Geometry()
    draw(g)
    return this.renderer.mesh(g)
  }

  private put(key: string, shape: Mesh, at: Vec3 = [0, 0, 0], turned = false) {
    const item = this.renderer.place(shape, at, { turned })
    this.keys.set(item, key)
    return item
  }

  /** The world outside in the colors of one theme. The other theme waits until somebody asks for it. */
  private buildOutside(shade: Shade) {
    if (this.built.has(shade)) return
    this.built.add(shade)
    const { art } = this
    const add = (key: string, draw: (g: Geometry) => void) => this.shades.set(this.put(key, this.meshOf(draw)), shade)
    add('land 1', (g) => land(g, shade))
    add('roads 1', (g) => roads(g, shade))
    add('huts 1', (g) => huts(g, shade))
    add('trees 1', (g) => trees(g, shade))
    add('city 1', (g) => city(g, art, shade))
    add('tower 1', (g) => tower(g, art, shade))
    add('phone 1', (g) => terrace(g, shade))
    for (const name of SITE_NAMES) {
      add(`site ${name}`, (g) => site(g, art, shade, name))
      add(`cover ${name}`, (g) => cover(g, art, shade, name))
    }
    add('yard 1', (g) => yard(g, shade))
    add('shell 1', (g) => shell(g, art, shade))
    add('gate 1', (g) => gate(g, art, shade))
  }

  /** Whether this part of the world belongs to the picture. */
  private isHere({ world, site, hidden }: InferPlan, key: string) {
    const [layer, name] = key.split(' ')
    if (hidden.has(key)) return false
    if (layer === 'phone') return world === 'roof'
    if (layer === 'gate') return world === 'gate'
    if (layer === 'shell') return world === 'roof' || world === 'land'
    if (layer === 'cover') return world !== 'room' && name !== site
    return OUTSIDE.has(layer) ? world !== 'room' : world === 'room' || world === 'gate'
  }

  /** The server that has slid out. Only there a click can mean one GPU. */
  private open = 0

  protected looksFor(plan: InferPlan) {
    this.open = [...plan.open.keys()][0] ?? 0
    this.melting.clear()
    this.timed.clear()
    const looks: Looks = new Map()
    const shade = this.theme.dark ? 'dark' : 'light'
    if (plan.world !== 'room') this.buildOutside(shade)
    for (const [item, key] of this.keys) {
      const tile = this.tiles.get(item)
      if (tile) {
        const kind: Tile | undefined = plan.tiles[tile - 1]
        const isGlass = kind === 'free'
        this.melting.set(item, { from: item.visible > 0.5 ? item.glass : 1, to: isGlass ? 1 : 0, arrives: plan.arrivals.get(key) ?? 0 })
        looks.set(item, { offset: item.home, visible: kind ? 1 : 0, dim: 0, ghost: isGlass })
        continue
      }
      const [layer, n] = key.split(' ')
      const isLit = !plan.lit || layer === 'room' || OUTSIDE.has(layer) || plan.lit.has(key)
      const role = this.roles.get(item)
      const { isShown, move } = role ? this.placeOf(role, plan.open.get(Number(n))) : { isShown: true, move: [0, 0, 0] }
      const side = item.turned ? -1 : 1
      const [x, y, z] = item.home
      const isOther = (this.shades.get(item) ?? shade) !== shade || (this.screens.get(item) ?? plan.screen) !== plan.screen
      looks.set(item, {
        offset: [x + side * move[0], y + move[1], z + side * move[2]],
        visible: isShown && !isOther && this.isHere(plan, key) ? 1 : 0,
        dim: isLit ? 0 : plan.dimRest,
        ghost: false,
        arrives: plan.arrivals.get(key),
      })
      const [from, to] = [item.visible, looks.get(item)?.visible ?? 0]
      // From far away the table would look as large as the house.
      if (layer === 'phone') this.timed.set(item, to ? { from, to, start: 0.48, end: 0.64 } : { from, to, start: 0.1, end: 0.26 })
      // The roof closes when the camera is above it.
      if (layer === 'shell' && to && (this.world === 'room' || this.world === 'gate')) this.timed.set(item, { from, to, start: 0.36, end: 0.58 })
    }
    return looks
  }

  /** Where a piece of a server goes. A closed server is one simple box, and the pieces show when it opens. */
  private placeOf(role: Role, opening?: Opening): { isShown: boolean; move: Vec3 } {
    const stay: Vec3 = [0, 0, 0]
    switch (role) {
      case 'closed':
        return { isShown: !opening, move: stay }
      case 'cables':
        // Somebody unplugs the cables before a tray comes out at the back.
        return { isShown: !opening || opening === 'front', move: stay }
      case 'case':
        return { isShown: !!opening, move: stay }
      case 'bezel':
        // Somebody takes the cover off before the fans come out.
        return { isShown: !!opening && opening !== 'front', move: opening === 'front' ? [0, 0, -4] : stay }
      case 'coolers':
        return { isShown: !!opening && opening !== 'chips', move: [0, opening === 'chips' ? 2.5 : 0, travelOf('gpus', opening)] }
      default:
        return { isShown: !!opening, move: [0, 0, travelOf(role, opening)] }
    }
  }

  protected setFlows({ flows }: InferPlan, looks: Looks) {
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

  protected applyPaint({ world, paint, arrivals, tiles: kinds }: InferPlan) {
    this.arrivals = arrivals
    this.world = world
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      // The accent of the dark theme is amber, which already means slower.
      highlight: hexToRgb(this.color('--data')),
      faded: hexToRgb(this.theme.dark ? '#5c584e' : '#b9c4cc'),
    }
    this.renderer.keepPaint()
    this.renderer.clearPaint()
    const tones: Partial<Record<Tile, Tone>> = { model: 'highlight', reserved: 'faded', over: 'broken' }
    for (const [item, layer] of this.tiles) {
      const tone = tones[kinds[layer - 1]]
      if (tone) for (const part of item.mesh.parts) this.renderer.paint(item, part, colors[tone], 0.92)
    }
    for (const { key, parts, tone, amount } of paint) {
      for (const [item, name] of this.keys) {
        if (key.includes(' ') ? name !== key : !name.startsWith(`${key} `)) continue
        for (const part of item.mesh.parts) {
          if (!parts || parts.test(part.name)) this.renderer.paint(item, part, colors[tone], amount)
        }
      }
    }
    // The new colors come with the move.
    this.renderer.mixPaint(() => 0)
  }

  /** Colors change while the camera moves. Where the light goes, they wait for it. The memory fills tile by tile. */
  protected onMove(t: number, lit: number) {
    for (const [item, { from, to, start, end }] of this.timed) if (from !== to) item.visible = from + (to - from) * pass(t, start, end)
    for (const [item, { from, to, arrives }] of this.melting) {
      item.glass = from + (to - from) * (to ? pass(t, 0.1, 0.6) : pass(lit, arrives, arrives + 0.05))
      if (t >= 1 && lit >= 1) item.glass = to
      item.ghost = item.glass > 0.5
    }
    this.renderer.mixPaint((item) => {
      const arrives = this.arrivals.get(this.keys.get(item) ?? '')
      if (arrives === undefined) return pass(t, 0.05, 0.6)
      const start = Math.min(arrives, 0.95) - 0.02
      return pass(lit, start, start + 0.07)
    })
  }

  private thingAt({ item, part }: Hit): Thing | null {
    const [layer, text] = (this.keys.get(item) ?? '').split(' ')
    if (layer === 'phone' || layer === 'network' || layer === 'tower') return { kind: layer, n: 1 }
    if (layer === 'site' || layer === 'cover') return { kind: text as SiteName, n: 1 }
    if (layer === 'shell' || layer === 'gate' || layer === 'yard') return { kind: 'center', n: 1 }
    if (layer === 'roads' || layer === 'huts') return { kind: 'fiber', n: 1 }
    if (layer === 'city') return { kind: 'phone', n: 1 }
    if (layer === 'rack') return { kind: 'rack', n: Number(text) }
    if (layer !== 'server') return null
    if (this.open !== Number(text)) return { kind: 'server', n: Number(text) }
    if (part.name.startsWith('GPU ') && part.name !== 'GPU tray') return { kind: 'gpu', n: Number(part.name.slice(4)) }
    const role = this.roles.get(item)
    const piece = PIECES.findIndex((name) => name === (role === 'bezel' ? 'front' : role))
    return piece < 0 ? null : { kind: 'tray', n: piece + 1 }
  }

  /** These stand around other things, so they let clicks through: cases, cable trays and the walls of the open tray. */
  protected canSelect({ open }: InferPlan, item: Item, { name }: Part) {
    const opening = open.get(this.open)
    if ((name === 'GPU tray' && opening !== 'all') || (name === 'Motherboard tray' && opening === 'board')) return false
    return !!name && name !== 'Yard' && name !== 'Floor' && name !== 'Streets' && this.roles.get(item) !== 'case' && this.keys.get(item) !== 'trays 1' && !this.tiles.has(item)
  }

  protected select(_: InferPlan, hit: Hit | null) {
    const thing = hit && this.thingAt(hit)
    if (thing) this.onAction({ type: 'thing', thing })
  }

  protected tipFor(_: InferPlan, hit: Hit) {
    const key = this.keys.get(hit.item) ?? ''
    return hit.part.name === 'Server' || hit.part.name === 'Rack' ? key[0].toUpperCase() + key.slice(1).replace('Network 1', 'Rack') : hit.part.name
  }

  protected footprintFor() {
    return 0
  }

  protected reachFor() {
    return 1.4 * (LAND.x[1] - LAND.x[0] + LAND.z[1] - LAND.z[0])
  }

  protected sideFor() {
    return 'close' as const
  }

  protected narrowBelow() {
    return 560
  }

  /** The pieces of a server stay until they have slid back in. */
  protected leavesLast(item: Item) {
    const role = this.roles.get(item)
    return !!role && role !== 'closed' && role !== 'cables'
  }
}
