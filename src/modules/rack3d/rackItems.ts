// One detailed rack, or two that work as one. It places every machine, says how each one looks for a
// plan and knows what a click on it means. The rack page shows it alone and the hall shows it in a row.
import type { Part } from './geometry'
import {
  LAYOUTS,
  SLIDE,
  TRAY_Z,
  capital,
  nameOf,
  slotY,
  type Layout,
  type SlotKind,
  type System,
} from './layout'
import { buildParts, type PartKind } from './parts'
import type { Art } from './parts/helpers'
import type { Paint, PartBoxes, Plan, Tone } from './plan'
import type { Hit, Item, Mesh, Renderer } from './renderer'
import { add, type Vec3 } from './vector'
import type { Look, Looks } from './viewer'

/** Rack slots with a blank panel. */
const BLANK_SLOTS = [0, 1, 43, 44, 45, 46, 47]
const INSIDES = ['trayInside', 'trayPlates', 'switchInside', 'switchPlates'] as const

/** One tray. When it opens, the shapes for its inside move into it. */
type Tray = { shell: Item; lid: Item; chips: Item }

export class RackItems {
  /** The box around every named part, for placing labels. */
  readonly parts: PartBoxes = {}
  private readonly layout: Layout
  private readonly isPair: boolean

  // Everything in the racks.
  private readonly trays = new Map<number, Tray>()
  private readonly switchTrays = new Map<number, Tray>()
  private readonly shelves = new Map<number, Item>()
  /** The cables in front of each tray. They come off when the tray opens. */
  private readonly trayCables = new Map<number, Item>()
  private readonly trunks = new Map<number, Item>()
  /** Shown in the view of the whole pod only. */
  private readonly coolingRacks: Item[] = []
  private readonly body: Item[] = []
  private readonly machineOf = new Map<Item, { kind: SlotKind; n: number }>()
  private readonly floor: Item
  private readonly hasFloor: boolean
  private readonly rears: Item[] = []
  private readonly rearBezel: Item | null = null
  private readonly sides: Item[]
  private readonly insides: Record<(typeof INSIDES)[number], Item>
  /** The tray each inside shape is in now. */
  private readonly insideOf = new Map<Item, Tray>()

  /** `at` is where the rack stands. `areas` says where each panel is in the shared drawing. */
  constructor(renderer: Renderer, system: System, areas: Art, at: Vec3 = [0, 0, 0], hasFloor = true) {
    this.layout = LAYOUTS[system]
    this.isPair = system === 'catalina'
    const shapes = buildParts(system, areas)
    const kinds = Object.keys(shapes) as PartKind[]
    const meshes = new Map<PartKind, Mesh>()
    for (const kind of kinds) {
      const shape = shapes[kind]
      if (!shape) continue
      meshes.set(kind, renderer.mesh(shape))
      this.parts[kind] = shape.parts
    }

    const place = (kind: PartKind, home: Vec3 = [0, 0, 0], extra: Partial<Item> = {}) => {
      const mesh = meshes.get(kind)
      if (!mesh) throw new Error(`There is no shape called ${kind}`)
      return renderer.place(mesh, add(home, at), extra)
    }
    this.floor = place('floor', [0, 0, 0], { isFloor: true, castsShadow: false, visible: hasFloor ? 1 : 0 })
    this.hasFloor = hasFloor
    for (const { kind, n, x, y } of this.layout.slots) {
      const home: Vec3 = [x, y, TRAY_Z]
      if (kind === 'compute' || kind === 'switch') {
        const tray = {
          shell: place(kind === 'compute' ? 'trayShell' : 'switchShell', home),
          lid: place('lid', home),
          chips: place(kind === 'compute' ? 'trayChips' : 'switchChips', home, { visible: 0 }),
        }
        const group = kind === 'compute' ? this.trays : this.switchTrays
        group.set(n, tray)
        for (const item of Object.values(tray)) this.machineOf.set(item, { kind, n })
        continue
      }
      const item = place(kind, home)
      this.body.push(item)
      if (kind === 'shelf') this.shelves.set(n, item)
      if (kind === 'shelf' || this.isPair) this.machineOf.set(item, { kind, n })
    }

    if (this.isPair) {
      const [left, right] = this.layout.rackX
      for (const x of this.layout.rackX) {
        this.body.push(place('frame', [x, 0, 0]), place('bundles', [x, 0, 0]))
        this.rears.push(place('rear', [x, 0, 0]))
      }
      this.sides = [
        place('leftSide', [left, 0, 0], { blocksClicks: true }),
        place('rightSide', [right, 0, 0], { blocksClicks: true }),
      ]
      this.addCables(place)
      const width = right - left
      for (const x of [left - 2 * width, left - width, right + width, right + 2 * width]) {
        this.coolingRacks.push(place('coolingRack', [x, 0, 0], { visible: 0 }))
      }
    } else {
      for (const slot of BLANK_SLOTS) this.body.push(place('blankPanel', [0, slotY(slot), TRAY_Z]))
      this.body.push(place('frontBezel'), place('frame'))
      this.sides = [
        place('leftSide', [0, 0, 0], { blocksClicks: true }),
        place('rightSide', [0, 0, 0], { blocksClicks: true }),
      ]
      this.rears.push(place('rear'))
      this.rearBezel = place('rearBezel')
      this.body.push(this.rearBezel)
    }
    this.body.push(...this.sides, ...this.rears)
    this.insides = Object.fromEntries(
      INSIDES.map((kind) => [kind, place(kind, [0, 0, 0], { visible: 0 })]),
    ) as typeof this.insides
  }

