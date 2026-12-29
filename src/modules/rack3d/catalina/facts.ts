// The facts for two racks, each with the public source behind it. Views that are missing here
// use the text for one rack, because the GPU itself is the same.
import type { Step, ViewText } from '../facts'
import type { View } from '../state'

export const CATALINA_VIEWS: Partial<Record<View, ViewText>> = {
  rack: {
    title: 'Two racks, 72 GPUs',
    text: 'The same 72 GPUs, split across two racks. NVLink cables across the front join them, so they still work as one. The drawing follows Catalina, the version Meta runs. Open any tray to go inside it.',
    facts: [
      [
        'Compute trays',
        '18 per rack, with 10 above the switches and 8 below',
        'documented',
        'catalinaSlides',
      ],
      ['NVLink switch trays', '9 per rack, 18 in total', 'documented', 'catalinaSlides'],
      ['GPUs', '36 compute trays × 2 GPUs = 72', 'calculated', 'catalinaSlides'],
      [
        'Grace CPUs',
        '72, one for every GPU. NVIDIA’s NVL72 has 36.',
        'documented',
        'catalinaSlides',
      ],
      ['Power', 'Each rack is built for 93.5 kW', 'documented', 'catalinaSlides'],
      [
        'Why two racks',
        'Many data centers can’t power and cool 120 kW in one rack',
        'documented',
        'semiAnalysis',
      ],
      [
        'NVIDIA’s own version',
        'NVL36x2, with 9 taller compute trays and 9 switch trays per rack',
        'documented',
        'twoRackGuide',
      ],
    ],
  },
  pod: {
    title: 'Six racks, one pod',
    text: 'Meta puts two cooling racks on each side of the GPU racks. They let a building made for air cooling run liquid-cooled GPUs.',
    facts: [
      ['Racks', '2 with GPUs and 4 for cooling', 'documented', 'metaBlog'],
      [
        'Cooling racks',
        'Air-assisted liquid cooling, or AALC. Each has a pump and a heat exchanger.',
        'documented',
        'catalinaSlides',
      ],
      [
        'How it works',
        'Pumps send coolant through the trays and back to large radiators, where air takes the heat',
        'inferred',
        'catalinaSlides',
      ],
      [
        'Flow control',
        'A rack management controller in each GPU rack',
        'documented',
        'catalinaSlides',
      ],
      [
        'Newer buildings',
        'Meta also has sites with facility liquid cooling',
        'documented',
        'catalinaSlides',
      ],
    ],
  },
  rear: {
    title: 'The rear of both racks',
    text: 'Cable cartridges join the GPUs of a rack to its nine switch trays. A bus bar runs down the center, and black braces hold everything in place. Large hoses feed the coolant manifolds on the sides.',
    facts: [
      ['Between the racks', 'No NVLink here. Those cables cross at the front.', 'documented', 'semiAnalysis'],
      ['Cable pairs', '36 GPUs × 72 pairs = 2,592 per rack', 'calculated', 'semiAnalysis'],
      ['Bus bar', '48 V DC, from three power shelves', 'documented', 'catalinaTray'],
      ['Cable cartridges', 'Four columns per rack, read from Meta’s photo', 'inferred', 'catalinaSlides'],
      [
        'Open question',
        'Each compute tray has two GPU connectors. Meta doesn’t say how they line up with four columns, so this page has no cartridge fault for two racks.',
        'inferred',
        'catalinaTray',
      ],
    ],
  },
  xray: {
    title: '72 GPUs around 36 switch chips',
    text: 'The metal is hidden so only the chips show. Green blocks are GPUs, blue blocks are Grace CPUs and teal blocks are NVLink switch chips. Two racks need twice as many switch chips as one.',
    facts: [
      ['Ports to the GPUs', '72 GPUs × 18 links = 1,296', 'calculated', 'nvl72Blog'],
      [
        'Ports between the racks',
        'The other 1,296 of 36 chips × 72 ports, two for every link: 648 links',
        'calculated',
        'semiAnalysis',
      ],
      ['Cables', '9 switch trays × 18 = 162, with 4 links each', 'calculated', 'semiAnalysis'],
      [
        'Speed between the racks',
        '648 × 100 GB/s = 64.8 TB/s, enough for all 36 GPUs of a rack at 1.8 TB/s',
        'calculated',
        'semiAnalysis',
      ],
      [
        'Distance',
        'One switch chip inside a rack, two between racks',
        'documented',
        'semiAnalysis',
      ],
    ],
  },
  tray: {
    title: 'Compute tray',
    text: 'One server with two boards. Each board holds one Grace CPU and one Blackwell GPU, so a tray has half the GPUs of an NVL72 tray. The network ports and drives face the front, where people can reach them.',
    facts: [
      ['Chips', '2 Grace CPUs and 2 Blackwell GPUs', 'documented', 'catalinaSlides'],
      ['Cluster network', '2 × 400 Gb/s per GPU over fiber', 'documented', 'catalinaSlides'],
      ['Front-end network', '200 Gb/s per GPU over copper', 'documented', 'catalinaSlides'],
      ['Storage', '4 E1.S drives for booting and data', 'documented', 'catalinaTray'],
      [
        'Power',
        '4.74 kW nonstop, and up to 7.74 kW for less than 10 ms',
        'documented',
        'catalinaTray',
      ],
      ['Share of the rack', '18 trays × 4.74 kW = 85 kW of 93.5 kW', 'calculated', 'catalinaTray'],
      ['Size', '43.6 mm tall, 766 mm deep and about 20.5 kg', 'documented', 'catalinaTray'],
    ],
  },
  chip: {
    title: 'One CPU for one GPU',
    text: 'The cold plates are off. One Grace CPU sits in front of one Blackwell GPU. The second GPU position stays empty.',
    facts: [
      ['Ratio', '1 CPU per GPU. In an NVL72, two GPUs share one CPU.', 'documented', 'catalinaSlides'],
      ['CPU memory', '34.6 TB ÷ 72 CPUs = 480 GB each', 'calculated', 'catalinaSlides'],
      ['CPU to GPU link', 'NVLink-C2C at 900 GB/s', 'documented', 'tuningGuide'],
      ['CPU to CPU link', 'Clink joins the two CPUs of a tray', 'documented', 'catalinaTray'],
      [
        'Drawing',
        'The empty position is read from the tray drawing in Meta’s specification',
        'inferred',
        'catalinaTray',
      ],
    ],
  },
  switch: {
    title: 'NVLink switch tray',
    text: 'The same two switch chips as in an NVL72 tray. Half of their ports face the GPUs at the rear. The other half go to 18 cages at the front, where the cables to the other rack plug in.',
    facts: [
      ['Switch chips', '2 per tray with 72 ports each', 'documented', 'nvl72Blog'],
      ['Ports to the GPUs', '36 GPUs × 2 links = 72', 'calculated', 'semiAnalysis'],
      ['Ports to the other rack', '18 cages × 4 links = 72', 'calculated', 'semiAnalysis'],
      [
        'Wiring rule',
        'A cable joins the same switch tray in both racks. Cages 1 to 9 go to 1 to 9, and 10 to 18 go to 10 to 18.',
        'documented',
        'partitionGuide',
      ],
      [
        'Drawing',
        'The front follows Meta’s photo. The inside is the NVL72 tray with cables to the front cages added.',
        'inferred',
        'catalinaSlides',
      ],
    ],
  },
}

