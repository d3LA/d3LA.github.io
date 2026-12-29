import type { Shot } from '../rack3d/camera'
import type { Vec3 } from '../rack3d/vector'
import {
  CDU_X,
  CORRIDOR_X,
  GALLERY_X,
  HOT_HALF,
  POD_Z,
  RACK_HEIGHT,
  ROW_END,
  WALL_Z,
  cduZ,
  fanPlace,
  keyOf,
  placeOf,
  podOf,
  podOfCdu,
  rackIn,
  rowZ,
  supportIn,
  type Machine,
} from './layout'
import { HALL_SHOT, type HallPlan, type Label } from './plan'
import { BUSWAYS, MAINS, PIPES, TRAY } from './shapes/overhead'
import type { Action, State } from './state'

const label = (text: string, at: Vec3, action: Action | null = null): Label => ({ text, at, action })
const open = (machine: Machine): Action => ({ type: 'machine', machine })
const view = (name: State['view']): Action => ({ type: 'view', view: name })
/** Eye height of a person, 1.65 m. */
const EYES = 16.5

const around = (at: Vec3, [x, y, z]: Vec3): Pick<Shot, 'low' | 'high'> => ({
  low: [at[0] - x, at[1] - y, at[2] - z],
  high: [at[0] + x, at[1] + y, at[2] + z],
})

export function addExplore(plan: HallPlan, state: State) {
  if (state.machine) {
    addMachine(plan, state.machine)
    return
  }
  const inside = () => plan.hidden.delete('ceiling')
  const lastRow = rowZ(6)
  switch (state.view) {
    case 'hall':
      plan.shot = HALL_SHOT
      plan.labels = [
        label('48 GPU racks', [3, RACK_HEIGHT * 0.6, lastRow + 5], open({ kind: 'gpu', n: rackIn(6, 5) })),
        label('48 networking and storage racks', [-50, 12, lastRow + 5], open(supportIn(6, 'ethernet'))),
        label('6 fan walls', [fanPlace(3).x, 20, fanPlace(3).z], open({ kind: 'fan', n: 3 })),
        label('24 busways', [-ROW_END - 4, 33, rowZ(4)], view('cold')),
        label('Sealed hot aisle', [-10, 40, POD_Z[2]], view('hot')),
        label('9 coolant units', [CDU_X, 22, cduZ(6)], view('cooling')),
        label('Power feeds', [-ROW_END - 12, 41, -100], null),
      ]
      break
    case 'plan':
      plan.shot = {
        low: [-GALLERY_X, 0, -WALL_Z],
        high: [CORRIDOR_X, 5, WALL_Z],
        yaw: 0,
        pitch: 1.45,
        lens: 0.14,
        labelsAbove: true,
      }
      for (const layer of ['busways', 'tray', 'cross', 'pipes', 'headers', 'glass', 'feeders', 'mains', 'gallery']) {
        plan.hidden.add(layer)
      }
      plan.labels = [
        ...POD_Z.map((z, i) => label(`Pod ${i + 1}, hot aisle`, [[-30, 1, 62][i], 1, z], view('hot'))),
        label('Cold aisle', [36, 1, -31], view('cold')),
        label('Cold aisle', [-60, 1, 31], view('cold')),
        label('Coolant units', [CDU_X, 22, cduZ(8)], view('cooling')),
        label('Fan walls', [fanPlace(1).x - 6, 30, fanPlace(1).z], open({ kind: 'fan', n: 1 })),
      ]
      break
    case 'cold': {
      inside()
      const z4 = rowZ(4)
      const z5 = rowZ(5)
      plan.shot = { ...around([60, 18, 31], [1, 1, 1]), from: [-72, EYES, 31], yaw: 0.4, pitch: 0, lens: 1.05 }
      plan.labels = [
        label('Fiber tray', [-40, TRAY.y, z4 + TRAY.z + 2]),
        label('Busways', [-30, BUSWAYS[2].y, z4 + BUSWAYS[2].z + 0.6]),
        label('Leaf switches', [-34, 14, z4 + 5], open(supportIn(4, 'leaf'))),
        label('GPU racks of row 4', [-15, 10, z4 + 5.6], open({ kind: 'gpu', n: rackIn(4, 2) })),
        label('GPU racks of row 5', [-15, 10, z5 - 5.6], open({ kind: 'gpu', n: rackIn(5, 7) })),
        label('Spine and core switches', [-42, 16, z5 - 5], open(supportIn(5, 'core'))),
      ]
      break
    }
    case 'hot':
      inside()
      plan.shot = {
        ...around([60, 20, POD_Z[2]], [1, 1, 1]),
        from: [-55, EYES, POD_Z[2]],
        yaw: 0.2,
        pitch: 0,
        lens: 1.05,
      }
      plan.hidden.add('glass')
      plan.labels = [
        label('Supply pipe, 40 °C', [-12, PIPES.y, POD_Z[2] - PIPES.z]),
        label('Return pipe, 50 °C', [-12, PIPES.y, POD_Z[2] + PIPES.z]),
        label('Two hoses per GPU rack', [-21 - 2.1, 27, POD_Z[2] - HOT_HALF - 2.7]),
        label('NVLink cable cartridges', [-15, 12, lastRow - 3.6], open({ kind: 'gpu', n: rackIn(6, 2) })),
        label('Hot air rises to the ceiling', [18, 44, POD_Z[2]]),
      ]
      break
    case 'cooling':
      inside()
      plan.shot = {
        ...around([CDU_X + 6, 17, -40], [1, 1, 1]),
        from: [CORRIDOR_X - 2.5, EYES + 1, 126],
        yaw: 0.6,
        pitch: 0,
        lens: 0.95,
      }
      plan.labels = [
        label('Coolant unit 3 of pod 3', [CDU_X + 4.7, 14, cduZ(9)], open({ kind: 'cdu', n: 9 })),
        label('Coolant unit 1 of pod 3', [CDU_X + 4.7, 14, cduZ(7)], open({ kind: 'cdu', n: 7 })),
        label('Water from the chillers, 37 °C', [MAINS.x, MAINS.supplyY, 84]),
        label('Water to the chillers, 47 °C', [MAINS.x, MAINS.backY, 70]),
      ]
      break
  }
}

