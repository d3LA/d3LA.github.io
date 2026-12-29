// The rack page's 3D view: one rack or two, the light that moves along the links and what a click does.
import { drawSheets } from './drawings'
import type { Part } from './geometry'
import { LAYOUTS, superchipOf, type System } from './layout'
import type { PartBoxes, Plan, Tone } from './plan'
import { RackItems } from './rackItems'
import type { Hit, Item } from './renderer'
import type { Action } from './state'
import { hexToRgb, type Vec3 } from './vector'
import { Viewer, type Looks, type SceneElements } from './viewer'

/** Half the width of the soft shadow under one rack, under two and under a whole pod. */
const FOOTPRINT = { one: 3.4, two: 6.4, pod: 18.6 }
const FLOWS = ['main', 'faint', 'broken'] as const

export class RackScene extends Viewer<Plan> {
  private readonly onAction: (action: Action) => void
  private readonly system: System
  private readonly rack: RackItems
  private readonly flows: Record<(typeof FLOWS)[number], Item>

  constructor(
    system: System,
    elements: SceneElements,
    onAction: (action: Action) => void,
    onNarrow: (isNarrow: boolean) => void,
  ) {
    const sheets = drawSheets(system)
    super(elements, sheets, onNarrow)
    this.onAction = onAction
    this.system = system
    this.rack = new RackItems(this.renderer, system, sheets.areas)
    this.flows = Object.fromEntries(
      FLOWS.map((name) => [name, this.addFlow()]),
    ) as typeof this.flows
    this.begin()
  }

  /** The box around every named part, for placing labels. */
  get parts(): PartBoxes {
    return this.rack.parts
  }

  protected looksFor(plan: Plan) {
    return this.rack.looksFor(plan)
  }

  protected setFlows({ flow }: Plan, looks: Looks) {
    const colors = { main: '--accent2', faint: '--muted', broken: '--red' }
    const strengths = { main: 1, faint: this.theme.dark ? 0.4 : 0.5, broken: 1 }
    const { repeat, bend } = flow
    for (const name of FLOWS) {
      const radius = name === 'faint' ? flow.faintRadius : flow.radius
      const look = { radius, repeat, bend, color: colors[name], strength: strengths[name] }
      this.setFlow(this.flows[name], { paths: flow[name], ...look }, looks)
    }
    this.hasMovingLight = !this.skipsMotion() && FLOWS.some((name) => flow[name].length > 0)
  }

  protected applyPaint(plan: Plan, looks: Looks) {
    const colors: Record<Tone, Vec3> = {
      broken: hexToRgb(this.color('--red')),
      slower: hexToRgb(this.color('--amber')),
      highlight: hexToRgb(this.color('--accent')),
      faded: hexToRgb(this.theme.dark ? '#3a3832' : '#b9c4cc'),
    }
    this.renderer.clearPaint()
    this.rack.paint(plan, (item, part, tone, amount) => this.renderer.paint(item, part, colors[tone], amount))
    for (const { parts, amount } of plan.selected) {
      for (const [item, { visible }] of looks) {
        for (const part of visible ? item.mesh.parts : []) {
          if (!parts || parts.includes(part.name)) this.renderer.paint(item, part, colors.highlight, amount)
        }
      }
    }
    this.renderer.sendPaint()
  }

  protected canSelect(plan: Plan, item: Item, part: Part) {
    return this.rack.canSelect(plan, item, part)
  }

  protected select(plan: Plan, hit: Hit | null) {
    if (!hit) {
      this.onAction({ type: 'select part', name: null })
      return
    }
    const { name } = hit.part
    const machine = this.rack.machineAt(plan, hit)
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
      this.onAction({ type: 'open superchip', chip: superchipOf(LAYOUTS[this.system], Number(gpu)) })
    } else if (plan.view === 'tray' && cpu) {
      this.onAction({ type: 'open superchip', chip: Number(cpu) })
    } else if (plan.view === 'chip' && gpu) {
      this.onAction({ type: 'open GPU', gpu: Number(gpu) })
    } else {
      const part = name.replace('Cold plate, switch chip', 'NVLink switch chip')
      this.onAction({ type: 'select part', name: part })
    }
  }

  protected tipFor(plan: Plan, hit: Hit) {
    return this.rack.tipFor(plan, hit)
  }

  protected footprintFor(plan: Plan) {
    return FOOTPRINT[plan.view === 'pod' ? 'pod' : this.system === 'catalina' ? 'two' : 'one']
  }

  /** The front view has room for labels on the left. */
  protected sideFor(plan: Plan) {
    const isFront = plan.view === 'rack' && Math.abs(this.orbit.yaw) < 0.5
    return isFront ? 'left' : super.sideFor(plan)
  }

  protected leavesLast(item: Item) {
    return this.rack.isInside(item)
  }
}
