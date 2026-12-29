// The live 3D view. It places every machine, moves things when the plan changes, turns the model
// under the pointer and reports what the visitor selects.
import { LENS, directionOf, mixPoses, poseFor, shortWay, type Pose } from './camera'
import { drawSheets } from './drawings'
import { Geometry, type Part } from './geometry'
import { LabelLayer } from './labels'
import {
  LAYOUTS,
  SLIDE,
  TRAY_Z,
  capital,
  nameOf,
  slotY,
  superchipOf,
  type Layout,
  type SlotKind,
  type System,
} from './layout'
import { buildParts, type PartKind } from './parts'
import { MAT } from './parts/materials'
import type { Flow, Paint, PartBoxes, Plan, Tone } from './plan'
import { Renderer, type Hit, type Item, type Mesh, type Theme } from './renderer'
import type { Action } from './state'
import { add, cross, hexToLinear, hexToRgb, mix, normalize, scale, type Vec3 } from './vector'

const MOVE_MS = 950
const MIN_PITCH = -0.02
const MAX_PITCH = 1.45
/** Below this width the labels turn into numbered pins. */
const NARROW = 720
/** Half the width of the soft shadow under one rack, under two and under a whole pod. */
const FOOTPRINT = { one: 3.4, two: 6.4, pod: 18.6 }
/** Rack slots with a blank panel. */
const BLANK_SLOTS = [0, 1, 43, 44, 45, 46, 47]
const INSIDES = ['trayInside', 'trayPlates', 'switchInside', 'switchPlates'] as const
const FLOWS = ['main', 'faint', 'broken'] as const

/** One tray. When it opens, the shapes for its inside move into it. */
type Tray = { shell: Item; lid: Item; chips: Item }
type Look = Pick<Item, 'offset' | 'visible' | 'dim' | 'ghost'>
type Move = { item: Item; from: Look; to: Look; /** Stays until the tray has closed. */ leavesLast: boolean }
type Transition = { start: number; duration: number; from: Pose; moves: Move[] }
type Drag = { x: number; y: number; distance: number; isTouch: boolean }

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const DARK: Theme = {
  background: hexToLinear('#131311'),
  ghost: hexToLinear('#b5aea1'),
  exposure: 1.02,
  dark: true,
}
const LIGHT: Theme = {
  background: hexToLinear('#eef2f4'),
  ghost: hexToLinear('#33475a'),
  exposure: 1.1,
  dark: false,
}

export type SceneElements = {
  stage: HTMLElement
  canvas: HTMLCanvasElement
  labels: HTMLElement
  lines: SVGSVGElement
  tip: HTMLElement
}

export class RackScene {
  /** The box around every named part, for placing labels. */
  readonly parts: PartBoxes
  private readonly elements: SceneElements
  private readonly onAction: (action: Action) => void
  private readonly onNarrow: (isNarrow: boolean) => void
  private readonly renderer: Renderer
  private readonly labels: LabelLayer
  private readonly stop = new AbortController()
  private readonly observers: { disconnect(): void }[] = []
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly prefersDark = matchMedia('(prefers-color-scheme: dark)')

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
  private readonly rears: Item[] = []
  private readonly rearBezel: Item | null = null
  private readonly sides: Item[]
  private readonly insides: Record<(typeof INSIDES)[number], Item>
  /** The tray each inside shape is in now. */
  private readonly insideOf = new Map<Item, Tray>()
  private readonly flows: Record<(typeof FLOWS)[number], Item>

  // What is on screen now.
  private plan: Plan | null = null
  private theme: Theme = LIGHT
  private pose: Pose | null = null
  private goal: Pose | null = null
  private transition: Transition | null = null
  private orbit = { yaw: 0, pitch: 0, zoom: 1 }
  private eye: Vec3 = [0, 0, 1]
  private forward: Vec3 = [0, 0, -1]
  private hasMovingLight = false

