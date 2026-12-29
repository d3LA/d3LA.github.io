// What happens on the campus when something breaks. Only effects: no repair steps.
import type { Fact } from '../hall3d/utilities'
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { CAMPUS_GPUS, CAMPUS_RACKS, GPUS_PER_SITE, TURBINES } from './layout'
import {
  CAMPUS_MW,
  GAS_MW,
  HOURS_BETWEEN,
  NARROWER,
  SITE_MW,
  SITE_PBPS,
  WORKING_GPUS,
  gridAmps,
  megawatts,
  minutesBetween,
  tenth,
  whole,
} from './numbers'
import { SOURCES } from './sources'
import type { FaultKind } from './state'

export type Report = { headline: string; summary: string; evidence: Evidence; facts: Fact[]; note: string; noteEvidence?: Evidence; noteSource?: Source }
type Fault = {
  id: FaultKind
  name: string
  group: 'Computers' | 'Network' | 'Power'
  /** The places a visitor can pick, and what they are called together. */
  choice: { name: string; options: string[] } | null
  report: (target: number) => Report
}
const { meta, metaNetwork, nerc, tribune, turbine, dsx } = SOURCES
const FOUR = ['1', '2', '3', '4']
const minutes = (hours?: number) => Math.round(minutesBetween(WORKING_GPUS, hours))

