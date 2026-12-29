// The live 3D view that every model shares: the frame loop, the moving camera, the labels, the
// theme, the pointer and the keyboard. A model adds its own shapes and says how they should look.
import { LENS, directionOf, mixPoses, poseFor, shortWay, type Pose, type Shot } from './camera'
import { Flight, type Stop } from './flight'
import { Geometry, type Part } from './geometry'
import { LabelLayer, type LabelSide } from './labels'
import { MAT } from './parts/materials'
import { Renderer, type Glow, type Hit, type Item, type Theme } from './renderer'
import { pointAt, trackOf, type Cable, type Track } from './tracks'
import { add, cross, hexToLinear, length, mix, normalize, scale, subtract, type Vec3 } from './vector'

const MOVE_MS = 950
const MIN_PITCH = -0.02
const MAX_PITCH = 1.45
/** How far a visitor who stands in a room can look up and down. */
const LOOK_PITCH = 0.9
/** Below this width the labels turn into numbered pins. */
const NARROW = 720

export type Look = Pick<Item, 'offset' | 'visible' | 'dim' | 'ghost'> & {
  /** Lights up when this much of the route is lit. */
  arrives?: number
}
export type Looks = Map<Item, Look>
type Move = {
  item: Item
  from: Look & { glass: number }
  to: Look
  /** Stays until the tray has closed. */
  leavesLast: boolean
}
type Transition = {
  start: number
  duration: number
  from: Pose
  moves: Move[]
  /** The route of the camera, for models that fly between their views. */
  flight: Flight | null
  /** How long the light keeps growing after the camera has arrived. */
  tail: number
}
type Drag = { x: number; y: number; distance: number; isTouch: boolean }

/** How the camera follows the light to a view. */
export type Ride = {
  /** Views on the way, and how much of the route is lit when the camera passes them. */
  via: { shot: Shot; light: number }[]
  /** How much is lit at the start and when the camera arrives. */
  light: [number, number]
  /** Seconds for the rest of the light. */
  tail: number
  /** How far the picture changes in one second. */
  speed: number
}
/** What every plan needs to say. */
export type BasePlan = {
  shot: Shot
  cameraResets: number
  labels: { at: Vec3 }[]
  ride?: Ride | null
  /** Pixels at the top that belong to a caption, so labels stay out of them. */
  clearTop?: number
}
/** Paths that light moves along. */
export type Paths = { paths: Vec3[][]; radius: number; repeat: number; bend: number; color: string; strength: number }
/** Light that grows along cables, with pulses that run from one cable into the next. */
export type Pulses = { cables: Cable[]; radius: number; repeat: number; bend: number; color: string; swell: number }
type Tracks = { tracks: Track[]; repeat: number; radius: number }
/** Light on a route without a ride grows once the camera is close. */
const USUAL_RIDE: Ride = { via: [], light: [0, 0.45], tail: 1.1, speed: 1 }
/** Pictures that don't count when the speed is measured. */
const WARM_UP = 2
/** More dots than this only cost time. */
const MOST_GLOWS = 700

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
/** From 0 to 1 while `t` passes from `low` to `high`, with a soft start and end. */
export const pass = (t: number, low: number, high: number) => {
  const x = Math.min(1, Math.max(0, (t - low) / (high - low)))
  return x * x * (3 - 2 * x)
}
export const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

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

type Sheets = { color: HTMLCanvasElement; surface: HTMLCanvasElement }

export abstract class Viewer<P extends BasePlan> {
  protected readonly renderer: Renderer
  protected readonly calm = matchMedia('(prefers-reduced-motion: reduce)')
  protected plan: P | null = null
  protected theme: Theme = LIGHT
  protected orbit = { yaw: 0, pitch: 0, zoom: 1 }
  protected hasMovingLight = false
  /** The camera flies from view to view and light grows along its route. */
  protected flies = false
  /** Called while the light grows, with how much of the route is lit. */
  onLight: ((share: number, plan: P) => void) | null = null
  /** Called when the camera and the light have arrived. */
  onArrive: ((plan: P) => void) | null = null
  private readonly tracks = new Map<Item, Tracks>()
  /** The last picture. It fades out where a visitor asked for less motion. */
  private veil: HTMLCanvasElement | null = null
  /** Lets the camera move although the device asks for less motion. */
  private allowsMotion = false
  /** The camera sways a little while the visitor only watches. */
  private sway: { start: number } | null = null
  private wantsSway = false
  private readonly elements: SceneElements
  private readonly onNarrow: (isNarrow: boolean) => void
  private readonly labels: LabelLayer
  private readonly stop = new AbortController()
  private readonly observers: { disconnect(): void }[] = []
  private readonly prefersDark = matchMedia('(prefers-color-scheme: dark)')

