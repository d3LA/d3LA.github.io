// What each fault reaches when two racks share one NVLink domain. The rules come from the fault
// chapter of NVIDIA's partition guide, and the leak responses from Meta's slides.
import { lostIf, type FaultTarget, type Finding, type Findings, type Health } from '../faults'
import { capital, gpuIndex, nameOf, numberIn, rackAndNumber, trayOf } from '../layout'
import { CATALINA } from './layout'

const nameTray = (n: number) => nameOf(CATALINA, 'compute', n)
const rackOf = (gpu: number) => (gpu < 36 ? 1 : 2)
const other = (rack: number) => 3 - rack

/** One rack is lost. The other one works, but the partition across both racks is broken. */
const oneRackLost =
  (rack: number) =>
  (gpu: number): Health =>
    rackOf(gpu) === rack ? 'lost' : 'slower'

const CAN_SPLIT =
  'A partition that stays inside one rack doesn’t need the other one. After a failure, the healthy rack can go on with a 36 GPU partition of its own.'

/** The switch tray and cage that a wrongly plugged cable ends in. */
export function wrongEnd({ switchTray, cage }: FaultTarget, mistake: 'tray' | 'half') {
  const { rack, number } = rackAndNumber(CATALINA, 'switch', switchTray)
  const wrong = mistake === 'tray' ? (number % 9) + 1 : number
  return {
    switchTray: numberIn(CATALINA, 'switch', other(rack), wrong),
    cage: mistake === 'half' ? ((cage + 8) % 18) + 1 : cage,
  }
}

function trunk({ switchTray, cage }: FaultTarget): Pick<Finding, 'evidence' | 'sources' | 'note'> & {
  cable: string
} {
  return {
    cable: `cage ${cage} of switch tray ${rackAndNumber(CATALINA, 'switch', switchTray).number}`,
    evidence: 'documented',
    sources: ['partitionGuide', 'semiAnalysis'],
    note: 'A partition with all 72 GPUs uses all 648 links between the racks at full speed, so by this count it has no spare. A smaller partition can have some.',
  }
}