  // The frame loop.
  private width = 1
  private height = 1
  private density = Math.min(2, window.devicePixelRatio || 1)
  private frameId = 0
  private lastFrame = 0
  private slowFrames = 0
  /** Set on a computer without a graphics card. The model then changes in one step. */
  private isStill = false
  private needsDraw = true
  private isOnScreen = true

  // The pointer.
  private drag: Drag | null = null
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private pinch = 0

  constructor(
    system: System,
    elements: SceneElements,
    onAction: (action: Action) => void,
    onNarrow: (isNarrow: boolean) => void,
  ) {
    this.elements = elements
    this.onAction = onAction
    this.onNarrow = onNarrow
    this.layout = LAYOUTS[system]
    this.isPair = system === 'catalina'
    const sheets = drawSheets(system)
    const renderer = new Renderer(elements.canvas, sheets)
    this.renderer = renderer
    this.labels = new LabelLayer(elements.labels, elements.lines)

    const shapes = buildParts(system, sheets.areas)
    const kinds = Object.keys(shapes) as PartKind[]
    const meshes = new Map<PartKind, Mesh>()
    this.parts = {}
    for (const kind of kinds) {
      const shape = shapes[kind]
      if (!shape) continue
      meshes.set(kind, renderer.mesh(shape))
      this.parts[kind] = shape.parts
    }

    const place = (kind: PartKind, home: Vec3 = [0, 0, 0], extra: Partial<Item> = {}) => {
      const mesh = meshes.get(kind)
      if (!mesh) throw new Error(`There is no shape called ${kind}`)
      return renderer.place(mesh, home, extra)
    }
    this.floor = place('floor', [0, 0, 0], { isFloor: true, castsShadow: false })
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
    this.flows = Object.fromEntries(
      FLOWS.map((name) => {
        const light: Partial<Item> = { light: [1, 1, 1], visible: 0, castsShadow: false }
        return [name, renderer.place(renderer.mesh(new Geometry()), [0, 0, 0], light)]
      }),
    ) as typeof this.flows

    this.theme = this.isDark() ? DARK : LIGHT
    this.resize()
    this.listen()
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

  /** Moves the model to match a new plan. The first plan appears at once. */
  show(plan: Plan) {
    if (this.plan?.cameraResets !== plan.cameraResets) this.orbit = { yaw: 0, pitch: 0, zoom: 1 }
    this.plan = plan
    this.labels.read(plan.labels)
    this.moveTo(plan, !this.pose)
  }

  zoom(by: number) {
    this.orbit.zoom = within(this.orbit.zoom * by, 0.4, 2.2)
    this.redraw()
  }

  resetCamera() {
    this.orbit = { yaw: 0, pitch: 0, zoom: 1 }
    this.redraw()
  }

  /** Stops everything and gives the graphics memory back. */
  dispose() {
    this.stop.abort()
    for (const observer of this.observers) observer.disconnect()
    cancelAnimationFrame(this.frameId)
    this.isOnScreen = false
    this.renderer.dispose()
  }

  // ---- Moving from one plan to the next ----

  private isDark() {
    const chosen = document.documentElement.dataset.theme
    return chosen ? chosen === 'dark' : this.prefersDark.matches
  }

  private color(name: string) {
    return getComputedStyle(this.elements.stage).getPropertyValue(name).trim()
  }

  private skipsMotion() {
    return this.calm.matches || this.isStill
  }

  private moveTo(plan: Plan, atOnce: boolean) {
    const isInstant = atOnce || this.skipsMotion()
    const looks = this.looksFor(plan)
    this.setFlows(plan.flow, looks)
    this.applyPaint(plan, looks)

    const goal = poseFor(plan.shot, this.width, this.height)
    const from = !this.pose || isInstant ? goal : this.pose
    goal.yaw = shortWay(from.yaw, goal.yaw)
    goal.lightAngle = shortWay(from.lightAngle, goal.lightAngle)
    this.pose = from
    this.goal = goal

    const moves = [...looks].map(([item, to]) => ({
      item,
      from: { offset: item.offset, visible: item.visible, dim: item.dim, ghost: item.ghost },
      to,
      leavesLast: to.visible === 0 && this.insideOf.has(item),
    }))
    this.transition = { start: performance.now(), duration: isInstant ? 1 : MOVE_MS, from, moves }
    this.redraw()
  }

  /** How every item should look once the move is over. */
  private looksFor(plan: Plan) {
    const looks = new Map<Item, Look>()
    const set = (item: Item, look: Partial<Look>) =>
      looks.set(item, { offset: item.home, visible: 1, dim: plan.dimRest, ghost: plan.seeThrough, ...look })

    for (const item of this.body) set(item, {})
    set(this.floor, { dim: 0, ghost: false })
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

  private setFlows(flow: Flow, looks: Map<Item, Look>) {
    const colors = { main: '--accent2', faint: '--muted', broken: '--red' }
    const strength = { main: 1, faint: this.theme.dark ? 0.4 : 0.5, broken: 1 }
    for (const name of FLOWS) {
      const item = this.flows[name]
      const radius = name === 'faint' ? flow.faintRadius : flow.radius
      const geometry = new Geometry()
      flow[name].forEach((path, i) => {
        geometry.tube(path, radius, MAT.white, flow.bend, 8, { repeat: flow.repeat, start: i * 0.13 })
      })
      this.renderer.mesh(geometry, item.mesh)
      item.light = hexToLinear(this.color(colors[name]))
      item.visible = 0
      const visible = flow[name].length ? strength[name] : 0
      looks.set(item, { offset: [0, 0, 0], visible, dim: 0, ghost: false })
    }
    this.hasMovingLight = !this.skipsMotion() && FLOWS.some((name) => flow[name].length > 0)
  }

  private applyPaint(plan: Plan, looks: Map<Item, Look>) {
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      highlight: hexToRgb(this.color('--accent')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    const paint = (item: Item | undefined, names: string[] | undefined, tone: Tone, amount: number) => {
      for (const part of item?.mesh.parts ?? []) {
        if (item && (!names || names.includes(part.name))) {
          this.renderer.paint(item, part, colors[tone], amount)
        }
      }
    }
    this.renderer.clearPaint()
    for (const { shape, n, parts, tone, amount } of plan.paint) {
      paint(this.find(shape, n ?? 0), parts, tone, amount)
    }
    for (const { parts, amount } of plan.selected) {
      for (const [item, look] of looks) if (look.visible) paint(item, parts, 'highlight', amount)
    }
    this.renderer.sendPaint()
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

  // ---- The frame loop. It runs only while something moves and the model is on screen ----

  private redraw() {
    this.needsDraw = true
    this.requestFrame()
  }

  private requestFrame() {
    if (this.frameId || !this.isOnScreen || document.hidden) return
    this.frameId = requestAnimationFrame((time) => this.frame(time))
  }

  private frame(time: number) {
    this.frameId = 0
    // Waiting for the last picture keeps work from piling up on a slow computer.
    if (!this.renderer.isReady()) {
      this.requestFrame()
      return
    }
    this.watchSpeed(this.renderer.takeCost())
    if (this.transition || this.needsDraw) {
      this.step(time)
    } else if (this.hasMovingLight) {
      // Moving light alone needs no more than about 40 pictures a second.
      if (time - this.lastFrame < 24) this.requestFrame()
      else this.step(time)
    }
  }

  private step(time: number) {
    this.advance()
    this.lastFrame = time
    this.draw()
    this.needsDraw = false
    // One more turn, even at rest, to see how long this picture took.
    this.requestFrame()
  }

  /** Moves everything one step closer to the plan. */
  private advance() {
    const { transition, goal } = this
    if (!transition || !goal) return
    const t = Math.min(1, (performance.now() - transition.start) / transition.duration)
    const position = ease(t)
    const fade = ease(Math.min(1, t * 1.35))
    for (const { item, from, to, leavesLast } of transition.moves) {
      item.offset = mix(from.offset, to.offset, position)
      item.dim = from.dim + (to.dim - from.dim) * position
      if (leavesLast) item.visible = t < 0.98 ? from.visible : 0
      else if (item.light) item.visible = to.visible * Math.max(0, (t - 0.7) / 0.3)
      else item.visible = from.visible + (to.visible - from.visible) * fade
      if (t > 0.42) item.ghost = to.ghost
    }
    this.pose = mixPoses(transition.from, goal, position)
    this.renderer.shadowIsOld = true
    this.labels.show(t > 0.72)
    if (t >= 1) this.transition = null
  }

  /** Draws fewer pixels, and in the end no movement, when the computer can't keep up. */
  private watchSpeed(cost: number) {
    if (this.isStill || !cost) return
    this.slowFrames = cost > 42 ? this.slowFrames + (cost > 200 ? 5 : 1) : Math.max(0, this.slowFrames - 1)
    if (this.slowFrames < 15) return
    this.slowFrames = 0
    if (cost > 200) {
      this.isStill = true
      this.density = Math.min(this.density, 0.75)
      if (this.plan) this.moveTo(this.plan, true)
    } else if (this.density > 1) {
      this.density = Math.max(1, this.density * 0.75)
    }
    this.renderer.resize(this.width, this.height, this.density)
    this.needsDraw = true
  }

  private draw() {
    const { pose, plan, orbit } = this
    if (!pose || !plan) return
    const pitch = within(pose.pitch + orbit.pitch, MIN_PITCH, MAX_PITCH)
    const direction = directionOf(pose.yaw + orbit.yaw, pitch)
    this.eye = add(pose.target, scale(direction, pose.distance * orbit.zoom))
    this.forward = scale(direction, -1)
    this.renderer.draw({
      eye: this.eye,
      target: pose.target,
      angle: LENS,
      lightAngle: pose.lightAngle,
      shadowCenter: pose.shadowCenter,
      shadowRadius: pose.shadowRadius,
      time: this.hasMovingLight ? (performance.now() / 1000) % 1000 : 0.3,
      theme: this.theme,
      footprint: FOOTPRINT[plan.view === 'pod' ? 'pod' : this.isPair ? 'two' : 'one'],
    })
    const { width, height } = this
    const isFront = plan.view === 'rack' && Math.abs(orbit.yaw) < 0.5
    const side = plan.shot.labelsAbove ? 'above' : isFront ? 'left' : 'beside'
    const project = (at: Vec3) => this.renderer.project(at, width, height)
    this.labels.place(project, width, height, width < NARROW, side)
  }

  // ---- Size, theme and visibility ----

  private listen() {
    const { stage, canvas } = this.elements
    const { signal } = this.stop
    const resized = new ResizeObserver(() => this.resize())
    resized.observe(stage)
    const seen = new IntersectionObserver(([entry]) => {
      this.isOnScreen = entry.isIntersecting
      this.requestFrame()
    })
    seen.observe(stage)
    const themed = new MutationObserver(() => this.updateTheme())
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    this.observers.push(resized, seen, themed)

    this.prefersDark.addEventListener('change', () => this.updateTheme(), { signal })
    this.calm.addEventListener('change', () => this.plan && this.moveTo(this.plan, true), { signal })
    document.addEventListener('visibilitychange', () => this.requestFrame(), { signal })
    // The label widths change when the site's font arrives.
    void document.fonts.ready.then(() => {
      if (signal.aborted) return
      this.readLabels()
      this.redraw()
    })

    canvas.addEventListener('pointerdown', (event) => this.pointerDown(event))
    canvas.addEventListener('pointermove', (event) => this.pointerMove(event))
    canvas.addEventListener('pointerup', (event) => this.pointerUp(event, true))
    canvas.addEventListener('pointercancel', (event) => this.pointerUp(event, false))
    canvas.addEventListener('pointerleave', () => this.showTip(null))
    canvas.addEventListener('keydown', (event) => this.keyDown(event))
    canvas.addEventListener('wheel', (event) => this.wheel(event), { passive: false })
  }

  /** Reads the labels again after React rewrites them, for example as pins on a phone. */
  readLabels() {
    if (this.plan) this.labels.read(this.plan.labels)
    this.redraw()
  }

  private resize() {
    const { width, height } = this.elements.stage.getBoundingClientRect()
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))]
    if (w === this.width && h === this.height) return
    this.width = w
    this.height = h
    this.elements.lines.setAttribute('viewBox', `0 0 ${w} ${h}`)
    this.renderer.resize(w, h, this.density)
    this.onNarrow(w < NARROW)
    if (!this.plan || !this.pose) return
    const goal = poseFor(this.plan.shot, w, h)
    goal.yaw = shortWay(this.pose.yaw, goal.yaw)
    goal.lightAngle = shortWay(this.pose.lightAngle, goal.lightAngle)
    this.goal = goal
    if (!this.transition) this.pose = goal
    this.renderer.shadowIsOld = true
    // A canvas is empty after a size change, so draw now and avoid a flash.
    this.needsDraw = true
    cancelAnimationFrame(this.frameId)
    this.frameId = 0
    this.step(performance.now())
  }

  private updateTheme() {
    const theme = this.isDark() ? DARK : LIGHT
    if (theme === this.theme) return
    this.theme = theme
    if (this.plan) this.moveTo(this.plan, true)
  }

  // ---- Pointer and keyboard ----

  private pointerDown(event: PointerEvent) {
    const { clientX: x, clientY: y, pointerId, pointerType } = event
    this.pointers.set(pointerId, { x, y })
    this.drag = { x, y, distance: 0, isTouch: pointerType === 'touch' }
    if (!this.drag.isTouch) this.elements.canvas.setPointerCapture(pointerId)
    this.showTip(null)
  }

  private pointerMove(event: PointerEvent) {
    const { clientX: x, clientY: y, pointerId } = event
    if (this.pointers.has(pointerId)) this.pointers.set(pointerId, { x, y })
    const { drag } = this
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const spread = Math.hypot(a.x - b.x, a.y - b.y)
      if (this.pinch) this.zoom(this.pinch / spread)
      this.pinch = spread
      if (drag) drag.distance = 99
      return
    }
    if (!drag) {
      if (event.pointerType === 'mouse' && !this.transition) this.showTip(event)
      return
    }
    const right = x - drag.x
    const down = y - drag.y
    drag.x = x
    drag.y = y
    drag.distance += Math.abs(right) + Math.abs(down)
    // A small shake of the hand is still a click. On a phone, up and down scrolls the page.
    if (drag.distance > 5) this.turn(-right * 0.006, drag.isTouch ? 0 : down * 0.005)
  }