  /** The cables at the front of both racks. Three versions take turns, so neighbors look different. */
  private addCables(place: (kind: PartKind, home: Vec3) => Item) {
    const versions = [0, 1, 2] as const
    for (const { kind, n, x, y } of this.layout.slots) {
      const version = versions[n % 3]
      if (kind === 'compute') this.trayCables.set(n, place(`trayCables${version}`, [x, y, TRAY_Z]))
      if (kind === 'switch' && n <= 9) this.trunks.set(n, place(`trunk${version}`, [0, y, TRAY_Z]))
    }
  }

  /** How every item should look once the move is over. */
  looksFor(plan: Plan) {
    const looks: Looks = new Map()
    const set = (item: Item, look: Partial<Look>) =>
      looks.set(item, { offset: item.home, visible: 1, dim: plan.dimRest, ghost: plan.seeThrough, ...look })

    for (const item of this.body) set(item, {})
    set(this.floor, { visible: this.hasFloor ? 1 : 0, dim: 0, ghost: false })
    if (this.rearBezel) {
      const isShown = plan.view === 'rack' || plan.openTray !== null || plan.openSwitchTray !== null
      set(this.rearBezel, { visible: isShown ? 1 : 0 })
    }
    // Thin fibers only add clutter once the metal is see-through.
    for (const [n, item] of this.trayCables) {
      set(item, { visible: plan.seeThrough || n === plan.openTray ? 0 : 1 })
    }
    for (const [n, item] of this.trunks) {
      const isOpen = plan.openSwitchTray !== null && (plan.openSwitchTray - 1) % this.trunks.size === n - 1
      set(item, { visible: isOpen ? 0 : 1 })
    }
    for (const item of this.coolingRacks) set(item, { visible: plan.view === 'pod' ? 1 : 0 })

    const { trayInside, trayPlates, switchInside, switchPlates } = this.insides
    const setTray = (tray: Tray, isOpen: boolean, inside: Item, plates: Item) => {
      set(tray.chips, { visible: plan.seeThrough ? 1 : 0, dim: 0, ghost: false })
      if (!isOpen) {
        set(tray.shell, { dim: plan.seeThrough ? 0.55 : plan.dimRest })
        set(tray.lid, { dim: plan.seeThrough ? 0.75 : plan.dimRest })
        return
      }
      const open = add(tray.shell.home, [0, 0, SLIDE])
      const lift = plan.platesOn ? 0 : 1.6
      set(tray.shell, { offset: open, dim: 0 })
      set(tray.lid, { offset: add(tray.lid.home, [0, 2.2, SLIDE]), visible: 0 })
      this.moveInto(tray, inside, 0, true)
      this.moveInto(tray, plates, lift, plan.platesOn)
      set(inside, { offset: open, dim: 0, ghost: false })
      set(plates, {
        offset: add(open, [0, lift, 0]),
        visible: plan.platesOn ? 1 : 0,
        dim: 0,
        ghost: false,
      })
    }
    for (const [n, tray] of this.trays) setTray(tray, plan.openTray === n, trayInside, trayPlates)
    for (const [n, tray] of this.switchTrays) {
      setTray(tray, plan.openSwitchTray === n, switchInside, switchPlates)
    }
    for (const item of Object.values(this.insides)) {
      if (looks.has(item)) continue
      const tray = this.insideOf.get(item)
      set(item, { offset: tray?.shell.home ?? item.offset, visible: 0, dim: 0, ghost: false })
    }
    return looks
  }

