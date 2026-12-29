// The room in the live 3D view.
import { Geometry, type Part } from '../rack3d/geometry'
import type { Tone } from '../rack3d/plan'
import type { Hit, Item, Mesh } from '../rack3d/renderer'
import { hexToRgb, type Vec3 } from '../rack3d/vector'
import { Viewer, pass, type Looks, type SceneElements } from '../rack3d/viewer'
import { CHANNELS, type Channel } from '../center3d/flows'
import type { Shade } from '../center3d/shapes/materials'
import { drawTrainSheets } from './drawings'
import { ALL_COPIES, ALL_STAGES, HERO, PIECES, RACKS_PER_COPY, ROOM, SERVERS_PER_RACK, SERVER_Y, copyPlace, numbersTo, rackOf, rackX, serverPlace, travelOf, type Piece, type Thing } from './layout'
import type { TrainPlan } from './plan'
import { batteries, copy, fibers, frame, powerBar, powerShelves, rackSwitch, room, serverCables, storage } from './racks'
import { chassis, fans, gpuCoolers, gpuTray, lid, processorTray, switchTray } from './server'
import type { Action } from './state'

const COLORS: Record<Channel, string> = { data: '--data', power: '--power', cold: '--cold', hot: '--warm', broken: '--red' }

export class TrainScene extends Viewer<TrainPlan> {
  private readonly onAction: (action: Action) => void
  /** Every item with its key, such as `copy 3` or `server 16`. */
  private readonly keys = new Map<Item, string>()
  /** What comes out of a server, or what steps aside for it. */
  private readonly pieces = new Map<Item, Piece | 'coolers' | 'cables' | 'lid'>()
  /** Only the floor has a light and a dark version. */
  private readonly shades = new Map<Item, Shade>()
  /** When the light reaches each item, for the colors that wait for it. */
  private arrivals = new Map<string, number>()
  /** Two of each, so the old light can fade while the new light grows. */
  private readonly flows: Record<Channel, [Item, Item]>

  constructor(elements: SceneElements, onAction: (action: Action) => void, onNarrow: (isNarrow: boolean) => void) {
    const sheets = drawTrainSheets()
    super(elements, sheets, onNarrow)
    const art = sheets.areas
    this.onAction = onAction
    const mesh = (draw: (g: Geometry) => void) => {
      const g = new Geometry()
      draw(g)
      return this.renderer.mesh(g)
    }
    const put = (key: string, shape: Mesh, at: Vec3 = [0, 0, 0]) => {
      const item = this.renderer.place(shape, at)
      this.keys.set(item, key)
      return item
    }
    for (const shade of ['light', 'dark'] as const) this.shades.set(put('room 1', mesh((g) => room(g, shade))), shade)
    const closed = mesh((g) => copy(g, art))
    for (const n of ALL_COPIES) {
      const { x, z } = copyPlace(n)
      if (n !== HERO) put(`copy ${n}`, closed, [x, 0, z])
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
    put('storage 1', mesh(storage))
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

  /** The server that has slid out. Only there a click can mean one GPU. */
  private open = 0

  protected looksFor(plan: TrainPlan) {
    this.open = [...plan.open.keys()][0] ?? 0
    const looks: Looks = new Map()
    const shade = this.theme.dark ? 'dark' : 'light'
    for (const [item, key] of this.keys) {
      const [layer, n] = key.split(' ')
      const [x, y, z] = item.home
      const isHero = layer === 'hero' || layer === 'server'
      const isLit = !plan.lit || layer === 'room' || plan.lit.has(key) || (isHero && plan.lit.has('hero'))
      const [piece, opening] = [this.pieces.get(item), layer === 'server' ? plan.open.get(Number(n)) : undefined]
      const travel = piece === 'coolers' ? travelOf('gpus', opening) : piece && piece !== 'cables' && piece !== 'lid' ? travelOf(piece, opening) : 0
      const isOff = piece === 'coolers' && opening === 'chips'
      // Somebody unplugs the cables before a tray comes out, and takes the top off to see the back.
      const isAway = isOff || (piece === 'cables' && !!opening && opening !== 'fans') || (piece === 'lid' && opening === 'fans')
      looks.set(item, {
        offset: [x, y + (isOff ? 2.5 : 0), z + travel],
        visible: (this.shades.get(item) ?? shade) === shade && !isAway && !plan.hidden.has(key) ? 1 : 0,
        dim: isLit ? 0 : plan.dimRest,
        ghost: false,
        arrives: plan.arrivals.get(key),
      })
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
    this.renderer.mixPaint((item) => {
      const arrives = this.arrivals.get(this.keys.get(item) ?? '')
      if (arrives === undefined) return pass(t, 0.05, 0.6)
      const start = Math.min(arrives, 0.95) - 0.02
      return pass(lit, start, start + 0.07)
    })
  }

  private thingAt({ item, part }: Hit): Thing | null {
    const [layer, text] = (this.keys.get(item) ?? '').split(' ')
    if (layer === 'hero') return { kind: 'rack', n: Number(part.name.split(' ').at(-1)) }
    if (layer === 'copy') return { kind: 'copy', n: 1 }
    if (layer === 'storage') return { kind: 'storage', n: 1 }
    if (layer !== 'server') return null
    if (this.open !== Number(text)) return { kind: 'server', n: Number(text) }
    if (part.name.startsWith('GPU')) return { kind: 'gpu', n: Number(part.name.slice(4)) }
    const piece = PIECES.findIndex((name) => name === this.pieces.get(item))
    return piece < 0 ? null : { kind: 'tray', n: piece + 1 }
  }

  /** The case of an open server lets clicks through to what is inside. */
  protected canSelect(_: TrainPlan, item: Item, { name }: Part) {
    return !!name && !(name === 'Server' && this.keys.get(item) === `server ${this.open}`)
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
    return 2 * (ROOM.halfX + ROOM.halfZ)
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
