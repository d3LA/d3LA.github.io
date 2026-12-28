import type { ComponentType } from 'react'
import {
  FULL_CLOCK,
  HEALTHY,
  NODE_READINGS,
  RAIL,
  RAIL_LINK,
  SITE_VALUES,
  type EvidenceLabel,
} from '../../../data/faults'
import { BurnInRange, NvlinkPaths } from './NvlinkFigures'

export type Choice = { text: string; reply: string }

export type Proof = { label: EvidenceLabel; text: string; url?: string; source?: string }

/** Named after what the tech sees first, so a name never gives away an answer. */
const GROUPS = [
  { id: 'slow-gpus', title: 'Slow GPUs' },
  { id: 'pcie-links', title: 'PCIe links' },
  { id: 'device-detection', title: 'Device detection and mismatch' },
  { id: 'nvlink-and-network', title: 'NVLink and network links' },
  { id: 'server-maintenance', title: 'Server maintenance' },
] as const

export type FieldScenario = {
  id: string
  group: (typeof GROUPS)[number]['id']
  title: string
  setup: string
  /** Commands with their output, in the format each tool prints. */
  shown?: string
  question: string
  choices: Choice[]
  /** Index of the right choice. */
  right: number
  call: string
  /** A table or drawing shown under the right call. */
  figure?: ComponentType
  /** What the tech does on the floor, least disruptive first. */
  steps?: string[]
  /** Heading for the steps. The default is "After the drain". */
  stepsTitle?: string
  after?: string
  proof: Proof[]
}

const MANUAL =
  'https://dl.dell.com/content/manual32710519-dell-poweredge-xe9680-installation-and-service-manual.pdf?language=en-us'
const DELL_ADDRESSES =
  'https://www.dell.com/support/kbdoc/en-us/000377022/poweredge-xe-16g-servers'
const NVML_REASONS =
  'https://docs.nvidia.com/deploy/nvml-api/620/api/group__nvmlClocksEventReasons.html'
const NVML_H = 'https://github.com/NVIDIA/go-nvml/blob/main/gen/nvml/nvml.h'
const SMI = 'https://docs.nvidia.com/deploy/nvidia-smi/index.html'
const NIC_MONITOR =
  'https://docs.nvidia.com/nvsentinel/v1.36.0/components/nic-health-monitor.md'
const FM_GUIDE =
  'https://docs.nvidia.com/datacenter/tesla/fabric-manager-user-guide/index.html'
const DCGM_ERRORS = 'https://github.com/NVIDIA/DCGM/blob/master/dcgmlib/src/dcgm_errors.c'
const NVLINK_CHECK = 'https://docs.nvidia.com/health-validation/reference/checks/nvlink'
const DELL_GUIDES =
  'https://www.dell.com/support/product-details/en-us/product/poweredge-xe9680/resources/3dguides'
const XID_CATALOG = 'https://docs.nvidia.com/deploy/xid-errors/analyzing-xid-catalog.html'
const DCGM_LIMITS =
  'https://github.com/NVIDIA/DCGM/blob/master/common/ErrorThresholds/error_thresholds.yaml.in'
const DCGM_DIAG =
  'https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/dcgm-diagnostics.html'
const TEST_ESCAPES =
  'https://semiengineering.com/understanding-test-quality-in-semiconductor-devices-an-overview'
const LENOVO_REMOVE = 'https://pubs.lenovo.com/gb300-nvl72/remove_cable_cartridge'
const LENOVO_INSTALL = 'https://pubs.lenovo.com/gb300-nvl72/install_cable_cartridge'
const PARTITION_GUIDE =
  'https://docs.nvidia.com/multi-node-nvlink-systems/partition-guide-v1-2.pdf'
const FLAPPING_LINK = 'https://github.com/marin-community/marin/issues/8934'
const KIT_FIX = 'https://github.com/d3LA/gpu-node-triage-kit/pull/10'
const SLOW_SPARK =
  'https://forums.developer.nvidia.com/t/investigating-513mhz-cap-for-gpu/361296'
const SCONTROL = 'https://slurm.schedmd.com/scontrol.html'
const SINFO = 'https://slurm.schedmd.com/sinfo.html'
const LSPCI_SOURCE = 'https://github.com/pciutils/pciutils/blob/master/ls-caps.c'
const X8_SLOT = 'https://www.supermicro.com/en/support/faqs/faq.php?faq=20486'
const CX7_ISSUES = 'https://networking-docs.nvidia.com/connectx7fwrn/28381900/known-issues'
const LINUX_AER = 'https://docs.kernel.org/PCI/pcieaer-howto.html'
const NCCL_ENV = 'https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/env.html'
const NCCL_FAILOVER = 'https://github.com/NVIDIA/nccl/releases/tag/v2.29.7-1'
const NCCL_PORTS = 'https://github.com/NVIDIA/nccl/blob/master/src/transport/net_ib/init.cc'

