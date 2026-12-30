// The campus, the training building and its racks in the live 3D view.
import { Geometry, type Part } from '../rack3d/geometry'
import type { Tone } from '../rack3d/plan'
import type { Hit, Item, Mesh } from '../rack3d/renderer'
import { surfaceOf } from '../rack3d/surface'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { Viewer, pass, type Looks, type SceneElements } from '../rack3d/viewer'
import { CHANNELS, type Channel } from '../center3d/flows'
import type { Shade } from '../center3d/shapes/materials'
import { drawTrainSheets } from './drawings'
import { ALL_COPIES, ALL_STAGES, HERO, PIECES, RACKS_PER_COPY, SERVERS_PER_RACK, SERVER_Y, SPARE_ROWS, copyPlace, numbersTo, rackOf, rackX, serverPlace, travelOf, type Area, type Piece, type Thing } from './layout'
import type { TrainPlan } from './plan'
import { batteries, copy, fibers, frame, powerBar, powerShelves, rackSwitch, serverCables } from './racks'
import { chassis, fans, gpuCoolers, gpuTray, lid, processorTray, switchTray } from './server'
import { bridge, columns, offices, shell, vehicles, wing } from './site/building'
import { campus, fiberHouse, substation, trees } from './site/campus'
import { aisleFrames, aisleGlass, core, mainTray, networkRoom, panels, powerRoom, powerYard, trays } from './site/gear'
import { BUILDINGS, CAMPUS, CEILING, DATA_BUILDING, HALLS, MIDDLE, hallAt, isNorth, twinOf } from './site/layout'
import { loft, loftFloor } from './site/loft'
import { plainHall } from './site/store'
import type { Action } from './state'

/** The ground, the walls and the trays keep their colors when other things fade back. */
const GROUNDS = new Set(['land', 'trees', 'grid', 'yard', 'shell', 'cars', 'wing', 'loft', 'store'])
/** Floors, walls and what holds other things have no page of their own. */
const PASSED = new Set(['Building', 'Corridor', 'Closed hot aisles', 'Cable trays', 'Main cable tray', 'Power cables', 'Cooling floor'])
const isNamed = (name: string) => !!name && !PASSED.has(name)
/** What a click on a part of the building opens. */
const AREAS_OF: Record<string, Area> = {
  Hall: 'hall', 'Network room': 'network', 'Network core': 'network', 'Power room': 'power', Receiving: 'people', Entrance: 'people', Operations: 'people', Trucks: 'people',
  Substation: 'power', 'Power lines': 'power', 'Fiber from outside': 'campus',
}
const AREA_OF_LAYER: Record<string, Area> = { gear: 'power', yard: 'power', net: 'network', loft: 'air', plain: 'storage' }
type Place = { at: Vec3; turned: boolean }

const COLORS: Record<Channel, string> = { data: '--data', power: '--power', cold: '--cold', hot: '--warm', broken: '--red' }

