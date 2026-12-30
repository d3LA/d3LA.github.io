// What Explore shows for every place.
import { around } from '../rack3d/camera'
import type { Vec3 } from '../rack3d/vector'
import { CHIP_Y, FRONT, HERO, OPEN_STAGE, PIECES, RACK, SERVERS_PER_RACK, SHELVES, STAGES, SWITCH_Y, behind, copyPlace, gpuAt, isArea, keyOf, nvSwitchAt, rackX, serverPlace, travelOf, unitY, type Thing } from './layout'
import { COPY_SHOT, openPlace, pieceShot, rackShot, stepsShot } from './paths'
import { plugX } from './server'
import type { TrainPlan } from './plan'
import { MIDDLE } from './site/layout'
import { addArea, clearBehind } from './site/scenes'
import type { State } from './state'

export function addExplore(plan: TrainPlan, { thing, stage }: State) {
  const say = (text: string, at: Vec3, to: Thing | null = null) =>
    plan.labels.push({ text, at, action: to && { type: 'thing', thing: to } })
  const { x, z } = copyPlace(HERO)
  const front = (n: number): Vec3 => {
    const [fx, fy, fz] = serverPlace(HERO, n)
    return [fx, fy, fz + 4.6]
  }
  if (isArea(thing.kind)) return addArea(plan, thing.kind)
  switch (thing.kind) {
    case 'job':
      for (const [key, parts] of [['copy'], ['hero 1'], ['server', /Server/]] as const) plan.paint.push({ key, parts, tone: 'highlight', amount: 0.42 })
      say('One copy of the model', [x, RACK.height + 6, z], { kind: 'copy', n: 1 })
      say('Hall 1', [-200, 40, -120], { kind: 'hall', n: 1 })
      say('Hall 3', [80, 40, 2 * MIDDLE.z - 60])
      say('Rows for other work', [700, 40, 2 * MIDDLE.z - 40])
      say('Network core', [MIDDLE.x, 44, MIDDLE.z], { kind: 'network', n: 1 })
      say('Power rooms', [690, 34, -260], { kind: 'power', n: 1 })
      break
    case 'copy':
      plan.shot = COPY_SHOT
      plan.lit = new Set(['hero'])
      say('Server 1', front(1), { kind: 'server', n: 1 })
      say(`Server ${OPEN_STAGE}`, front(OPEN_STAGE), { kind: 'server', n: OPEN_STAGE })
      say(`Server ${STAGES}`, front(STAGES), { kind: 'server', n: STAGES })
      break
    case 'rack': {
      plan.shot = rackShot(thing.n)
      const at = (side: number, y: number): Vec3 => [x + rackX(thing.n) + side * 2.4, y, z + FRONT]
      const upper = thing.n * SERVERS_PER_RACK
      say('Network switch', at(1, SWITCH_Y + 0.9))
      say('Copper cables', at(1, unitY(33)))
      say(`Server ${upper}`, front(upper), { kind: 'server', n: upper })
      say('Batteries', at(-1, unitY(SHELVES.battery[1] + 1)))
      say('Power shelves', at(1, unitY(SHELVES.power[1])))
      say(`Server ${upper - 1}`, front(upper - 1), { kind: 'server', n: upper - 1 })
      break
    }
    case 'server': {
      plan.open.set(stage, 'all')
      plan.shot = stepsShot(stage)
      plan.lit = new Set([keyOf(thing)])
      const [sx, sy, sz] = serverPlace(HERO, stage)
      const tray = (text: string, n: number, side: number, y: number, mm: number) =>
        say(text, [sx + side, sy + y, sz + travelOf(PIECES[n - 1], 'all') + behind(mm)], { kind: 'tray', n })
      tray('Processors', 1, 1.26, 1.6, 374)
      tray('Memory', 1, -2.03, 1.45, 400)
      tray('PCIe switches', 2, 1.8, 0.78, 428)
      tray('Network cards', 2, -1.66, 0.8, 60)
      tray('GPUs', 3, 1.26, -0.38, 215)
      tray('NVLink switches', 3, -1.29, -0.4, 89)
      break
    }
    case 'tray': {
      const piece = PIECES[thing.n - 1]
      plan.open.set(stage, piece)
      plan.shot = pieceShot(stage, piece)
      plan.lit = new Set([`server ${stage}`])
      const [sx, sy, sz] = serverPlace(HERO, stage)
      const part = (text: string, side: number, y: number, mm: number, to: Thing | null = null) =>
        say(text, [sx + side, sy + y, sz + travelOf(piece, piece) + behind(mm)], to)
      if (piece === 'processors') {
        part('Processor', 1.26, 1.6, 374)
        part('Memory', -2.03, 1.45, 400)
        part('Second cooler', 1.6, 1.8, 230)
        part('Management card', -0.7, 1.2, 60)
      } else if (piece === 'switches') {
        part('PCIe switch', 1.8, 0.78, 428)
        part('Network cards', 1.66, 0.8, 60)
        part('Flash drives', -1.9, 0.3, 4)
        part('Cables', -1.8, 0.78, 200)
      } else if (piece === 'gpus') {
        part('GPU 8', gpuAt(8)[0], gpuAt(8)[1], 215, { kind: 'gpu', n: 8 })
        part('NVLink switches', nvSwitchAt(1)[0], nvSwitchAt(1)[1], 89)
        part('Signal boosters', 1.55, -1.5, 508)
      } else {
        // Without the rows behind it the view is free.
        clearBehind(plan)
        // Seen from here, the left side of the front is on the right.
        say('16 fans', [sx - 2.14, sy + 0.5, sz + behind(850) + travelOf('fans', 'fans')])
        say('Power bar', [sx, sy + 3.4, sz + behind(900)])
        say('Power boards', [sx - 2.5, sy + 1.2, sz + behind(690)])
        say('Cables between the trays', [sx + plugX(6), sy + 0.95, sz + behind(712)])
      }
      break
    }
    case 'gpu': {
      const [sx, sy, sz] = openPlace(stage)
      plan.open.set(stage, 'chips')
      const [gx, , gz] = gpuAt(thing.n)
      plan.shot = { ...around([sx + gx, sy + CHIP_Y, sz + gz], [0.62, 0.15, 0.95]), yaw: 0.4, pitch: 0.95 }
      say(`GPU ${thing.n}`, [sx + gx, sy + CHIP_Y, sz + gz])
      say('Memory', [sx + gx + 0.2, sy + CHIP_Y, sz + gz + 0.12])
      say('Power parts', [sx + gx - 0.2, sy + CHIP_Y, sz + gz + 0.5])
      break
    }
  }
}