const CX7 = 'Ethernet controller: Mellanox Technologies MT2910 Family [ConnectX-7]'
const cards = (addresses: string[]) => addresses.map((address) => `${address} ${CX7}`).join('\n')

const brakeOutput = NODE_READINGS.brake
  .map((reading, index) => `${index}, ${reading.clocks_sm_mhz} MHz, Active`)
  .join('\n')

const slowPercent = Math.round((SITE_VALUES.slowClockMhz / FULL_CLOCK) * 100)

/** What `awk '/^GPU3/ {print $1, $13}'` prints: GPU 3 and its label for NIC 3. */
function gpu3ToNic3(topology: string): string {
  const row = topology.split('\n').find((line) => line.startsWith('GPU3')) ?? ''
  const cells = row.trim().split(/\s+/)
  return `${cells[0]} ${cells[12]}`
}

const NICS_LISTED = `$ nvidia-smi topo -m | grep -cE '^NIC[0-9]'
7`

const SCENARIOS: FieldScenario[] = [
  {
    id: 'clock-cut',
    group: 'slow-gpus',
    title: 'A clock cut with no named cause',
    setup:
      'One GPU slows down during a training run. You take one reading. The value means HW Slowdown and no other flag names a cause.',
    shown: `$ nvidia-smi -i 3 --query-gpu=index,clocks_throttle_reasons.active --format=csv,noheader
3, 0x0000000000000008`,
    question: 'What is your call?',
    choices: [
      {
        text: 'Drain it now',
        reply: 'One reading can be a short power spike. You could pull a good server out of the pool.',
      },
      {
        text: 'Watch and take another reading',
        reply: 'One reading shows that it happened. The next ones show if it stays.',
      },
      {
        text: 'Ignore it',
        reply: 'The hardware cut the clock for a reason. Without another reading you cannot tell if it cleared.',
      },
    ],
    right: 1,
    call: 'Watch. Drain when 3 readings in a row show the same cut. The tech then checks the system event log, reseats the GPU, cold boots and swaps in a known good GPU to compare.',
    proof: [
      { label: 'documented', text: 'What the flag means.', url: NVML_REASONS, source: 'NVML reference' },
      { label: 'inferred', text: 'The limit of 3 readings is a rule from the triage kit.' },
    ],
  },
  {
    id: 'slow-no-flag',
    group: 'slow-gpus',
    title: 'A slow GPU with no flag',
    setup: `GPU 3 holds back a training run. A healthy GPU in this server runs at ${FULL_CLOCK} MHz. You read the clock, the load and the slowdown flags.`,
    shown: `$ nvidia-smi -i 3 --query-gpu=index,clocks.sm,utilization.gpu,clocks_throttle_reasons.active --format=csv,noheader
3, ${SITE_VALUES.slowClockMhz} MHz, ${SITE_VALUES.slowClockLoadPct} %, 0x0000000000000000`,
    question: 'What is your call?',
    choices: [
      {
        text: 'Leave it. No flag is set',
        reply: `An empty flag only means that no cause was reported. The clock is at ${slowPercent}% of full speed under load.`,
      },
      {
        text: 'Drain it now and swap the GPU',
        reply: 'Someone may have locked the clock on purpose. One reading also cannot show if it stays slow.',
      },
      {
        text: 'Watch and check for a locked clock',
        reply: 'A locked clock is quick to rule out and the server stays in the pool while you look.',
      },
    ],
    right: 2,
    call: 'Watch. Check if someone locked the clock with nvidia-smi -lgc. If nobody did, drain when 3 busy readings in a row stay below half speed.',
    stepsTitle: 'Find the cause',
    steps: [
      'Ask who locked the clock before you clear a lock. nvidia-smi -rgc resets the clock to its default.',
      'Compare the other GPUs. One slow GPU points to that GPU or its slot. All of them slow points to power or settings.',
      'Look for a power event in the system event log.',
      'After the drain, cold boot the server and read the clock again under load.',
      'Reseat the GPU, then swap in a known good one. Change one thing at a time.',
    ],
    proof: [
      {
        label: 'documented',
        text: `Owners of the DGX Spark, a small desktop system, report ${SITE_VALUES.slowClockMhz} MHz at ${SITE_VALUES.slowClockLoadPct}% load with no flag.`,
        url: SLOW_SPARK,
        source: 'NVIDIA forum thread',
      },
      { label: 'synthetic', text: 'The same reading on this 8-GPU server is our example.' },
      {
        label: 'documented',
        text: 'What -lgc and -rgc do.',
        url: SMI,
        source: 'nvidia-smi manual',
      },
      {
        label: 'inferred',
        text: 'A locked clock may show no flag. NVIDIA marks the old flag for clock settings as no longer used.',
        url: NVML_H,
        source: 'nvml.h',
      },
      { label: 'inferred', text: 'Half speed and 3 busy readings are rules from the triage kit.' },
    ],
  },
  {
    id: 'one-failed-psu',
    group: 'slow-gpus',
    title: 'Power brake and one failed PSU',
    setup:
      'All 8 GPUs in a Dell XE9680 slow down at the same moment. The server keeps one power supply (PSU) as a spare. You find one failed PSU.',
    shown: `$ nvidia-smi --query-gpu=index,clocks.sm,clocks_throttle_reasons.hw_power_brake_slowdown --format=csv,noheader
${brakeOutput}`,
    question: 'Does the failed PSU explain the slow GPUs?',
    choices: [
      {
        text: 'Yes. Swap it and close the ticket',
        reply: 'One failure only uses up the spare. Something else set off the brake and it is still there.',
      },
      {
        text: 'No. The GPUs are bad',
        reply: 'All 8 slowed to the same clock together. Look for something they share.',
      },
      {
        text: 'No. Keep looking',
        reply: 'On this server the brake needs two or more failed PSUs.',
      },
    ],
    right: 2,
    call: 'Look for a second PSU that lost input power, a feed that two PSUs share or an event in the log just before the clocks dropped. Replace the failed PSU as well.',
    proof: [
      {
        label: 'documented',
        text: 'Two or more failed PSUs trigger the GPU power brake.',
        url: MANUAL,
        source: 'Dell XE9680 manual, page 30',
      },
    ],
  },
  {
    id: 'plan-says-drain',
    group: 'server-maintenance',
    title: 'The plan says drain',
    setup: 'The plan for node07 has two lines: drain it, then reseat GPU 3. A training job is still running on it.',
    shown: `$ squeue -h -w node07 -o '%i %T'
48213 RUNNING`,
    question: 'What do you do first?',
    choices: [
      {
        text: 'Set the node to DRAIN in Slurm',
        reply: 'No new job starts on it and the running job gets to finish.',
      },
      {
        text: 'Shut it down and unplug it to drain the power',
        reply: 'That is a power drain. It comes later. Doing it now kills the job.',
      },
      {
        text: 'Cancel the job, then start the work',
        reply: 'A drain lets the job finish. Cancelling it throws away the work since its last checkpoint.',
      },
    ],
    right: 0,
    after: `$ sudo scontrol update nodename=node07 state=drain reason="reseat GPU 3"
$ sinfo -h -n node07 -o '%n %T'
node07 draining`,
    call: 'The word has two meanings. In the job scheduler, a drain takes the server out of the pool while its jobs finish. On the floor, a power drain clears the charge left in a server after it is unplugged. The scheduler drain comes first.',
    stepsTitle: 'From drain to repair',
    steps: [
      'Wait until sinfo shows drained. The last job has finished by then.',
      'Shut the server down and unplug every power cord.',
      'Clear the leftover charge with the steps from the server vendor.',
      'Reseat the GPU, power on and test it under load.',
      'Return the server to the pool with state=resume.',
    ],
    proof: [
      {
        label: 'documented',
        text: 'DRAIN stops new jobs and lets the running ones finish.',
        url: SCONTROL,
        source: 'Slurm scontrol manual',
      },
      {
        label: 'documented',
        text: 'DRAINING changes to DRAINED when the last job completes.',
        url: SINFO,
        source: 'Slurm sinfo manual',
      },
      { label: 'inferred', text: 'What a power drain does and the order of the repair steps. They come from common practice and differ by server.' },
    ],
  },
  {
    id: 'pix-but-slow',
    group: 'pcie-links',
    title: 'PIX, but training is slow',
    setup:
      'Training across compute nodes is slow. GPU 3 and its NIC still read PIX in nvidia-smi topo -m, so you check the PCIe link of that NIC.',
    shown: `$ sudo lspci -s 5e:00.0 -vv | grep -E 'LnkCap:|LnkSta:'
		LnkCap:	Port #0, Speed 32GT/s, Width x16, ASPM not supported
		LnkSta:	Speed 32GT/s, Width x8 (downgraded)`,
    question: 'Is the link healthy?',
    choices: [
      {
        text: 'No. It runs at half its width',
        reply: 'The card can use 16 lanes and the link came up with 8.',
      },
      {
        text: 'Yes. PIX means it is fine',
        reply: 'PIX tells you how the GPU and NIC are wired. It does not measure the link.',
      },
      {
        text: 'No. The card is in the wrong slot',
        reply: 'A card moved away from that PCIe switch would change the label. This pair still reads PIX.',
      },
    ],
    right: 0,
    call: 'Watch first. Eight lanes carry about 252 Gb/s, too little for a 400 Gb/s NIC, but the slot itself may only have 8. Check the slot, read the link again during a job and look for PCIe errors in the log. Drain once the data points to physical work.',
    steps: [
      'Reseat the NIC and read the link width again.',
      'Inspect the slot, riser and cable, then reseat them.',
      'Swap in a known good NIC. If the link still comes up at x8, the fault is further along the path.',
      'Replace one part at a time and read the width after each one. The PCIe switch comes last.',
    ],
    proof: [
      { label: 'documented', text: 'What PIX means.', url: NVML_H, source: 'nvml.h' },
      { label: 'derived', text: '32 GT/s × 8 lanes × 128/130 = 252 Gb/s.' },
      {
        label: 'documented',
        text: 'NVIDIA DCGM files a narrow GPU link as a configuration check. Using that for a NIC is our reasoning.',
        url: DCGM_ERRORS,
        source: 'DCGM source code',
      },
      { label: 'inferred', text: 'The order of the floor steps is ours, from least to most disruptive.' },
    ],
  },
  {
    id: 'card-downgraded',
    group: 'pcie-links',
    title: 'The card says downgraded',
    setup:
      'A ConnectX-7 NIC at 9a:00.0 came up with half its lanes. You read the card first, then the port above it at 99:01.0.',
    shown: `$ sudo lspci -s 9a:00.0 -vv | grep -E 'LnkCap:|LnkSta:'
		LnkCap:	Port #0, Speed 32GT/s, Width x16, ASPM not supported
		LnkSta:	Speed 32GT/s, Width x8 (downgraded)
$ sudo lspci -s 99:01.0 -vv | grep -E 'LnkCap:|LnkSta:'
		LnkCap:	Port #1, Speed 32GT/s, Width x8, ASPM not supported
		LnkSta:	Speed 32GT/s, Width x8`,
    question: 'Do you replace the card?',
    choices: [
      {
        text: 'Yes. The link is downgraded',
        reply: 'lspci compares the link with what the card can do. A x16 card on a port with 8 lanes shows this mark even when nothing is broken.',
      },
      {
        text: 'No. The port above it only has 8 lanes',
        reply: 'The link already runs at the most this port can give. A new card would read the same.',
      },
      {
        text: 'No. The card is idle, so the link got narrower',
        reply: 'NVIDIA says an idle GPU can do that. For the ConnectX-7 it lists changing the width of a running link as not supported.',
      },
    ],
    right: 1,
    call: 'Keep the card and look up the slot in the server manual. If the slot should have 16 lanes, check the riser and the BIOS setting that splits it. If 8 is correct, plan to move a 400 Gb/s NIC to a slot with 16, because 8 lanes carry about 252 Gb/s.',
    stepsTitle: 'Before you blame a card',
    steps: [
      'Read LnkCap on the card. If it says x8, the card itself has 8 lanes.',
      'Find the port above it with lspci -t and read its LnkCap. If it says x8, look at the slot, the riser and the BIOS.',
      'If both say x16 and LnkSta says x8, the link came up narrow. Use the steps in "PIX, but training is slow".',
      'Read the BMC log as well. Linux handles PCIe errors only when the firmware gives it control, so a clean kernel log is not proof.',
    ],
    proof: [
      {
        label: 'documented',
        text: 'A slot can have the shape of x16 and the wiring of x8.',
        url: X8_SLOT,
        source: 'Supermicro FAQ',
      },
      {
        label: 'documented',
        text: 'How lspci decides to print "downgraded".',
        url: LSPCI_SOURCE,
        source: 'lspci source code',
      },
      {
        label: 'documented',
        text: 'The ConnectX-7 width limit, listed for firmware 28.38.1900.',
        url: CX7_ISSUES,
        source: 'NVIDIA known issues',
      },
      {
        label: 'documented',
        text: 'The link width of a GPU may be reduced when it is not in use.',
        url: SMI,
        source: 'nvidia-smi manual',
      },
      {
        label: 'documented',
        text: 'Linux needs control from the firmware to handle PCIe errors.',
        url: LINUX_AER,
        source: 'Linux kernel docs',
      },
      { label: 'derived', text: '32 GT/s × 8 lanes × 128/130 = 252 Gb/s.' },
      { label: 'inferred', text: 'A BIOS setting that splits the slot is a common cause to check. It was not tested on a real server.' },
    ],
  },
  {
    id: 'label-changed',
    group: 'pcie-links',
    title: 'The label changed',
    setup: `GPU 3 and NIC 3 read PIX last month. Now the same pair reads ${RAIL_LINK} and training is slower. Column 13 of that row is NIC 3.`,
    shown: `$ awk '/^GPU3/ {print $1, $13}' topo_last_month.txt
${gpu3ToNic3(HEALTHY.topology)}
$ nvidia-smi topo -m | awk '/^GPU3/ {print $1, $13}'
${gpu3ToNic3(RAIL.topology)}`,
    question: 'What happened?',
    choices: [
      {
        text: 'The PCIe link broke',
        reply: 'A slow link should still read PIX and a dead one should take the NIC off the list. This NIC is still there.',
      },
      {
        text: 'The traffic took another route',
        reply: 'The label shows how the two parts are wired. Traffic does not change it.',
      },
      {
        text: 'The NIC sits on another PCIe path',
        reply: 'The label shows how the two parts are wired, so look for a change in the wiring.',
      },
    ],
    right: 2,
    call: 'Look for a card that went into another slot during a repair. Compare the slot of NIC 3 with the slot map of the server. Drain the server before a tech moves the card back.',
    stepsTitle: 'Find the card',
    steps: [
      'Check that NIC 3 is still the same card. A card that was added or lost can change the numbers. The NIC legend under the matrix gives its device name.',
      'Get its PCIe address with readlink -f /sys/class/infiniband/mlx5_3/device and match it to a slot.',
      'Drain the server and move the card back to the slot on the map.',
      'Check that the pair reads PIX again, then test the link under load.',
    ],
    proof: [
      { label: 'documented', text: 'What each label means.', url: NVML_H, source: 'nvml.h' },
      {
        label: 'inferred',
        text: 'What a slow or a dead link would show. It follows from those definitions and was not tested on a real server.',
      },
      { label: 'synthetic', text: 'Both readings come from the triage kit.' },
    ],
  },
  {
    id: 'missing-nic',
    group: 'device-detection',
    title: 'Seven NICs for eight GPUs',
    setup: 'Every GPU looks healthy, but the server should have 8 NICs. The columns after the GPUs are NIC 0 to NIC 6.',
    shown: `${NICS_LISTED}
$ nvidia-smi topo -m | grep -E '^GPU[34]'
GPU3    NV18    NV18    NV18     X      NV18    NV18    NV18    NV18    NODE    NODE    NODE    SYS     SYS     SYS     SYS     0-55            0
GPU4    NV18    NV18    NV18    NV18     X      NV18    NV18    NV18    SYS     SYS     SYS     PIX     NODE    NODE    NODE    56-111          1`,
    question: 'Which GPU lost its NIC?',
    choices: [
      {
        text: 'GPU 7, because NIC 7 is gone',
        reply: 'The NICs are numbered again when one disappears, so the last number goes missing whichever card died.',
      },
      {
        text: 'GPU 4, because it pairs with NIC 3',
        reply: 'GPU 4 still has its own NIC. That NIC moved up one number.',
      },
      {
        text: 'GPU 3, because it has no PIX partner',
        reply: 'Every other GPU still has a NIC that reads PIX.',
      },
    ],
    right: 2,
    call: 'Find the card by its PCIe address. Compare lspci with a copy saved when the server was healthy. Watch while you check the logs and drain once they point to physical work.',
    proof: [
      { label: 'inferred', text: 'The new numbering. It was not tested on a real server.' },
      {
        label: 'documented',
        text: 'NVIDIA NVSentinel treats a NIC that is gone for 3 checks in a row as fatal.',
        url: NIC_MONITOR,
        source: 'NVSentinel docs',
      },
    ],
  },
  {
    id: 'topo-lspci',
    group: 'device-detection',
    title: 'Two tools disagree',
    setup: 'The same server should have 8 ConnectX-7 NICs. One tool counts 7 and the other counts 8.',
    shown: `${NICS_LISTED}
$ lspci | grep -c 'ConnectX-7'
8`,
    question: 'Do you send a tech to reseat a card?',
    choices: [
      {
        text: 'Yes. One NIC is missing',
        reply: 'PCIe still sees all 8 cards. A reseat costs downtime and is unlikely to fix this.',
      },
      {
        text: 'No. Check the driver and firmware first',
        reply: 'The card answers on PCIe, so start with the software that uses it.',
      },
      {
        text: 'No. All 8 cards are there, so it is healthy',
        reply: 'A listed card can still be unusable. One NIC is missing from the GPU map.',
      },
    ],
    right: 1,
    call: 'Trust lspci on whether the card is there. Stay on watch, check its driver and firmware, then check its link speed and width.',
    proof: [
      {
        label: 'documented',
        text: 'nvidia-smi topo lists NICs that are capable of RDMA.',
        url: SMI,
        source: 'nvidia-smi manual',
      },
      { label: 'inferred', text: 'A driver or firmware fault can drop a card from that list.' },
    ],
  },
  {
    id: 'moved-address',
    group: 'device-detection',
    title: 'The slot map is out of date',
    setup:
      'A test log blames the NIC at 5e:00.0 on a Dell XE server. Your slot map was saved before the last BIOS update.',
    shown: `$ grep 'ConnectX-7' slot-map.txt
${cards(['54:00.0', '67:00.0', 'd1:00.0', 'e3:00.0'])}
$ lspci | grep 'ConnectX-7'
${cards(['4d:00.0', '5e:00.0', 'ca:00.0', 'da:00.0'])}`,
    question: 'Which card do you pull?',
    choices: [
      {
        text: 'None yet. Confirm the slot first',
        reply: 'The log and the map use different addresses for the same cards.',
      },
      {
        text: '54:00.0, the closest address on the map',
        reply: 'A close address does not mean the same slot. You could pull a good card.',
      },
      {
        text: '67:00.0, the second card on both lists',
        reply: 'The order may match, but that is a guess. Confirm it before anyone pulls a card.',
      },
    ],
    right: 0,
    call: 'Match the address to a physical slot before anyone touches a card. Save a new map after every BIOS update, part swap or slot move.',
    proof: [
      {
        label: 'documented',
        text: 'A BIOS update changes these addresses on purpose.',
        url: DELL_ADDRESSES,
        source: 'Dell article 000377022',
      },
    ],
  },
  {
    id: 'same-count',
    group: 'device-detection',
    title: 'Same number of cards as last month',
    setup: 'Training is slow. You compare the network cards with a copy saved last month.',
    shown: `$ grep -cE 'Ethernet|Infiniband' lspci_last_month.txt
9
$ lspci | grep -cE 'Ethernet|Infiniband'
9`,
    question: 'Is every card still there?',
    choices: [
      {
        text: 'Yes. The count matches',
        reply: 'The total can hide a swap. One card can arrive while another one dies.',
      },
      {
        text: 'Yes, if all 8 GPUs look healthy',
        reply: 'A healthy GPU tells you nothing about its NIC.',
      },
      {
        text: 'I cannot tell yet. Count each model',
        reply: 'The total alone does not show which cards are there.',
      },
    ],
    right: 2,
    after: `$ grep -c 'ConnectX-7' lspci_last_month.txt
8
$ lspci | grep -c 'ConnectX-7'
7`,
    call: 'Someone added a 10G card and a ConnectX-7 died, so the total stayed the same. Compare the cards model by model.',
    proof: [
      {
        label: 'synthetic',
        text: 'A made-up server. The triage kit had this bug until December 28, 2026 and a test now covers it.',
        url: KIT_FIX,
        source: 'The fix',
      },
    ],
  },
  {
    id: 'nic-link-down',
    group: 'nvlink-and-network',
    title: 'A NIC cable fails during training',
    setup:
      'A training run uses 8 GPUs and 8 NICs on every compute node, one NIC for each GPU. In the middle of the run, the cable on NIC 3 fails. GPU 3 is healthy.',
    shown: `$ ibstat mlx5_3 | grep -i 'state'
		State: Down
		Physical state: Polling`,
    question: 'What happens to the run?',
    choices: [
      {
        text: 'It moves to another NIC and goes on',
        reply: 'NCCL can do that since version 2.29.7, when the setting is on and the GPU has more than one local port. It is off by default and each GPU here has one NIC.',
      },
      {
        text: 'Only GPU 3 stops. The other 7 go on',
        reply: 'The GPUs share their results in every step. The others soon wait for GPU 3.',
      },
      {
        text: 'It retries for about 30 seconds, then fails or hangs',
        reply: 'NCCL keeps trying the dead link until its retries run out.',
      },
    ],
    right: 2,
    call: 'Drain the server and fix the link. If a new run cannot wait, it can start on the other 7 NICs and go slower. GPU 3 then reaches a NIC through the CPU, or over NVLink through another GPU.',
    stepsTitle: 'Fix the link',
    steps: [
      'Read both ends, the port on the NIC and the port on the switch.',
      'Reseat the cable and read the state again.',
      'Swap in a known good cable. If the link stays down, test the NIC port and the switch port one at a time.',
      'Test the link under load before the server returns to the pool.',
    ],
    proof: [
      {
        label: 'documented',
        text: 'With default settings, NCCL retries for about 30 seconds before it raises a network error.',
        url: NCCL_ENV,
        source: 'NCCL settings',
      },
      {
        label: 'documented',
        text: 'Port failover arrived in version 2.29.7 and has to be turned on.',
        url: NCCL_FAILOVER,
        source: 'NCCL release notes',
      },
      {
        label: 'documented',
        text: 'A new run skips a port that is not active.',
        url: NCCL_PORTS,
        source: 'NCCL source code',
      },
      {
        label: 'documented',
        text: 'NCCL can reach the NIC of another GPU over NVLink. This is on unless NCCL_PXN_DISABLE is set to 1.',
        url: NCCL_ENV,
        source: 'NCCL settings',
      },
      { label: 'inferred', text: 'The hang, the slower new run and the order of the floor steps. They were not tested on a real server.' },
    ],
  },
  {
    id: 'nvlink-down',
    group: 'nvlink-and-network',
    title: 'One NVLink goes down',
    setup:
      'nvidia-smi nvlink -s shows 17 active NVLinks and one inactive NVLink on an H100. A second reading shows the same. Jobs are still running.',
    question: 'What do you do first?',
    choices: [
      {
        text: 'Reset the GPU to bring the link back',
        reply: 'The link may come back, but a reset clears GPU state that could show why it dropped.',
      },
      {
        text: 'Drain the server and save the evidence',
        reply: 'Running jobs finish, no new jobs start and the clues stay in place.',
      },
      {
        text: 'Keep it in the pool. 17 links still work',
        reply: 'One link is about 6% of the NVLink on that GPU, so a speed check can miss it. The NVIDIA health check allows zero inactive links.',
      },
    ],
    right: 1,
    call: 'Drain, then look for the cause before anyone resets anything. The fault can be in the GPU, the NVSwitch or the connection between them.',
    steps: [
      'Run nvidia-bug-report.sh and save the kernel log. Save the error counters from nvidia-smi nvlink -e.',
      'Find the other end of the link with nvidia-smi nvlink -R. Links down on one GPU point to that GPU or its connection. Links down on several GPUs to the same NVSwitch point to that NVSwitch.',
      'Find the first error in the log. Xid 74 comes from the GPU and can be caused by the far end. SXid 20012 comes from the NVSwitch and can mean a bad mechanical connection.',
      'Reset the GPU, then restart the server if the link is still down. Test the link under load and read the counters again.',
      'If the link drops again or errors come back, request a replacement for the failed part and attach the evidence. On a Dell XE9680 that is one GPU or the GPU baseboard, which holds the NVSwitches.',
    ],
    proof: [
      {
        label: 'documented',
        text: 'Zero inactive links allowed, then drain, reset, restart and service.',
        url: NVLINK_CHECK,
        source: 'NVIDIA health checks',
      },
      { label: 'documented', text: 'What Xid 74 means.', url: XID_CATALOG, source: 'NVIDIA Xid catalog' },
      {
        label: 'documented',
        text: 'What SXid 20012 means.',
        url: FM_GUIDE,
        source: 'NVIDIA Fabric Manager guide',
      },
      {
        label: 'documented',
        text: 'A GPU and the GPU baseboard have separate swap guides.',
        url: DELL_GUIDES,
        source: 'Dell XE9680 guides',
      },
      { label: 'derived', text: '1 of 18 links = 5.6%.' },
      { label: 'inferred', text: 'Comparing GPUs to find the bad side. It was not tested on a real server.' },
    ],
  },
  {
    id: 'link-back',
    group: 'nvlink-and-network',
    title: 'The link comes back after a reset',
    setup:
      'An NVLink on an H100 went inactive. You drained the server, saved the evidence and reset the GPU. Now nvidia-smi nvlink -s shows all 18 links active.',
    question: 'What do you do with the server?',
    choices: [
      {
        text: 'Return it to the pool. The link works again',
        reply: 'A marginal part can pass today and drop again under load. An active link only shows that the reset worked.',
      },
      {
        text: 'Replace the GPU now',
        reply: 'No reading points to the GPU yet. The fault could be in the NVSwitch or the connection, so you could swap a good part.',
      },
      {
        text: 'Run a burn-in with real loads, then compare the error counters',
        reply: 'The load brings out a marginal part and the counters show what a quick look misses.',
      },
    ],
    right: 2,
    call: 'Let the new errors decide. If the link passes and drops again later, the part is a test escape: it is bad and the test missed it. Replace it.',
    figure: BurnInRange,
    stepsTitle: 'The burn-in',
    steps: [
      'Save the error counters from nvidia-smi nvlink -e before the test.',
      'Run dcgmi diag -r 4 with the NVBandwidth test turned on and the NCCL tests installed. Without them, the run can pass with little load on the links.',
      'Loop an NCCL all-reduce test to copy the traffic of a training run.',
      'Read the counters again and use the table.',
    ],
    proof: [
      {
        label: 'documented',
        text: 'Any replay or recovery error fails the health check. So do 100 or more CRC errors per second.',
        url: DCGM_LIMITS,
        source: 'NVIDIA DCGM limits',
      },
      {
        label: 'documented',
        text: 'The NVBandwidth test is off by default and the NCCL tests need a separate install.',
        url: DCGM_DIAG,
        source: 'NVIDIA DCGM Diagnostics',
      },
      {
        label: 'documented',
        text: 'A bad part that passes its test is a test escape.',
        url: TEST_ESCAPES,
        source: 'Semiconductor Engineering',
      },
      {
        label: 'inferred',
        text: 'When to replace the part is our own rule. We found no public standard for how long to loop the all-reduce test.',
      },
    ],
  },
  {
    id: 'cartridge',
    group: 'nvlink-and-network',
    title: 'The cable cartridge is the suspect',
    setup:
      'One NVLink on a GB300 NVL72 rack is active, but it gains a few errors a day. You ruled out the compute tray and the switch tray at its two ends. That leaves the cable cartridge at the back of the rack.',
    question: 'When do you swap the cartridge?',
    choices: [
      {
        text: 'Now. A failing part gets replaced right away',
        reply: 'That fits an H100 server. Here every tray comes out and the rack loses power, so you stop 72 GPUs with no notice for a link that is still active.',
      },
      {
        text: 'At the next maintenance window',
        reply: 'Jobs can finish first, and you have time to get the part and the people ready.',
      },
      {
        text: 'When the link goes inactive',
        reply: 'The errors already show a problem. If the link drops during a run, you no longer choose when the rack stops.',
      },
    ],
    right: 1,
    call: 'Drain the compute tray on that link now and plan the cartridge swap. Go sooner if the link drops or the errors climb. The part on the path decides how fast you act.',
    figure: NvlinkPaths,
    stepsTitle: 'Until the swap is done',
    steps: [
      'Drain the compute tray. The NVIDIA health check fails its GPU on the first new error, and you give up 4 of 72 GPUs while you wait.',
      'Keep testing that link and reading its counters, so you know if the swap has to happen sooner.',
      'At the window, drain the rack, delete the NVLink partitions and disconnect all power.',
      'Inspect every connector on the new cartridge. Do not install it if one is damaged, missing or dirty.',
      'Create the partitions again. Run a burn-in and compare the counters before the rack returns to the pool.',
    ],
    proof: [
      {
        label: 'documented',
        text: 'Every compute tray and switch tray comes out and all power is disconnected before the cartridge.',
        url: LENOVO_REMOVE,
        source: 'Lenovo GB300 NVL72 guide',
      },
      {
        label: 'documented',
        text: 'Inspect every connector on the new cartridge.',
        url: LENOVO_INSTALL,
        source: 'Lenovo GB300 NVL72 guide',
      },
      {
        label: 'documented',
        text: 'Delete all partitions before switch tray or cartridge work and create them again after. This guide is for the GB200 rack.',
        url: PARTITION_GUIDE,
        source: 'NVIDIA partition guide',
      },
      {
        label: 'documented',
        text: 'One new NVLink error fails the health check on this generation.',
        url: DCGM_LIMITS,
        source: 'NVIDIA DCGM limits',
      },
      {
        label: 'documented',
        text: 'One team reported a GB200 link with 505 recovery events that stayed in use during a training run.',
        url: FLAPPING_LINK,
        source: 'Public issue report',
      },
      {
        label: 'inferred',
        text: 'The H100 path has no cartridge. Draining the tray while you wait is our own rule. We found no public steps to prove that a cartridge is the bad part.',
      },
    ],
  },
]

export const scenarioGroups = GROUPS.map((group) => ({
  ...group,
  scenarios: SCENARIOS.filter((scenario) => scenario.group === group.id),
}))

/** Every scenario, in the order of the groups. */
export const fieldScenarios = scenarioGroups.flatMap((group) => group.scenarios)