export class TrainScene extends Viewer<TrainPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `copy 3` or `server 16`. */
  private readonly keys = new Map<Item, string>()
  /** What comes out of a server, or what steps aside for it. */
  private readonly pieces = new Map<Item, Piece | 'coolers' | 'cables' | 'lid'>()
  /** Floors, walls and the land have a light and a dark version. The dark one waits until somebody asks for it. */
  private readonly shades = new Map<Item, Shade>()
  private readonly built = new Set<Shade>()
  private readonly art: ReturnType<typeof drawTrainSheets>['areas']
  /** The glass around the hot aisles. */
  private readonly panes = new Set<Item>()
  /** What appears or leaves at its own time in a flight, as shares of the flight. */
  private readonly timed = new Map<Item, { from: number; to: number; start: number; end: number }>()
  private before: TrainPlan['view'] | null = null
  private view: TrainPlan['view'] | null = null
  /** When the light reaches each item, for the colors that wait for it. */
  private arrivals = new Map<string, number>()
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(elements: SceneElements, onAction: (action: Action) => void, onNarrow: (isNarrow: boolean) => void) {
    const sheets = drawTrainSheets()
    super(elements, sheets, onNarrow)
    const art = sheets.areas
    this.onAction = onAction
    this.art = art
    const mesh = (draw: (g: Geometry) => void) => this.meshOf(draw, false)
    const put = (key: string, shape: Mesh, at?: Vec3, turned?: boolean) => this.put(key, shape, at, turned)
    const closed = mesh((g) => copy(g, art))
    for (const n of ALL_COPIES) {
      const { x, z, turned } = copyPlace(n)
      if (n !== HERO) put(`copy ${n}`, closed, [x, 0, z], turned)
      else put('hero 1', mesh((g) => {
        for (const rack of numbersTo(RACKS_PER_COPY)) {
          const at = rackX(rack)
          g.part(`Rack ${rack}`, () => frame(g, at))
          g.part(`Switch ${rack}`, () => rackSwitch(g, at, art))
          g.part(`Power shelves ${rack}`, () => powerShelves(g, at, art))
          g.part(`Batteries ${rack}`, () => batteries(g, at, art))
          g.part(`Power bar ${rack}`, () => powerBar(g, at))
          g.part(`Fibers ${rack}`, () => fibers(g, at))
        }
      }), [x, 0, z])
    }
    const spare = mesh((g) => copy(g, art, 'Other work'))
    for (const n of SPARE_ROWS) {
      const { x, z, turned } = copyPlace(n)
      put(`spare ${n}`, spare, [x, 0, z], turned)
    }
    this.buildHalls()
    const [body, top, coolers] = [mesh(chassis), mesh(lid), mesh(gpuCoolers)]
    const shapes: Record<Piece, Mesh> = {
      processors: mesh((g) => processorTray(g, art)),
      switches: mesh((g) => switchTray(g, art)),
      gpus: mesh((g) => gpuTray(g, art)),
      fans: mesh((g) => fans(g, art)),
    }
    const cables = SERVER_Y.map((_, server) => mesh((g) => g.part('Copper cables', () => serverCables(g, server))))
    const front = copyPlace(HERO)
    for (const stage of ALL_STAGES) {
      const [key, at] = [`server ${stage}`, serverPlace(HERO, stage)]
      put(key, body, at)
      this.pieces.set(put(key, top, at), 'lid')
      this.pieces.set(put(key, coolers, at), 'coolers')
      for (const piece of PIECES) this.pieces.set(put(key, shapes[piece], at), piece)
      this.pieces.set(put(key, cables[(stage - 1) % SERVERS_PER_RACK], [front.x + rackX(rackOf(stage)), 0, front.z]), 'cables')
    }
    this.flows = Object.fromEntries(
      CHANNELS.map((name) => [name, [this.addFlow(), this.addFlow()]]),
    ) as typeof this.flows
    this.flies = true
    this.begin()
  }

  /** `isExact` is for things that fill little of the box around them, such as cables, walls and rows of racks. */
  private meshOf(draw: (g: Geometry) => void, isExact = true) {
    const g = new Geometry()
    draw(g)
    const mesh = this.renderer.mesh(g)
    if (isExact) mesh.surface = surfaceOf(g, isNamed)
    return mesh
  }

  private put(key: string, shape: Mesh, at: Vec3 = [0, 0, 0], turned = false) {
    const item = this.renderer.place(shape, at, { turned })
    this.keys.set(item, key)
    return item
  }

  /** Machines that look the same in both themes: power, trays and switches in ours, and the racks next door. */
  private buildHalls() {
    const { art } = this
    const mesh = (draw: (g: Geometry) => void) => this.meshOf(draw)
    const [power, yard, tray] = [mesh((g) => { panels(g, art); powerRoom(g, art) }), mesh((g) => powerYard(g, art)), mesh(trays)]
    const [drives, servers] = [mesh((g) => plainHall(g, art.storageRack, 'Drives')), mesh((g) => plainHall(g, art.serverRack, 'Servers'))]
    for (const hall of numbersTo(HALLS)) {
      const twin = twinOf(hall)
      const place = this.wingPlace(isNorth(hall), hallAt(twin).x)
      this.put(`gear ${hall}`, power, place.at, place.turned)
      // The trays of the east hall run the other way, to the same network room.
      this.put(`gear ${hall}`, tray, place.at, place.turned !== (twin === 2))
      for (const [i, { x, z }] of BUILDINGS.entries()) this.put(i ? `yard ${hall} ${i + 1}` : `yard ${hall}`, yard, [place.at[0] + x, 0, place.at[2] + z], place.turned)
      const next = BUILDINGS[DATA_BUILDING - 1]
      this.put(`plain ${twin}`, twin === 1 ? drives : servers, [place.at[0] + next.x, 0, place.at[2] + next.z], place.turned)
    }
    const [net, middle, main] = [mesh((g) => networkRoom(g, art)), mesh((g) => core(g, art)), mesh((g) => { mainTray(g); columns(g) })]
    BUILDINGS.slice(0, DATA_BUILDING).forEach(({ x, z }, i) => {
      const key = i ? 'plain 3' : 'net 1'
      this.put(key, middle, [x, 0, z])
      for (const north of [false, true]) {
        const { at, turned } = this.wingPlace(north, 0)
        this.put(key, net, [at[0] + x, 0, at[2] + z], turned)
        this.put(key, main, [at[0] + x, 0, at[2] + z], turned)
      }
    })
    this.put('loft 1', mesh((g) => loft(g, art)))
    this.put('aisle 1', mesh(aisleFrames))
    this.panes.add(this.put('aisle 1', mesh((g) => aisleGlass(g, CEILING))))
    this.put('cars 1', mesh(vehicles))
  }

  /** Where something from the south wing goes. The north wing is the same, turned around the middle. */
  private wingPlace(north: boolean, x: number): Place {
    return north ? { at: [2 * MIDDLE.x - x, 0, 2 * MIDDLE.z], turned: true } : { at: [x, 0, 0], turned: false }
  }

  /** Floors, walls and land in the colors of one theme. */
  private buildShade(shade: Shade) {
    if (this.built.has(shade)) return
    this.built.add(shade)
    const { art } = this
    const mesh = (draw: (g: Geometry) => void) => this.meshOf(draw)
    const add = (key: string, shape: Mesh, at?: Vec3, turned?: boolean) => this.shades.set(this.put(key, shape, at, turned), shade)
    add('land 1', mesh((g) => campus(g, shade)))
    add('trees 1', mesh((g) => trees(g, shade)))
    add('grid 1', mesh((g) => substation(g, art, shade)))
    add('grid 1', mesh((g) => fiberHouse(g, art, shade)))
    const [floors, between, front] = [mesh((g) => wing(g, shade)), mesh((g) => bridge(g, shade)), mesh((g) => offices(g, art, shade))]
    BUILDINGS.slice(0, DATA_BUILDING).forEach(({ x, z }, i) => {
      const key = i ? 'store 1' : 'wing 1'
      for (const north of [false, true]) {
        const { at, turned } = this.wingPlace(north, 0)
        add(key, floors, [at[0] + x, 0, at[2] + z], turned)
      }
      add(key, between, [x, 0, z])
      add(key, front, [x, 0, z])
    })
    add('loft 1', mesh((g) => loftFloor(g, shade)))
    const names = ['Training building', 'Storage building', 'Another building']
    const shells = names.map((name) => mesh((g) => shell(g, art, shade, name)))
    BUILDINGS.forEach(({ x, z }, i) => add(`shell ${i + 1}`, shells[Math.min(i, 2)], [x, 0, z]))
  }

  /** Whether this part of the world belongs to the picture. */
  private isHere({ view, hidden }: TrainPlan, key: string) {
    if (hidden.has(key)) return false
    const [layer, n] = key.split(' ')
    switch (layer) {
      case 'land': case 'trees': case 'grid': case 'yard': case 'cars':
        return true
      case 'shell':
        return n === '1' ? view.ours === 'closed' : n === '2' ? !view.store : true
      case 'store': case 'plain':
        return view.store
      case 'loft':
        return view.ours === 'loft'
      case 'aisle':
        return view.ours !== 'closed' && view.aisles
      default:
        return view.ours !== 'closed'
    }
  }

  /** The server that has slid out. Only there a click can mean one GPU. */
  private open = 0

  protected looksFor(plan: TrainPlan) {
    this.open = [...plan.open.keys()][0] ?? 0
    const looks: Looks = new Map()
    const shade = this.theme.dark ? 'dark' : 'light'
    this.buildShade(shade)
    this.timed.clear()
    this.before = this.view
    this.view = plan.view
    for (const [item, key] of this.keys) {
      const [layer, n] = key.split(' ')
      const [x, y, z] = item.home
      const isHero = layer === 'hero' || layer === 'server'
      const isLit = !plan.lit || GROUNDS.has(layer) || plan.lit.has(key) || plan.lit.has(layer) || (isHero && plan.lit.has('hero'))
      const [piece, opening] = [this.pieces.get(item), layer === 'server' ? plan.open.get(Number(n)) : undefined]
      const travel = piece === 'coolers' ? travelOf('gpus', opening) : piece && piece !== 'cables' && piece !== 'lid' ? travelOf(piece, opening) : 0
      const isOff = piece === 'coolers' && opening === 'chips'
      // Somebody unplugs the cables before a tray comes out, and takes the top off to see the back.
      const isAway = isOff || (piece === 'cables' && !!opening && opening !== 'fans') || (piece === 'lid' && opening === 'fans')
      looks.set(item, {
        offset: [x, y + (isOff ? 2.5 : 0), z + travel],
        visible: (this.shades.get(item) ?? shade) === shade && !isAway && this.isHere(plan, key) ? 1 : 0,
        dim: isLit ? 0 : plan.dimRest,
        ghost: this.panes.has(item),
        arrives: plan.arrivals.get(key),
      })
      // A roof closes when the camera is above it, and the cooling floor comes down on the open hall.
      const [from, to] = [item.visible, looks.get(item)?.visible ?? 0]
      if ((layer === 'shell' || layer === 'loft') && to && this.before) this.timed.set(item, { from, to, start: 0.36, end: 0.58 })
    }
    return looks
  }

  protected setFlows({ flows }: TrainPlan, looks: Looks) {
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

  protected applyPaint({ paint, arrivals }: TrainPlan) {
    this.arrivals = arrivals
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      // The accent of the dark theme is amber, which already means slower.
      highlight: hexToRgb(this.color('--data')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    this.renderer.keepPaint()
    this.renderer.clearPaint()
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

  /** Colors change while the camera moves. Where the light goes, they wait for it. */
  protected onMove(t: number, lit: number) {
    for (const [item, { from, to, start, end }] of this.timed) if (from !== to) item.visible = from + (to - from) * pass(t, start, end)
    this.renderer.mixPaint((item) => {
      const arrives = this.arrivals.get(this.keys.get(item) ?? '')
      if (arrives === undefined) return pass(t, 0.05, 0.6)
      const start = Math.min(arrives, 0.95) - 0.02
      return pass(lit, start, start + 0.07)
    })
  }

  private thingAt({ item, part }: Hit): Thing | null {
    const [layer, text, building] = (this.keys.get(item) ?? '').split(' ')
    if (building) return { kind: Number(building) === DATA_BUILDING ? 'storage' : 'campus', n: 1 }
    if (layer === 'hero') return { kind: 'rack', n: Number(part.name.split(' ').at(-1)) }
    if (layer === 'copy') return { kind: 'copy', n: 1 }
    if (layer === 'spare') return { kind: 'job', n: 1 }
    if (layer === 'shell') return { kind: text === '2' ? 'storage' : text === '1' ? 'building' : 'campus', n: 1 }
    // The other building has the same rooms, but there they belong to the storage.
    if (layer === 'store') return { kind: 'storage', n: 1 }
    const area = AREAS_OF[part.name] ?? AREA_OF_LAYER[layer]
    if (area) return { kind: area, n: 1 }
    if (layer !== 'server') return null
    if (this.open !== Number(text)) return { kind: 'server', n: Number(text) }
    if (part.name.startsWith('GPU')) return { kind: 'gpu', n: Number(part.name.slice(4)) }
    const piece = PIECES.findIndex((name) => name === this.pieces.get(item))
    return piece < 0 ? null : { kind: 'tray', n: piece + 1 }
  }

  /** The case of an open server lets clicks through to what is inside. */
  protected canSelect(_: TrainPlan, item: Item, { name }: Part) {
    return isNamed(name) && !this.panes.has(item) && !(name === 'Server' && this.keys.get(item) === `server ${this.open}`)
  }

  protected select(_: TrainPlan, hit: Hit | null) {
    const thing = hit && this.thingAt(hit)
    if (thing) this.onAction({ type: 'thing', thing })
  }

  protected tipFor(_: TrainPlan, hit: Hit) {
    return hit.part.name
  }

  protected footprintFor() {
    return 0
  }

  protected reachFor() {
    return 1.6 * (CAMPUS.x[1] - CAMPUS.x[0] + CAMPUS.z[1] - CAMPUS.z[0])
  }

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