/** One line about each part that only Catalina has. */
export const CATALINA_PARTS: [RegExp, string][] = [
  [
    /^NVLink cables between/,
    'Eighteen cables per switch tray, 162 in total. Each one carries 4 NVLinks to the same tray in the other rack.',
  ],
  [/^Front cages/, 'Eighteen cages for the cables to the other rack. Short cables join them to the switch chips.'],
  [
    /^Cold plate, switch|^NVLink switch chip/,
    'An NVLink switch chip with 72 ports: 36 for the GPUs in this rack and 36 for the other rack.',
  ],
  [/^Superchip board/, 'The board that carries one CPU and one GPU.'],
  [/^Empty GPU position/, 'A cover sits where an NVL72 board has its second GPU.'],
  [/^Grace|^Cold plate, CPU/, 'The Grace CPU runs the operating system and feeds one GPU.'],
  [/^Management module/, 'Holds the management controller, which reports health even when the server is off. It slides out at the front.'],
  [/^OSFP carrier/, 'Holds the four ports for the cluster network. Cables bring the signal here from the ConnectX-7 cards.'],
  [/^Front-end network/, 'A 200 Gb/s card for storage, prompts and management. Air cools it.'],
  [/^E1\.S/, 'Four drives for booting and data. They can be changed while the server runs.'],
  [/^Fan/, 'Eight fans cool the drives, the front-end cards and the power board.'],
  [/^Power distribution/, 'Turns 48 V from the bus bar into 12 V for the tray.'],
  [/^Power cables/, 'Bring 48 V from the rear of the tray to the power board.'],
  [/^Power shelf/, 'Six 5.5 kW modules, 33 kW in total. Each rack has three shelves.'],
  [/^Battery shelf/, 'Backup power for the rack. Each rack has three.'],
  [/^Rack management controller/, 'Controls the coolant flow and reacts to leaks.'],
  [/^Front-end switch/, 'A Wedge400, Meta’s network switch. Each rack has two for the front-end network.'],
  [/^Fibers of the cluster/, 'Carry the cluster network, at 2 × 400 Gb/s for each GPU.'],
  [/^Copper cables of the front-end/, 'Carry the front-end network to the switches in the same rack, at 200 Gb/s for each GPU.'],
  [/^Fiber patch panel/, 'Joins the fibers from the trays to the switch racks at the end of the row.'],
  [/^Management switch/, 'An Ethernet switch for managing the rack.'],
  [/^NVLink cable cartridge/, 'Copper cables that join the GPUs of this rack to its nine switch trays.'],
  [/^Power bus bar/, 'Carries 48 V DC to every tray.'],
  [/^Rear braces/, 'Black arms that hold the cartridges and the bus bar in place.'],
  [/^Heat exchanger/, 'A radiator. Coolant runs through copper tubes, and air carries the heat away.'],
  [/^Pump unit/, 'Pushes the coolant around the loop. A screen shows its state.'],
]