  // What is on screen now.
  private pose: Pose | null = null
  private goal: Pose | null = null
  private transition: Transition | null = null
  private eye: Vec3 = [0, 0, 1]
  private forward: Vec3 = [0, 0, -1]
  private lens = LENS

  // The frame loop.
  private width = 1
  private height = 1
  private density = Math.min(2, window.devicePixelRatio || 1)
  private frameId = 0
  private lastFrame = 0
  private slowFrames = 0
  private quickFrames = 0
  private pictures = 0
  /** Set on a computer without a graphics card. The model then changes in one step. */
  private isStill = false
  /** How often the computer was too slow for movement. After the second time it stays still. */
  private lapses = 0
  private wasAway = false
  /** Milliseconds for the last picture. */
  private lastCost = 0
  private needsDraw = true
  private isOnScreen = true

  // The pointer.
  private drag: Drag | null = null
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private pinch = 0

  constructor(elements: SceneElements, sheets: Sheets, onNarrow: (isNarrow: boolean) => void) {
    this.elements = elements
    this.onNarrow = onNarrow
    this.renderer = new Renderer(elements.canvas, sheets)
    this.labels = new LabelLayer(elements.labels, elements.lines)
  }

  /** How every item should look once the move is over. */
  protected abstract looksFor(plan: P): Looks
  /** Shapes the moving light for this plan. */
  protected abstract setFlows(plan: P, looks: Looks): void
  protected abstract applyPaint(plan: P, looks: Looks): void
  /** Lets a scene change its colors on the way. `t` is the way of the camera and `lit` the way of the light. */
  protected onMove(_t: number, _lit: number) {}
  protected abstract canSelect(plan: P, item: Item, part: Part): boolean
  protected abstract select(plan: P, hit: Hit | null): void
  protected abstract tipFor(plan: P, hit: Hit): string
  /** Half the width of the soft shadow on the floor. */
  protected abstract footprintFor(plan: P): number
  /** How far past the model the view goes. The renderer decides when this is null. */
  protected reachFor(): number | null {
    return null
  }
  /** In a room, things right beside the camera must not be cut off. */
  protected closestFor(): number | null {
    return null
  }
  /** On a drawing with less width than this, close labels become numbers. */
  protected narrowBelow() {
    return NARROW
  }
  /** Items that stay in place until everything else has moved. */
  protected abstract leavesLast(item: Item): boolean
  /** Where labels go on a large screen. */
  protected sideFor(plan: P): LabelSide {
    return plan.shot.labelsAbove ? 'above' : 'beside'
  }

  /** Call this once every shape is in place. */
  protected begin() {
    this.theme = this.isDark() ? DARK : LIGHT
    this.resize()
    this.listen()
  }

  /** Moves the model to match a new plan. The first plan appears at once. */
  show(plan: P) {
    if (this.plan?.cameraResets !== plan.cameraResets) this.keepTurn()
    this.plan = plan
    this.labels.read(plan.labels)
    this.moveTo(plan, !this.pose)
  }

  zoom(by: number) {
    this.orbit.zoom = within(this.orbit.zoom * by, 0.4, 2.2)
    this.redraw()
  }

  /** Starts the next move from where the visitor has turned the camera. */
  private keepTurn() {
    const { pose, orbit } = this
    const yaw = orbit.yaw + this.swayNow()
    this.orbit = { yaw: 0, pitch: 0, zoom: 1 }
    this.sway = null
    if (!pose) return
    const [low, high] = pose.inside ? [-LOOK_PITCH, LOOK_PITCH] : [MIN_PITCH, MAX_PITCH]
    const turned = { yaw: pose.yaw + yaw, pitch: within(pose.pitch + orbit.pitch, low, high) }
    if (pose.inside) {
      const target = add(this.eye, scale(directionOf(turned.yaw, turned.pitch), -pose.distance))
      this.pose = { ...pose, ...turned, target, lens: this.lens }
    } else {
      this.pose = { ...pose, ...turned, distance: pose.distance * orbit.zoom }
    }
  }