  /** Puts the shared inside of a tray into this tray before it slides out. */
  private moveInto(tray: Tray, item: Item, lift: number, isVisible: boolean) {
    if (item.visible >= 0.01 && this.insideOf.get(item) === tray) return
    item.offset = add(tray.shell.offset, [0, lift, 0])
    if (isVisible) item.visible = 1
    this.insideOf.set(item, tray)
  }

  /** Nothing of this rack shows. Every part goes back to its place. */
  hidden() {
    const looks: Looks = new Map()
    const hide = (item: Item) => looks.set(item, { offset: item.home, visible: 0, dim: 0, ghost: false })
    for (const item of [...this.body, this.floor, ...this.coolingRacks]) hide(item)
    for (const group of [this.trayCables, this.trunks]) for (const item of group.values()) hide(item)
    for (const group of [this.trays, this.switchTrays]) {
      for (const tray of group.values()) Object.values(tray).forEach(hide)
    }
    for (const item of Object.values(this.insides)) hide(item)
    return looks
  }

  /** Puts color on the parts the plan names. */
  paint(plan: Plan, put: (item: Item, part: Part, tone: Tone, amount: number) => void) {
    for (const { shape, n, parts, tone, amount } of plan.paint) {
      const item = this.find(shape, n ?? 0)
      for (const part of item?.mesh.parts ?? []) {
        if (item && (!parts || parts.includes(part.name))) put(item, part, tone, amount)
      }
    }
  }

  private find(shape: Paint['shape'], n: number) {
    switch (shape) {
      case 'trayShell':
        return this.trays.get(n)?.shell
      case 'trayChips':
        return this.trays.get(n)?.chips
      case 'switchShell':
        return this.switchTrays.get(n)?.shell
      case 'switchChips':
        return this.switchTrays.get(n)?.chips
      case 'shelf':
        return this.shelves.get(n)
      case 'rear':
        return this.rears[Math.max(0, n - 1)]
    }
  }

  canSelect(plan: Plan, item: Item, { name }: Part) {
    if (plan.seeThrough) {
      if (plan.mode === 'fault' && name === 'Power shelf') return true
      return name.startsWith('GPU') || name.startsWith('NVLink switch chip')
    }
    const open = plan.openTray
      ? this.trays.get(plan.openTray)
      : this.switchTrays.get(plan.openSwitchTray ?? 0)
    if (!open) return !/bezel|bracing|braces|^Fibers|^Copper cables/.test(name)
    if (Object.values(this.insides).includes(item)) {
      return plan.view === 'tray' || !/^(Superchip|Switch) board/.test(name)
    }
    return item === open.shell && name !== 'Chassis'
  }

  /** The machine a click means, when the view shows whole machines. */
  machineAt(plan: Plan, { item }: Hit) {
    const showsMachines = plan.seeThrough || ['rack', 'rear', 'pod'].includes(plan.view)
    return showsMachines ? this.machineOf.get(item) : undefined
  }

  tipFor(plan: Plan, hit: Hit) {
    const machine = this.machineAt(plan, hit)
    const text = hit.part.name
      .replace('Cold plate, GPU', 'GPU')
      .replace('Cold plate, CPU', 'Grace CPU')
      .replace(/, card \d$/, '')
    if (!machine) return text
    const gpu = plan.seeThrough && text.startsWith('GPU') ? `, ${text}` : ''
    return `${capital(nameOf(this.layout, machine.kind, machine.n))}${gpu}`
  }

  /** Holds the inside of a tray, which stays until the tray has closed. */
  isInside(item: Item) {
    return this.insideOf.has(item)
  }
}
