// The 3D models: the hardware in order of size, then the work it does.
import campusDark from '../assets/systems/campus-dark.webp'
import campusLight from '../assets/systems/campus-light.webp'
import centerDark from '../assets/systems/center-dark.webp'
import centerLight from '../assets/systems/center-light.webp'
import hallDark from '../assets/systems/hall-dark.webp'
import hallLight from '../assets/systems/hall-light.webp'
import inferenceDark from '../assets/systems/inference-dark.webp'
import inferenceLight from '../assets/systems/inference-light.webp'
import rackDark from '../assets/systems/rack-dark.webp'
import rackLight from '../assets/systems/rack-light.webp'
import regionsDark from '../assets/systems/regions-dark.webp'
import regionsLight from '../assets/systems/regions-light.webp'
import trainingDark from '../assets/systems/training-dark.webp'
import trainingLight from '../assets/systems/training-light.webp'

export type System = {
  path: string
  /** The short name in the row of links on every system page. */
  short: string
  /** The text on the button, when “Open the …” does not fit. */
  button?: string
  /** An even shorter one for phones, so all links fit on one line. */
  phone?: string
  title: string
  text: string
  facts: [name: string, value: string][]
  /** How this system grows into the next one. */
  next?: string
  picture: { light: string; dark: string }
}

export const systems: System[] = [
  {
    path: '/systems/gb200-nvl72',
    short: 'Rack',
    title: 'GB200 NVL72 rack',
    text: 'Copper cables join all GPUs of the rack, so they work like one. Open a tray, follow a token, trace NVLink between two GPUs or break a part.',
    facts: [
      ['GPUs', '72'],
      ['Power', 'about 120 kW'],
    ],
    next: 'The hall holds 48 of these racks',
    picture: { light: rackLight, dark: rackDark },
  },
  {
    path: '/systems/gb200-data-hall',
    short: 'Data hall',
    phone: 'Hall',
    title: 'AI data hall',
    text: 'Three pods of racks with their power, coolant and air. Walk into the aisles, follow data from one chip to the whole hall or stop a coolant unit.',
    facts: [
      ['GPUs', '3,456'],
      ['Power', '7.4 MW for the computers'],
    ],
    next: 'The data center holds 32 times as many GPUs',
    picture: { light: hallLight, dark: hallDark },
  },
  {
    path: '/systems/ai-data-center',
    short: 'Data center',
    phone: 'Center',
    title: 'AI data center',
    text: 'Four halls around one network, with a substation, batteries and cooling plants. Follow a training step or a watt across the site, or take the grid away.',
    facts: [
      ['GPUs', '110,592'],
      ['Power', '263 MW with cooling'],
    ],
    next: 'The campus joins four of these data centers',
    picture: { light: centerLight, dark: centerDark },
  },
  {
    path: '/systems/ai-campus',
    short: 'Campus',
    title: 'AI campus',
    text: 'Four data centers around two network hubs, with a grid connection and a gas plant. Follow a training step or a gigawatt, or cut a fiber.',
    facts: [
      ['GPUs', '442,368'],
      ['Power', 'about 1 gigawatt'],
    ],
    next: 'Long fiber routes join four of these campuses',
    picture: { light: campusLight, dark: campusDark },
  },
  {
    path: '/systems/ai-regions',
    short: 'Regions',
    title: 'AI regions',
    text: 'Four campuses in an invented country, up to 1,820 km of fiber apart. Follow a training run, a question or a new model between them, or make one region fail.',
    facts: [
      ['GPUs', '1,769,472'],
      ['Power', 'about 4.2 gigawatts'],
    ],
    next: 'And this is the work that such machines do',
    picture: { light: regionsLight, dark: regionsDark },
  },
  {
    path: '/systems/ai-training',
    short: 'Training',
    title: 'AI training',
    text: 'One model on 16,384 GPUs, after the published Llama 3 training run. Follow the text from the web to the finished model, or watch one failed GPU stop everybody.',
    facts: [
      ['GPUs', '16,384 in one job'],
      ['One step', 'about 6 seconds'],
    ],
    next: 'The finished model answers questions on eight GPUs',
    picture: { light: trainingLight, dark: trainingDark },
  },
  {
    path: '/systems/ai-inference',
    short: 'Inference',
    button: 'Follow a question',
    title: 'AI inference',
    text: 'One question travels from a phone in a city through a tower, an exchange and thousands of kilometers of fiber to eight GPUs, and the answer comes all the way back.',
    facts: [
      ['The way', '4,148 km of fiber in our example'],
      ['GPUs', '8 for one copy of the model'],
    ],
    picture: { light: inferenceLight, dark: inferenceDark },
  },
]