  private pointerUp(event: PointerEvent, isClick: boolean) {
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinch = 0
    if (isClick && this.drag && this.drag.distance <= 5) this.select(this.hitAt(event))
    if (!this.pointers.size) this.drag = null
  }

  private wheel(event: WheelEvent) {
    // Pinching on a trackpad arrives as a wheel event with Control held.
    if (!event.ctrlKey) return
    event.preventDefault()
    this.zoom(Math.exp(event.deltaY * 0.01))
  }

  private keyDown(event: KeyboardEvent) {
    const keys: Record<string, () => void> = {
      ArrowLeft: () => this.turn(0.12, 0),
      ArrowRight: () => this.turn(-0.12, 0),
      ArrowUp: () => this.turn(0, 0.08),
      ArrowDown: () => this.turn(0, -0.08),
      '+': () => this.zoom(0.8),
      '=': () => this.zoom(0.8),
      '-': () => this.zoom(1.25),
    }
    const press = keys[event.key]
    if (!press) return
    event.preventDefault()
    press()
  }

  private turn(yaw: number, pitch: number) {
    if (!this.pose) return
    const { orbit } = this
    orbit.yaw += yaw
    orbit.pitch = within(orbit.pitch + pitch, MIN_PITCH - this.pose.pitch, MAX_PITCH - this.pose.pitch)
    this.redraw()
  }