/** The camera goes to one machine and the rest fades back. */
function addMachine(plan: HallPlan, machine: Machine) {
  plan.lit = new Set([keyOf(machine)])
  plan.dimRest = 0.85
  const name = (text: string, at: Vec3) => plan.labels.push(label(text, at))
  switch (machine.kind) {
    case 'fan': {
      const { x, z } = fanPlace(machine.n)
      const side = x < 0 ? 1 : -1
      plan.hidden.delete('ceiling')
      plan.shot = { ...around([x, 17, z], [1, 1, 1]), from: [x + side * 32, 17, z + 9], yaw: side, pitch: 0, lens: 1.15 }
      plan.lit.add('gallery')
      name('15 fans', [x + side, 24, z + 8])
      name('28 °C air into the hall', [x + side, 7, z - 6])
      break
    }
    case 'cdu': {
      const z = cduZ(machine.n)
      plan.shot = { ...around([CDU_X, 19, z], [9, 19, 9]), yaw: 1.05, pitch: 0.3 }
      plan.lit.add(`headers ${podOfCdu(machine.n)}`).add('mains')
      name('To and from the racks', [CDU_X - 2, 30, z + 2.6])
      name('To and from the chillers', [CDU_X + 2, 29, z + 2.6])
      name('Pumps, heat exchanger and controls', [CDU_X + 4.7, 9, z])
      break
    }
    default: {
      const place = placeOf(machine.kind, machine.n)
      const { x, z, row, turned } = place
      const side = turned ? -1 : 1
      plan.shot = {
        ...around([x, 17, z], [5, 17, 7]),
        yaw: (turned ? Math.PI : 0) + 0.5,
        pitch: 0.12,
      }
      plan.hidden.add('glass')
      plan.lit.add(`busways ${row}`).add(`tray ${row}`).add(`pipes ${podOf(row)}`)
      if (machine.kind === 'empty') name('Space for one more rack', [x, 12, z + side * 5])
      else name('Power from the busways', [x + side * 1.4, 30, z - side * 2])
      if (machine.kind !== 'empty') name('Fibers to the tray', [x + side * 2.8, 27, z + side * 4.6])
      if (machine.kind === 'gpu') name('Coolant hoses behind the rack', [x - side * 2.1, 25, z - side * 5])
    }
  }
}
