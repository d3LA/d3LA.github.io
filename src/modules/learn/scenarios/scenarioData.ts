import { NODE_READINGS, type EvidenceLabel } from '../../../data/faults'

export type Choice = { text: string; reply: string }

export type Proof = { label: EvidenceLabel; text: string; url?: string; source?: string }

export type FieldScenario = {
  id: string
  title: string
  setup: string
  /** Commands with their output, in the format each tool prints. */
  shown?: string
  question: string
  choices: Choice[]
  /** Index of the right choice. */
  right: number
  call: string
  /** What the tech does on the floor, least disruptive first. */
  steps?: string[]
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
const KIT_FIX = 'https://github.com/d3LA/gpu-node-triage-kit/pull/10'

const CX7 = 'Ethernet controller: Mellanox Technologies MT2910 Family [ConnectX-7]'
const cards = (addresses: string[]) => addresses.map((address) => `${address} ${CX7}`).join('\n')

const brakeOutput = NODE_READINGS.brake
  .map((reading, index) => `${index}, ${reading.clocks_sm_mhz} MHz, Active`)
  .join('\n')

const NICS_LISTED = `$ nvidia-smi topo -m | grep -cE '^NIC[0-9]'
7`

export const fieldScenarios: FieldScenario[] = [
  {
    id: 'clock-cut',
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
    id: 'one-failed-psu',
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
    id: 'pix-but-slow',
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
    id: 'missing-nic',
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
    id: 'nvlink-down',
    title: 'One NVLink goes down',
    setup: 'You suspect that one of the 18 NVLinks on an H100 has failed.',
    question: 'What do you check?',
    choices: [
      {
        text: 'Look for SYS between two GPUs in topo -m',
        reply: 'NVIDIA does not describe that fallback for an H100. This site used to say it did.',
      },
      {
        text: 'Read each link with nvidia-smi nvlink -s',
        reply: 'It shows the state of every link on every GPU.',
      },
      {
        text: 'Nothing. 17 links still work',
        reply: 'NVIDIA lists a failed link between a GPU and an NVSwitch as a hardware failure.',
      },
    ],
    right: 1,
    call: 'nvidia-smi nvlink -s shows which link is inactive and on which GPU. If a whole NVSwitch is unavailable, new CUDA jobs fail to start.',
    proof: [
      {
        label: 'documented',
        text: 'What an HGX H100 does when a link or an NVSwitch fails.',
        url: FM_GUIDE,
        source: 'NVIDIA Fabric Manager guide',
      },
    ],
  },
]