  /** Moves the camera a little from side to side while nobody touches it. */
  setSway(isOn: boolean) {
    this.wantsSway = isOn
    if (isOn && !this.transition) this.sway ??= { start: performance.now() }
    if (!isOn && this.sway) {
      this.orbit.yaw += this.swayNow()
      this.sway = null
    }
    this.redraw()
  }

  private swayNow() {
    if (!this.sway) return 0
    const seconds = (performance.now() - this.sway.start) / 1000
    return 0.05 * Math.sin(seconds / 2.6) * pass(seconds, 0, 2)
  }

  /** The visitor asked for the full motion on a device that asks for less. */
  setMotion(isAllowed: boolean) {
    this.allowsMotion = isAllowed
    if (this.plan) this.moveTo(this.plan, true)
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

  protected color(name: string) {
    return getComputedStyle(this.elements.stage).getPropertyValue(name).trim()
  }

  protected skipsMotion() {
    return (this.calm.matches && !this.allowsMotion) || this.isStill
  }

  private moveTo(plan: P, atOnce: boolean) {
    const isInstant = atOnce || this.skipsMotion()
    if (this.flies && isInstant && !atOnce) this.dropVeil()
    const looks = this.looksFor(plan)
    this.setFlows(plan, looks)
    this.applyPaint(plan, looks)

    const goal = poseFor(plan.shot, this.width, this.height)
    const from = !this.pose || isInstant ? goal : this.pose
    goal.yaw = shortWay(from.yaw, goal.yaw)
    goal.lightAngle = shortWay(from.lightAngle, goal.lightAngle)
    this.pose = from
    this.goal = goal

    const moves = [...looks].map(([item, to]) => ({
      item,
      from: { offset: item.offset, visible: item.visible, dim: item.dim, ghost: item.ghost, glass: item.glass },
      to,
      leavesLast: to.visible === 0 && this.leavesLast(item),
    }))
    const flight = this.flies && !isInstant ? this.flightFor(plan, from, goal) : null
    this.transition = {
      start: performance.now(),
      duration: isInstant ? 1 : flight ? flight.seconds * 1000 : MOVE_MS,
      from,
      moves,
      flight,
      tail: flight && this.hasLight(looks) ? (plan.ride ?? USUAL_RIDE).tail * 1000 : 0,
    }
    // The new labels have no place yet.
    this.labels.show(false)
    this.onLight?.(isInstant ? 1 : (plan.ride?.light[0] ?? 0), plan)
    this.redraw()
  }

  private hasLight(looks: Looks) {
    return [...looks].some(([item, { visible }]) => item.light && visible > 0)
  }

  private flightFor(plan: P, from: Pose, goal: Pose) {
    const { via, light, speed } = plan.ride ?? USUAL_RIDE
    const stops: Stop[] = [{ pose: from, light: light[0] }]
    for (const { shot, light: share } of [...via, { shot: plan.shot, light: light[1] }]) {
      const before = stops[stops.length - 1].pose
      const pose = shot === plan.shot ? goal : poseFor(shot, this.width, this.height)
      pose.yaw = shortWay(before.yaw, pose.yaw)
      pose.lightAngle = shortWay(before.lightAngle, pose.lightAngle)
      stops.push({ pose, light: share })
    }
    return new Flight(stops, speed)
  }

  /** Keeps the last picture on top of the new one and lets it fade. */
  private dropVeil() {
    // The copy needs one more picture. That takes too long on a computer without a graphics chip,
    // and while the last picture is still being drawn.
    if (this.lastCost > 250 || !this.renderer.isReady()) return
    const { canvas } = this.elements
    this.veil ??= document.createElement('canvas')
    const { veil } = this
    veil.width = canvas.width
    veil.height = canvas.height
    veil.className = 'veil'
    // The drawing is empty between frames, so draw it once more before the copy.
    this.draw()
    veil.getContext('2d')?.drawImage(canvas, 0, 0)
    canvas.after(veil)
    veil.getAnimations().forEach((animation) => animation.cancel())
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease' }).onfinish = () => veil.remove()
  }

  protected addFlow() {
    const light: Partial<Item> = { light: [1, 1, 1], visible: 0, castsShadow: false }
    return this.renderer.place(this.renderer.mesh(new Geometry()), [0, 0, 0], light)
  }

  /** Lays light along cables. It grows while the camera follows it. */
  protected setPulses(item: Item, { cables, radius, repeat, bend, color, swell }: Pulses, looks: Looks) {
    const geometry = new Geometry()
    // Many cables at once are thin on the screen, so they need fewer sides.
    const sides = cables.length > 40 ? 5 : 8
    for (const { path, before, span } of cables) {
      geometry.tube(path, radius, MAT.white, bend, sides, { repeat, before, span })
    }
    this.renderer.mesh(geometry, item.mesh)
    this.tracks.set(item, { tracks: cables.map((cable) => trackOf(cable, bend)), repeat, radius })
    item.light = hexToLinear(this.color(color))
    item.swell = swell
    item.grown = 0
    item.visible = 0
    looks.set(item, { offset: [0, 0, 0], visible: cables.length ? 1 : 0, dim: 0, ghost: false })
  }

  /** The bright dots that run along every lit cable. */
  private glows(): Glow[] {
    const out: Glow[] = []
    if (!this.hasMovingLight) return out
    const turns = this.time() * 0.5
    for (const [item, { tracks, repeat, radius }] of this.tracks) {
      const { light, grown, visible } = item
      if (!light || grown === null || visible < 0.02) continue
      const add = (at: Vec3, wide: number, strength: number) => {
        const width = (radius + item.swell * length(subtract(this.eye, at))) * wide
        out.push({ at, width, rgb: light, strength })
      }
      for (const track of tracks) {
        const { before, size, span } = track
        const lit = ((grown - span[0]) / (span[1] - span[0])) * size
        if (lit <= 0) continue
        const first = Math.ceil(turns - (before + Math.min(size, lit)) * repeat)
        for (let k = first; k <= turns - before * repeat; k += 1) {
          const at = (turns - k) / repeat - before
          // A pulse fades in where its cable starts and out where it ends.
          const edge = Math.min(1, (at / size) * 12, ((size - at) / size) * 12)
          add(pointAt(track, at), 7, visible * edge)
        }
        // The front of the light is the brightest dot.
        if (lit < size) add(pointAt(track, lit), 11, visible)
        if (out.length > MOST_GLOWS) return out
      }
    }
    return out
  }

  private time() {
    return this.hasMovingLight ? (performance.now() / 1000) % 1000 : 0.3
  }

  /** Gives a moving light its shape and color. */
  protected setFlow(item: Item, { paths, radius, repeat, bend, color, strength }: Paths, looks: Looks) {
    const geometry = new Geometry()
    paths.forEach((path, i) => {
      geometry.tube(path, radius, MAT.white, bend, 8, { repeat, start: i * 0.13 })
    })
    this.renderer.mesh(geometry, item.mesh)
    item.light = hexToLinear(this.color(color))
    item.visible = 0
    looks.set(item, { offset: [0, 0, 0], visible: paths.length ? strength : 0, dim: 0, ghost: false })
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
    } else if (this.hasMovingLight || this.sway) {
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
    if (transition.flight) {
      this.fly(transition, transition.flight)
      return
    }
    const t = Math.min(1, (performance.now() - transition.start) / transition.duration)
    const position = ease(t)
    const fade = ease(Math.min(1, t * 1.35))
    for (const { item, from, to, leavesLast } of transition.moves) {
      item.offset = mix(from.offset, to.offset, position)
      item.dim = from.dim + (to.dim - from.dim) * position
      if (leavesLast) item.visible = t < 0.98 ? from.visible : 0
      else if (item.light) item.visible = to.visible * Math.max(0, (t - 0.7) / 0.3)
      else item.visible = from.visible + (to.visible - from.visible) * fade
      if (t > 0.42) {
        item.ghost = to.ghost
        item.glass = to.ghost ? 1 : 0
      }
      if (item.grown !== null) item.grown = 1
    }
    this.pose = mixPoses(transition.from, goal, position)
    this.renderer.shadowIsOld = true
    this.labels.show(t > 0.72)
    if (t >= 1) this.arrive()
  }

  private arrive() {
    this.transition = null
    this.onMove(1, 1)
    if (this.wantsSway && !this.skipsMotion()) this.sway = { start: performance.now() }
    if (!this.plan) return
    this.onLight?.(1, this.plan)
    this.onArrive?.(this.plan)
  }

  /** One step of a flight. Everything changes while the camera moves, and machines wait for the light. */
  private fly({ start, duration, tail, moves }: Transition, flight: Flight) {
    const elapsed = performance.now() - start
    const t = Math.min(1, elapsed / duration)
    const rest = tail ? within((elapsed - duration) / tail, 0, 1) : 1
    const { pose, light } = flight.at(t)
    const lit = t < 1 ? light : light + (1 - light) * (1 - (1 - rest) ** 2)
    for (const { item, from, to, leavesLast } of moves) {
      if (item.light) {
        const isNew = to.visible > 0
        item.visible = isNew ? to.visible * pass(t, 0, 0.12) : from.visible * (1 - pass(t, 0, 0.22))
        if (isNew) item.grown = lit
        continue
      }
      const appears = to.visible > from.visible
      item.offset = mix(from.offset, to.offset, pass(t, 0.02, 0.5))
      if (leavesLast) item.visible = t < 0.52 ? from.visible : 0
      else item.visible = from.visible + (to.visible - from.visible) * (appears ? pass(t, 0.02, 0.4) : pass(t, 0.12, 0.6))
      item.glass = from.glass + ((to.ghost ? 1 : 0) - from.glass) * pass(t, 0.25, 0.75)
      item.ghost = item.glass > 0.5
      const brightens = to.dim < from.dim
      const share = to.arrives !== undefined && brightens ? pass(lit, to.arrives - 0.02, to.arrives + 0.07) : pass(t, 0.1, 0.65)
      item.dim = from.dim + (to.dim - from.dim) * share
    }
    // The last pose stays the same object, so the shadows rest once the camera does.
    if (this.pose !== pose) this.renderer.shadowIsOld = true
    this.pose = pose
    this.labels.show(t > 0.9)
    this.onMove(t, lit)
    if (this.plan) this.onLight?.(lit, this.plan)
    if (t < 1 || rest < 1) return
    for (const { item, to } of moves) {
      item.dim = to.dim
      item.visible = to.visible
    }
    this.arrive()
  }

  /** Draws fewer pixels, and in the end no movement, when the computer can't keep up. */
  private watchSpeed(cost: number) {
    if (!cost) return
    // This picture waited while the page was in the background.
    if (this.wasAway) {
      this.wasAway = false
      return
    }
    this.lastCost = cost
    // The first pictures also load the shapes.
    if ((this.pictures += 1) <= WARM_UP) return
    if (this.isStill) {
      if (this.lapses > 1) return
      this.quickFrames = cost < 60 ? this.quickFrames + 1 : 0
      if (this.quickFrames < 4) return
      this.isStill = false
      this.quickFrames = 0
      if (this.plan) this.moveTo(this.plan, true)
      return
    }
    this.slowFrames = cost > 42 ? this.slowFrames + (cost > 1000 ? 8 : cost > 200 ? 5 : 1) : Math.max(0, this.slowFrames - 1)
    if (this.slowFrames < 15) return
    this.slowFrames = 0
    if (cost > 200) {
      this.isStill = true
      this.lapses += 1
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
    const reach = pose.inside
    const [low, high] = reach ? [-LOOK_PITCH, LOOK_PITCH] : [MIN_PITCH, MAX_PITCH]
    const pitch = within(pose.pitch + orbit.pitch, low, high)
    const direction = directionOf(pose.yaw + orbit.yaw + this.swayNow(), pitch)
    let { target } = pose
    this.lens = pose.lens
    if (reach) {
      // The visitor stands still and turns around. Zoom changes the lens.
      this.eye = add(pose.target, scale(directionOf(pose.yaw, pose.pitch), pose.distance))
      target = add(this.eye, scale(direction, -pose.distance))
      this.lens = within(pose.lens * orbit.zoom, 0.2, 1.5)
    } else {
      this.eye = add(pose.target, scale(direction, pose.distance * orbit.zoom))
    }
    this.forward = scale(direction, -1)
    this.renderer.draw({
      eye: this.eye,
      target,
      angle: this.lens,
      lightAngle: pose.lightAngle,
      shadowCenter: pose.shadowCenter,
      shadowRadius: pose.shadowRadius,
      time: this.time(),
      theme: this.theme,
      footprint: this.footprintFor(plan),
      reach: this.reachFor(),
      closest: this.closestFor(),
      melts: this.flies,
      glows: this.glows(),
    })
    const { width, height } = this
    const project = (at: Vec3) => this.renderer.project(at, width, height)
    this.labels.place(project, width, height, width < this.narrowBelow(), this.sideFor(plan), plan.clearTop)
  }

  // ---- Size, theme and visibility ----

  private listen() {
    const { stage, canvas } = this.elements
    const { signal } = this.stop
    const resized = new ResizeObserver(() => this.resize())
    resized.observe(stage)
    const seen = new IntersectionObserver((entries) => {
      // One call can bring several changes. The last one is the newest.
      this.isOnScreen = entries[entries.length - 1].isIntersecting
      if (!this.isOnScreen) this.wasAway = true
      this.requestFrame()
    })
    seen.observe(stage)
    const themed = new MutationObserver(() => this.updateTheme())
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    this.observers.push(resized, seen, themed)

    this.prefersDark.addEventListener('change', () => this.updateTheme(), { signal })
    this.calm.addEventListener('change', () => this.plan && this.moveTo(this.plan, true), { signal })
    const turned = () => {
      if (document.hidden) this.wasAway = true
      this.requestFrame()
    }
    document.addEventListener('visibilitychange', turned, { signal })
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
    this.onNarrow(w < this.narrowBelow())
    if (!this.plan || !this.pose) return
    const goal = poseFor(this.plan.shot, w, h)
    goal.yaw = shortWay(this.pose.yaw, goal.yaw)
    goal.lightAngle = shortWay(this.pose.lightAngle, goal.lightAngle)
    this.goal = goal
    if (this.transition?.flight) this.transition.flight = this.flightFor(this.plan, this.transition.from, goal)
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
    if (this.sway) this.setSway(false)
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
    if (isClick && this.drag && this.drag.distance <= 5 && this.plan) this.select(this.plan, this.hitAt(event))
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
    const [low, high] = this.pose.inside ? [-LOOK_PITCH, LOOK_PITCH] : [MIN_PITCH, MAX_PITCH]
    orbit.pitch = within(orbit.pitch + pitch, low - this.pose.pitch, high - this.pose.pitch)
    this.redraw()
  }

  /** The part under the pointer. */
  private hitAt(event: PointerEvent): Hit | null {
    const { plan } = this
    if (!plan) return null
    const { left, top, width, height } = this.elements.canvas.getBoundingClientRect()
    const x = ((event.clientX - left) / width) * 2 - 1
    const y = 1 - ((event.clientY - top) / height) * 2
    const slope = Math.tan(this.lens / 2)
    const right = normalize(cross(this.forward, [0, 1, 0]))
    const up = cross(right, this.forward)
    const across = scale(right, (x * slope * this.width) / this.height)
    const direction = normalize(add(this.forward, add(across, scale(up, y * slope))))
    // A tiny slope in place of zero keeps the box test from dividing by zero.
    const safe = direction.map((part) => part || 1e-6) as Vec3
    return this.renderer.pick(this.eye, safe, (item, part) => this.canSelect(plan, item, part))
  }

  /** Names the part under the mouse. */
  private showTip(event: PointerEvent | null) {
    const { canvas, tip } = this.elements
    const { plan } = this
    const hit = event && plan ? this.hitAt(event) : null
    canvas.classList.toggle('over', !!hit)
    tip.hidden = !hit
    if (!event || !plan || !hit) return
    tip.textContent = this.tipFor(plan, hit)
    const { left, top, width } = canvas.getBoundingClientRect()
    const x = Math.min(width - tip.offsetWidth - 8, event.clientX - left + 14)
    tip.style.transform = `translate(${x}px,${event.clientY - top + 16}px)`
  }
}