  /** The part under the pointer. */
  private hitAt(event: PointerEvent): Hit | null {
    const { plan } = this
    if (!plan) return null
    const { left, top, width, height } = this.elements.canvas.getBoundingClientRect()
    const x = ((event.clientX - left) / width) * 2 - 1
    const y = 1 - ((event.clientY - top) / height) * 2
    const slope = Math.tan(LENS / 2)
    const right = normalize(cross(this.forward, [0, 1, 0]))
    const up = cross(right, this.forward)
    const across = scale(right, (x * slope * this.width) / this.height)
    const direction = normalize(add(this.forward, add(across, scale(up, y * slope))))
    // A tiny slope in place of zero keeps the box test from dividing by zero.
    const safe = direction.map((part) => part || 1e-6) as Vec3
    return this.renderer.pick(this.eye, safe, (item, part) => this.canSelect(plan, item, part))
  }

  private canSelect(plan: Plan, item: Item, { name }: Part) {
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
  private machineAt(plan: Plan, { item }: Hit) {
    const showsMachines = plan.seeThrough || ['rack', 'rear', 'pod'].includes(plan.view)
    return showsMachines ? this.machineOf.get(item) : undefined
  }

  private select(hit: Hit | null) {
    const { plan } = this
    if (!plan) return
    if (!hit) {
      this.onAction({ type: 'select part', name: null })
      return
    }
    const { name } = hit.part
    const machine = this.machineAt(plan, hit)
    if (machine) {
      const gpu = name.match(/^GPU (\d)/)?.[1]
      const chip = name.match(/chip (\d)/)?.[1]
      const cell = gpu ? Number(gpu) : chip ? Number(chip) - 1 : null
      this.onAction({ type: 'choose', ...machine, cell })
      return
    }
    if (plan.mode !== 'explore') return
    const gpu = name.match(/GPU (\d)$/)?.[1]
    const cpu = name.match(/^(?:Grace|Cold plate,) CPU (\d)$/)?.[1]
    if (plan.view === 'tray' && gpu) {
      this.onAction({ type: 'open superchip', chip: superchipOf(this.layout, Number(gpu)) })
    } else if (plan.view === 'tray' && cpu) {
      this.onAction({ type: 'open superchip', chip: Number(cpu) })
    } else if (plan.view === 'chip' && gpu) {
      this.onAction({ type: 'open GPU', gpu: Number(gpu) })
    } else {
      const part = name.replace('Cold plate, switch chip', 'NVLink switch chip')
      this.onAction({ type: 'select part', name: part })
    }
  }

  /** Names the part under the mouse. */
  private showTip(event: PointerEvent | null) {
    const { canvas, tip } = this.elements
    const { plan } = this
    const hit = event && plan ? this.hitAt(event) : null
    canvas.classList.toggle('over', !!hit)
    tip.hidden = !hit
    if (!event || !plan || !hit) return
    let text = hit.part.name
      .replace('Cold plate, GPU', 'GPU')
      .replace('Cold plate, CPU', 'Grace CPU')
      .replace(/, card \d$/, '')
    const machine = this.machineAt(plan, hit)
    if (machine) {
      const gpu = plan.seeThrough && text.startsWith('GPU') ? `, ${text}` : ''
      text = `${capital(nameOf(this.layout, machine.kind, machine.n))}${gpu}`
    }
    tip.textContent = text
    const { left, top, width } = canvas.getBoundingClientRect()
    const x = Math.min(width - tip.offsetWidth - 8, event.clientX - left + 14)
    tip.style.transform = `translate(${x}px,${event.clientY - top + 16}px)`
  }
}