export const FAULTS: Fault[] = [
  {
    id: 'gpu',
    name: 'One GPU',
    group: 'Computers',
    choice: null,
    report: () => ({
      headline: 'A spare in the same rack takes over',
      summary: `One GPU in data center 4 fails. All ${whole(WORKING_GPUS)} GPUs of the job wait until a spare has its place. Then the job goes on from its last checkpoint.`,
      evidence: 'inferred',
      facts: [
        ['Ready in each rack', '8 of 72 GPUs, as Meta does it', 'documented', meta],
        ['Meta’s rate', `More than ${whole(HOURS_BETWEEN)} GPU hours between two interruptions`, 'documented', meta],
        ['On this campus', `At that rate, one about every ${minutes()} minutes`, 'calculated', meta],
        ['Meta’s goal', `About 100,000 GPU hours. Here that would be every ${minutes(100_000)} minutes.`, 'calculated', meta],
      ],
      note: `At this rate a single GPU would meet an interruption about every ${Math.round(HOURS_BETWEEN / 8766)} years. A job on hundreds of thousands of them meets one all the time, so spares and checkpoints decide how much work gets done.`,
      noteEvidence: 'calculated',
      noteSource: meta,
    }),
  },
  {
    id: 'rack',
    name: 'One rack',
    group: 'Computers',
    choice: null,
    report: () => ({
      headline: 'A spare rack joins the job',
      summary: 'The spares inside a rack cannot help when the whole rack is gone. The job continues from its last checkpoint with another rack.',
      evidence: 'inferred',
      facts: [
        ['Spare racks', 'Meta holds about 2 percent more racks ready', 'documented', meta],
        ['On this campus', `2 percent of ${whole(CAMPUS_RACKS)} racks are ${Math.round(CAMPUS_RACKS * 0.02)}`, 'calculated', meta],
        ['Meta’s example', '32,768 GPUs at work need 523 racks with 37,656 GPUs', 'documented', meta],
      ],
      note: 'Most of the extra GPUs come from using 64 of the 72 in each rack. Training splits best into groups of 2, 4, 8 and so on, and 64 is the largest one that fits.',
      noteEvidence: 'documented',
      noteSource: meta,
    }),
  },
  {
    id: 'site',
    name: 'A data center',
    group: 'Computers',
    choice: { name: 'Data center', options: FOUR },
    report: (target) => ({
      headline: 'Three data centers can go on',
      summary: `Data center ${target + 1} goes dark. A job on the whole campus stops. It can start again on the other three from its last checkpoint, with a quarter fewer GPUs.`,
      evidence: 'inferred',
      facts: [
        ['Lost', `${whole(GPUS_PER_SITE)} GPUs`, 'calculated', dsx],
        ['Left', `${whole(CAMPUS_GPUS - GPUS_PER_SITE)} GPUs`, 'calculated', dsx],
        ['For the grid', `${megawatts(SITE_MW)} are gone in a moment`, 'calculated', dsx],
        ['Without a full stop', 'Meta can take one copy of the model out of a job while the rest repeats the step', 'documented', meta],
      ],
      note: 'The grid has to cope when so much load leaves. In July 2024 a fault on one power line made about 1,500 MW of data centers leave the grid within 82 seconds.',
      noteEvidence: 'documented',
      noteSource: nerc,
    }),
  },
  {
    id: 'fiber',
    name: 'Fiber route',
    group: 'Network',
    choice: { name: 'Data center', options: FOUR },
    report: (target) => ({
      headline: 'The other route carries everything',
      summary: `A digger cuts one of the two routes of data center ${target + 1}. The other one leaves the building on another side and still reaches the second hub.`,
      evidence: 'inferred',
      facts: [
        ['What is left', `Half: ${tenth(SITE_PBPS / 2)} of ${tenth(SITE_PBPS)} petabits per second`, 'calculated', metaNetwork],
        ['Inside against outside', `${tenth(NARROWER * 2)} to 1 instead of ${tenth(NARROWER)} to 1`, 'calculated', metaNetwork],
        ['Training', 'Every step waits longer for this data center, so the whole job slows down', 'inferred'],
      ],
      note: 'Meta’s network moves traffic to other fibers by itself when a fiber or a port fails. The job does not stop for that.',
      noteEvidence: 'documented',
      noteSource: meta,
    }),
  },
  {
    id: 'hub',
    name: 'Network hub',
    group: 'Network',
    choice: { name: 'Hub', options: ['North', 'South'] },
    report: (target) => ({
      headline: 'One hub keeps the campus together',
      summary: `The hub in the ${target ? 'south' : 'north'} loses its power. Every data center still has its fibers to the other one, so all four stay connected at half the speed.`,
      evidence: 'inferred',
      facts: [
        ['Between data centers', 'Half of the usual capacity', 'inferred'],
        ['Inside each data center', 'No change', 'inferred'],
        ['Users', target ? 'Carrier fiber from the west still reaches the hub in the north' : 'Carrier fiber at the main gate still reaches the hub in the south', 'inferred', dsx],
      ],
      note: 'Meta plans for faults of a hub, of a data hall and of the power distribution. It can move traffic away from the part of the hub network that has a problem.',
      noteEvidence: 'documented',
      noteSource: metaNetwork,
    }),
  },
  {
    id: 'line',
    name: 'One grid line',
    group: 'Power',
    choice: { name: 'Line', options: ['West', 'East'] },
    report: (target) => ({
      headline: 'The other line carries the campus',
      summary: `The line in the ${target ? 'east' : 'west'} trips in a storm. The other one takes over the whole load, if it was built for that.`,
      evidence: 'inferred',
      facts: [
        ['Before', `${gridAmps(CAMPUS_MW / 2)} A on each line`, 'calculated'],
        ['Now', `${gridAmps(CAMPUS_MW)} A on one line`, 'calculated'],
        ['Turbines', `With ${megawatts(GAS_MW)} from gas the line carries ${gridAmps(CAMPUS_MW - GAS_MW)} A`, 'calculated', tribune],
      ],
      note: 'The number of lines is our choice. Planners usually ask that the loss of any one line leaves the load running.',
      noteEvidence: 'inferred',
    }),
  },
  {
    id: 'grid',
    name: 'The whole grid',
    group: 'Power',
    choice: null,
    report: () => ({
      headline: 'Gas can carry one data center',
      summary: `Both lines are dead. The GPUs stop. The turbines can make ${megawatts(GAS_MW)}, enough for one of the four data centers.`,
      evidence: 'calculated',
      facts: [
        ['One data center', megawatts(SITE_MW), 'calculated', dsx],
        ['The campus', megawatts(CAMPUS_MW), 'calculated', dsx],
        ['Start', 'Five minutes, and these turbines can do it without the grid', 'documented', turbine],
        ['Network cores', 'Batteries and generators in each data center keep them alive', 'documented', dsx],
      ],
      note: 'The jobs stop either way, because five minutes are far too long for a running GPU. They start again from their checkpoints.',
      noteEvidence: 'inferred',
    }),
  },
  {
    id: 'turbine',
    name: 'A gas turbine',
    group: 'Power',
    choice: { name: 'Turbine', options: Array.from({ length: TURBINES }, (_, i) => String(i + 1)) },
    report: (target) => ({
      headline: 'The grid fills the gap',
      summary: `Turbine ${target + 1} stops. The grid gives a little more and no computer notices.`,
      evidence: 'inferred',
      facts: [
        ['Lost', `${megawatts(GAS_MW / TURBINES)}, or ${tenth((GAS_MW / TURBINES / CAMPUS_MW) * 100)} percent of the campus`, 'calculated', tribune],
        ['Still running', `9 turbines with ${megawatts((GAS_MW / TURBINES) * 9)}`, 'calculated', tribune],
      ],
      note: `A plant of ten small machines loses a tenth when one fails. One large machine would take all ${megawatts(GAS_MW)} with it.`,
      noteEvidence: 'calculated',
    }),
  },
]
export const faultOf = (id: FaultKind) => FAULTS.find((fault) => fault.id === id) ?? FAULTS[0]