export const CATALINA_FINDINGS: Findings = {
  trunk: (target, { hasSpare, resiliency }) => {
    const { cable, ...known } = trunk(target)
    const silicon: Finding['rows'][number] = ['Silicon', 'All 72 GPUs still have power and memory.', 'inferred']
    const link: Finding['rows'][number] = [
      'NVLink',
      `The cable in ${cable} carried 4 of the 648 links between the racks, or 0.6%.`,
      'calculated',
    ]
    const job: Finding['rows'][number] = ['Job', 'Work that crosses the racks is interrupted.', 'documented']
    if (hasSpare) {
      return {
        ...known,
        health: () => 'working',
        headline: '0 of 72 GPUs are lost',
        summary: 'A spare link takes over, and the partition keeps its full speed.',
        rows: [
          silicon,
          ['Tray', 'No change.', 'inferred'],
          link,
          ['Racks', 'The partition stays healthy.', 'documented'],
          job,
          ['Tokens', 'Output pauses until the job picks up again.', 'inferred'],
        ],
      }
    }
    if (resiliency === 'adaptive') {
      return {
        ...known,
        health: () => 'slower',
        headline: '72 of 72 GPUs run with less bandwidth',
        summary: 'Adaptive mode keeps every GPU and accepts a slower path between the racks.',
        rows: [
          silicon,
          ['Tray', 'Every GPU is marked DEGRADED_BANDWIDTH.', 'documented'],
          link,
          ['Racks', 'The partition is marked DEGRADED_BANDWIDTH.', 'documented'],
          job,
          [
            'Tokens',
            'Slower work between the racks can slow the answer. NVIDIA gives no number.',
            'inferred',
          ],
        ],
        note: 'This is the default mode in NVIDIA’s guide. After the repair, an administrator can reroute the partition to bring back full speed.',
      }
    }
    if (resiliency === 'full') {
      const example = gpuIndex(CATALINA, 19, 0)
      return {
        ...known,
        health: lostIf((gpu) => gpu === example),
        headline: 'At least 1 of 72 GPUs is taken out',
        summary: 'Full bandwidth mode gives up GPUs so the rest keep their full speed.',
        rows: [
          [
            'Silicon',
            'The GPU that is taken out is healthy. The model shows one as an example.',
            'inferred',
          ],
          ['Tray', 'The GPU is marked NVLink disabled.', 'documented'],
          link,
          [
            'Racks',
            'The partition is degraded. More lost links mean more GPUs taken out.',
            'documented',
          ],
          job,
          ['Tokens', 'Output stops until the job starts again on the GPUs that are left.', 'inferred'],
        ],
        note: 'NVIDIA’s software takes the GPUs from the rack with fewer GPUs in the partition, so it loses as few as possible.',
      }
    }
    return {
      ...known,
      health: () => 'lost',
      headline: '72 of 72 GPUs lose the partition',
      summary: 'This mode stops the partition and waits for a person to act.',
      rows: [
        silicon,
        ['Tray', 'Every GPU is told that the fabric is unhealthy.', 'documented'],
        link,
        ['Racks', 'The partition is marked unhealthy. Traffic between racks will likely fail.', 'documented'],
        job,
        ['Tokens', 'Output stops until someone repairs the cable and reroutes the partition.', 'inferred'],
      ],
    }
  },

  miswire: (target, { mistake }) => {
    const wrong = wrongEnd(target, mistake)
    const from = rackAndNumber(CATALINA, 'switch', target.switchTray)
    const to = rackAndNumber(CATALINA, 'switch', wrong.switchTray)
    const rule =
      mistake === 'tray'
        ? 'A cable must join the same switch tray in both racks.'
        : 'Cages 1 to 9 only go to 1 to 9, and 10 to 18 only go to 10 to 18.'
    return {
      health: () => 'lost',
      headline: '72 of 72 GPUs sit in an unhealthy partition',
      summary: `One cable is in the wrong place. ${rule}`,
      evidence: 'documented',
      sources: ['partitionGuide'],
      rows: [
        ['Silicon', 'Nothing is broken. Every chip still has power.', 'inferred'],
        [
          'Cable',
          `Switch tray ${from.number}, cage ${target.cage} in rack ${from.rack} goes to switch tray ${to.number}, cage ${wrong.cage} in rack ${to.rack}.`,
          'calculated',
        ],
        [
          'NVLink',
          'The controller reports CONFIG_ERROR_MISWIRED_TRUNK_PORTS and stops accepting partition changes.',
          'documented',
        ],
        ['Racks', 'Every partition is marked UNHEALTHY, in both racks.', 'documented'],
        [
          'Job',
          'New partitions are refused. NVIDIA doesn’t say if traffic that is already running stops.',
          'inferred',
        ],
        ['Tokens', 'No new job can count on NVLink until the cable is moved.', 'inferred'],
      ],
      note: 'After the fix, partitions inside one rack should turn healthy by themselves. A partition across both racks may need a manual reroute.',
    }
  },

  switch: ({ switchTray }) => {
    const { rack, number } = rackAndNumber(CATALINA, 'switch', switchTray)
    return {
      health: oneRackLost(rack),
      amber: 'Affected',
      headline: '36 of 72 GPUs lose NVLink',
      summary: `A switch tray serves the 36 GPUs in its own rack. The 36 in rack ${other(rack)} are affected because the partition uses its cables too.`,
      evidence: 'documented',
      sources: ['partitionGuide'],
      rows: [
        ['Silicon', 'All 72 GPUs still have power and memory.', 'inferred'],
        ['Tray', `Each GPU in rack ${rack} can still work alone.`, 'inferred'],
        ['NVLink', `Every GPU in rack ${rack} loses its link to switch tray ${number}.`, 'documented'],
        [
          'Racks',
          `Rack ${other(rack)} keeps its nine switch trays, but the shared partition is affected.`,
          'documented',
        ],
        ['Job', 'The running job hits errors.', 'documented'],
        ['Tokens', 'Output stops until the job starts again on healthy GPUs.', 'inferred'],
      ],
      note: `${CAN_SPLIT} The 2.0 software that runs on eight switch trays is released for the one-rack NVL72, so this page doesn’t apply it here.`,
    }
  },

  link: ({ tray, gpu }) => ({
    health: lostIf((index) => index === gpuIndex(CATALINA, tray, gpu)),
    headline: '1 of 72 GPUs loses NVLink',
    summary: 'A bad link between a GPU and a switch chip takes away all 18 links of that GPU.',
    evidence: 'documented',
    sources: ['partitionGuide'],
    rows: [
      ['Silicon', 'The GPU still has power. Its dies and memory are untouched.', 'inferred'],
      ['Tray', `The other GPU in ${nameTray(tray)} keeps NVLink.`, 'documented'],
      ['NVLink', 'The GPU leaves the fabric and is marked NO_NVLINK.', 'documented'],
      ['Racks', 'The other 71 GPUs can still be used together.', 'documented'],
      ['Job', 'The running job hits errors.', 'documented'],
      ['Tokens', 'Output stops until the job starts again on healthy GPUs.', 'inferred'],
    ],
    note: 'Compare this with a cable between the racks. That link belongs to no single GPU, so a spare can take over.',
  }),

  gpu: ({ tray, gpu }) => ({
    health: lostIf((index) => index === gpuIndex(CATALINA, tray, gpu)),
    headline: '1 of 72 GPUs is lost',
    summary: 'The job on it fails, and the other 71 can be used again.',
    evidence: 'documented',
    sources: ['partitionGuide'],
    rows: [
      ['Silicon', 'This GPU and its 186 GB of memory are out.', 'inferred'],
      ['Tray', `The other GPU in ${nameTray(tray)} keeps working.`, 'documented'],
      ['NVLink', 'The controller marks the GPU NO_NVLINK.', 'documented'],
      ['Racks', 'The other 71 GPUs can still be used together.', 'documented'],
      ['Job', 'The running job fails.', 'documented'],
      ['Tokens', 'Output stops until the job starts again without this GPU.', 'inferred'],
    ],
  }),

  tray: ({ tray }) => ({
    health: lostIf((index) => trayOf(CATALINA, index) === tray),
    headline: '2 of 72 GPUs are lost',
    summary: 'A compute tray holds two GPUs here, half of an NVL72 tray. So a dead tray costs half as many.',
    evidence: 'documented',
    sources: ['partitionGuide', 'catalinaSlides'],
    rows: [
      ['Silicon', 'Two GPUs and two Grace CPUs are out.', 'inferred'],
      ['Tray', `${capital(nameTray(tray))} is marked UNHEALTHY.`, 'documented'],
      ['NVLink', 'Both GPUs are marked NO_NVLINK.', 'documented'],
      [
        'Racks',
        'The partition’s health stays the same. The other 70 GPUs can still be used.',
        'documented',
      ],
      ['Job', 'The running job hits errors.', 'documented'],
      ['Tokens', 'Output stops until the job starts again on the other trays.', 'inferred'],
    ],
  }),

  shelf: ({ shelf }) => {
    const { rack, number } = rackAndNumber(CATALINA, 'shelf', shelf)
    return {
      health: (gpu) => (rackOf(gpu) === rack ? 'slower' : 'working'),
      amber: 'At risk',
      headline: '36 of 72 GPUs are at risk',
      summary: 'The other two shelves can’t carry this rack at full power.',
      evidence: 'calculated',
      sources: ['catalinaSlides'],
      rows: [
        ['Silicon', 'The chips are untouched.', 'inferred'],
        ['Tray', `Trays in rack ${rack} share the power that is left.`, 'inferred'],
        ['NVLink', 'No change while the rack stays on.', 'inferred'],
        [
          'Racks',
          `Without power shelf ${number}, 2 × 33 kW = 66 kW for a rack built for 93.5 kW.`,
          'calculated',
        ],
        ['Job', 'Meta doesn’t say if the rack slows down, uses its batteries or shuts off.', 'inferred'],
        ['Tokens', 'Output depends on that answer.', 'inferred'],
      ],
      note: 'One failed module is different. 3 shelves × 6 modules × 5.5 kW = 99 kW, and 93.5 kW is exactly 17 of the 18 modules. An NVL72 rack has eight shelves and can lose a whole one.',
    }
  },

  leak: ({ tray }, { leak }) => {
    const { rack } = rackAndNumber(CATALINA, 'compute', tray)
    const name = nameTray(tray)
    if (leak === 'plate') {
      return {
        health: () => 'working',
        headline: '0 of 72 GPUs are affected at first',
        summary: 'A sensor at a cold plate or a quick connect sees a small leak. The rack only reports it.',
        evidence: 'documented',
        sources: ['catalinaSlides', 'catalinaTray'],
        rows: [
          ['Silicon', 'The chips keep running.', 'inferred'],
          ['Tray', `${capital(name)} reports the leak.`, 'documented'],
          ['NVLink', 'No change.', 'inferred'],
          ['Racks', 'Power and coolant stay on.', 'inferred'],
          ['Job', 'Meta’s plan is to swap the tray without an interruption.', 'documented'],
          ['Tokens', 'Output goes on until the tray is taken out.', 'inferred'],
        ],
        note: 'The swap itself still takes the tray’s two GPUs away. Meta’s slide marks these responses as configurable.',
      }
    }
    if (leak === 'tray') {
      return {
        health: lostIf((index) => trayOf(CATALINA, index) === tray),
        headline: '2 of 72 GPUs are lost',
        summary: 'A sensor at the bottom of the tray sees water. The response is standby power with the coolant off.',
        evidence: 'documented',
        sources: ['catalinaSlides', 'catalinaTray'],
        rows: [
          ['Silicon', 'The tray’s chips lose main power.', 'inferred'],
          ['Tray', `${capital(name)} goes to standby and its coolant goes off.`, 'documented'],
          ['NVLink', 'The tray’s two GPUs leave the fabric.', 'inferred'],
          [
            'Racks',
            'The slide doesn’t say if the coolant stops for the tray or for the whole rack. This view shows the tray.',
            'inferred',
          ],
          ['Job', 'The tray is swapped with an interruption.', 'documented'],
          ['Tokens', 'Output stops until the job starts again on the other trays.', 'inferred'],
        ],
        note: 'In standby, the fans, the management controller and the front-end network card stay powered, so the tray can still report.',
      }
    }
    return {
      health: oneRackLost(rack),
      amber: 'Affected',
      headline: '36 of 72 GPUs are lost',
      summary: 'A sensor at the manifold or the drip pan sees a rack leak. The rack loses DC power and coolant.',
      evidence: 'documented',
      sources: ['catalinaSlides', 'partitionGuide'],
      rows: [
        ['Silicon', `Every chip in rack ${rack} goes dark.`, 'inferred'],
        ['Tray', `All 18 compute trays in rack ${rack} lose power.`, 'inferred'],
        ['NVLink', `Rack ${rack}’s nine switch trays go down with it.`, 'inferred'],
        ['Racks', `Rack ${rack} gets no DC power and no coolant until it is checked.`, 'documented'],
        ['Job', 'A job across both racks hits errors.', 'inferred'],
        ['Tokens', `Output stops until the job starts again in rack ${other(rack)}.`, 'inferred'],
      ],
      note: CAN_SPLIT,
    }
  },
}