/** The path of one token when the GPUs sit in two racks. */
export const CATALINA_STEPS: Step[] = [
  {
    title: 'A prompt arrives',
    text: 'A question reaches a compute tray over the front-end network, through a 200 Gb/s card at the front.',
    note: 'Meta calls this network north-south, which means traffic in and out of the data center. Using it for prompts is our reading.',
    evidence: 'inferred',
    source: 'catalinaSlides',
    view: 'tray',
    breaks: null,
  },
  {
    title: 'Grace turns words into numbers',
    text: 'The Grace CPU splits the text into tokens, turns each one into a number and passes them to its GPU over NVLink-C2C at 900 GB/s. Here every GPU has a CPU to itself.',
    note: 'The link speed and the one-to-one ratio are documented. The CPU’s role is the usual setup for serving a model.',
    evidence: 'inferred',
    source: 'tuningGuide',
    view: 'chip',
    breaks: 'tray',
  },
  {
    title: 'The model waits in memory',
    text: 'The model’s weights sit in the memory stacks beside the dies. One trillion weights at 4 bits each take 500 GB. One GPU holds 186 GB, so a model that size needs at least 3 GPUs.',
    note: '1,000 billion × 0.5 bytes = 500 GB. 500 ÷ 186 = 2.7.',
    evidence: 'calculated',
    source: 'productPage',
    view: 'package',
    breaks: 'gpu',
  },
  {
    title: 'The dies do the math',
    text: 'For each new token, the dies read weights from memory and multiply. At 8 TB/s, a GPU can read its full 186 GB about 43 times a second. That sets a ceiling on speed before any math is counted.',
    note: '8,000 ÷ 186 = 43. Models that read only part of their weights per token can go faster.',
    evidence: 'calculated',
    source: 'productPage',
    view: 'package',
    breaks: 'gpu',
  },
  {
    title: 'GPUs trade partial answers',
    text: 'Each GPU holds one slice of the model, so none can finish alone. They swap results over NVLink. A GPU has 71 partners: 35 in its own rack and 36 in the other one.',
    note: '36 ÷ 71 = 51%. If a job uses all 72 GPUs evenly, half of the traffic crosses between the racks.',
    evidence: 'calculated',
    source: 'nvl72Blog',
    view: 'xray',
    breaks: 'link',
  },
  {
    title: 'Two switch chips to the other rack',
    text: 'Inside a rack, a result crosses one switch chip. To the other rack it crosses two, with a cable at the front in between. The extra stop adds a little time. The bandwidth stays the same.',
    note: 'SemiAnalysis expects the extra stop to go unnoticed in training and to matter little for most inference.',
    evidence: 'documented',
    source: 'semiAnalysis',
    view: 'xray',
    breaks: 'trunk',
  },
  {
    title: 'A token goes out',
    text: 'The model picks the next token. Grace turns it back into text and sends it to the reader. Then the loop runs again for the token after that.',
    note: 'Every token repeats steps 2 to 7, so a fault anywhere on the path shows up as slow or missing words.',
    evidence: 'inferred',
    source: 'nvl72Blog',
    view: 'tray',
    breaks: 'tray',
  },
]
