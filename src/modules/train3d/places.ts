// The text for every place in Explore.
import type { Fact } from '../hall3d/utilities'
import { ALL_GPUS, ALL_RACKS, ALL_SERVERS, COPIES, GPUS_PER_COPY, LAYERS, PIECES, RACKS_PER_COPY, SERVERS_PER_RACK, STAGES, TEAM, layersIn, type Piece, type Thing, type ThingKind } from './layout'
import { GPU_TFLOPS, HANDOVER_MB, PARAMETERS, PART_GB, STEP_SECONDS, TEXTS, USED, tenth, whole } from './numbers'
import { SOURCES } from './sources'

export type Page = { title: string; text: string; facts: Fact[] }
const { llama, split, platform, processors, switches, board, hgx, hopper, h200, rack, power, summit, minipack, network } = SOURCES

/** The most that one server takes, in watts: the GPU tray, the two other trays and the fans. */
const SERVER_WATTS = 7000 + 2 * 1600 + 2 * 800

/** What is special about the first and the last server of the line. */
const extra = (stage: number) =>
  stage === 1 ? ' It also turns the text into numbers.' : stage === STAGES ? ' It also makes the guess for the next token.' : ''

const TRAYS: Record<Piece, Page> = {
  processors: {
    title: 'The processor tray',
    text: 'The top tray is a computer of its own. Two processors with their memory run the programs that feed the GPUs. A small card watches the whole server.',
    facts: [
      ['Processors', 'Two, cooled by air', 'documented', processors],
      ['Second coolers', 'One in front of each processor, read from the pictures. Fresh air reaches it first.', 'inferred', processors],
      ['Memory', '32 modules with 64 GB, together 2 TB', 'documented', processors],
      ['Network cards', 'Two with 400 Gb/s, one for each processor', 'documented', platform],
      ['Boot drives', 'Two. One can sit at the front, as drawn.', 'documented', processors],
      ['Management card', 'Its small computer, the BMC, watches temperature, power and fan speed', 'documented', processors],
      ['Two versions', 'Meta publishes one with Intel and one with AMD processors', 'documented', platform],
      ['The drawing', 'The Intel version. The paper does not say which one this run used.', 'inferred'],
    ],
  },
  switches: {
    title: 'The switch tray',
    text: 'The middle tray is the crossroads of the server. Four PCIe switches connect the processors, the GPUs, the network cards and the flash drives.',
    facts: [
      ['PCIe switches', 'Four with 144 lanes each', 'documented', switches],
      ['Network cards', 'Eight with 400 Gb/s', 'documented', platform],
      ['Flash drives', 'Sixteen, below the network cards', 'documented', switches],
      ['For each GPU', 'One network card and two flash drives on the same switch', 'documented', switches],
      ['Why this helps', 'A result can go from its GPU to the network card without passing a processor', 'inferred'],
    ],
  },
  gpus: {
    title: 'The GPU tray',
    text: 'This is NVIDIA’s HGX board. Eight GPUs stand in two rows behind the four NVLink switches that connect them.',
    facts: [
      ['GPUs', 'Eight H100 with 80 GB of memory, up to 700 watts each', 'documented', llama],
      ['NVLink switches', 'Four. Every GPU has links to all of them.', 'documented', hgx],
      ['The board', '55 × 42 cm, and 15 cm high with its coolers', 'documented', board],
      ['Power for the tray', 'Up to 7,000 watts', 'documented', platform],
      ['Air', 'It comes in at the front, so the switches get it before the GPUs', 'inferred', platform],
      ['Signal boosters', 'One for each GPU on its way to the PCIe switch. Engineers call them retimers.', 'documented', board],
    ],
  },
  fans: {
    title: 'Fans and power at the back',
    text: 'Sixteen fans pull the air through all three trays. Three plugs grip the copper bar of the rack, and two boards pass the power on. We moved the fans out and took the top off to show what is behind them.',
    facts: [
      ['Fans', '16 with two rotors each, shared by all three trays', 'documented', switches],
      ['One rotor fails', 'The server is built to keep running', 'documented', switches],
      ['Power', 'About 51 volts from the bar. The two upper trays get 12 volts.', 'documented', switches],
      ['Power for the fans', 'Up to 1,600 watts', 'documented', platform],
      ['Cables between the trays', 'Four join the processors to the PCIe switches, and four go on to the GPUs', 'documented', platform],
    ],
  },
}
export const PIECE_NAMES: Record<Piece, string> = { processors: 'Processors', switches: 'Switches', gpus: 'GPUs', fans: 'Fans' }

const PAGES: Record<ThingKind, (n: number, stage: number) => Page> = {
  job: () => ({
    title: `One model on ${whole(ALL_GPUS)} GPUs`,
    text: `Meta trained Llama 3 with ${PARAMETERS} billion parameters this way. The model is too large for one GPU and there is too much text for one group. So the work is split three times: inside a server, along a line of servers and between copies of the whole model.`,
    facts: [
      ['Split', `${TEAM} × ${STAGES} × ${COPIES} = ${whole(ALL_GPUS)}`, 'documented', llama],
      ['Machines', `${whole(ALL_SERVERS)} servers in ${whole(ALL_RACKS)} racks`, 'calculated', llama],
      ['One step', `About ${whole(STEP_SECONDS)} seconds`, 'calculated', llama],
      ['Real speed', `${GPU_TFLOPS} trillion operations per second on each GPU, ${USED} percent of the limit`, 'documented', llama],
      ['Where the racks stand', 'Our own choice. Meta does not show its floor plan.', 'inferred'],
    ],
  }),
  copy: () => ({
    title: 'One copy of the model',
    text: `These ${STAGES} servers hold the whole model once. Text goes in at server 1 and comes out as a guess at server ${STAGES}. The other ${COPIES - 1} rows of racks do the same with other text.`,
    facts: [
      ['GPUs', `${STAGES} servers with ${TEAM} GPUs = ${GPUS_PER_COPY}`, 'calculated', llama],
      ['Racks', `${RACKS_PER_COPY}, with two servers in each`, 'calculated', llama],
      ['Layers', `${LAYERS}, spread over the ${STAGES} servers`, 'documented', llama],
      ['Text in one step', `${TEXTS} pieces`, 'documented', llama],
      ['From server to server', `About ${whole(HANDOVER_MB)} MB for each piece of text and layer`, 'calculated', llama],
    ],
  }),
  server: (n) => ({
    title: `Server ${n} of ${STAGES}`,
    text: `It holds ${layersIn(n)} of the ${LAYERS} layers. Its ${TEAM} GPUs split each of them and talk over NVLink, the fastest link in the job.${extra(n)}`,
    facts: [
      ['Layers', `${layersIn(n)}, one in each slice of the model`, 'calculated', llama],
      ['Why 8 GPUs', 'This group talks most often, so it has to stay on NVLink', 'documented', split],
      ['The machine', 'Grand Teton, Meta’s own server, with 8 H100 GPUs', 'documented', llama],
      ['Its trays', 'Processors at the top, PCIe switches in the middle and GPUs at the bottom', 'documented', platform],
      ['Size', '8 rack units of 48 mm, about 38 cm high', 'calculated', platform],
      ['With H200', 'NVIDIA says its H200 boards fit into HGX H100 systems', 'documented', h200],
      ['Not drawn', 'Covers, air guides and screws. The colors on the coolers only tell the chips apart.', 'inferred'],
    ],
  }),
  rack: (n) => ({
    title: `Rack ${n} of ${RACKS_PER_COPY}`,
    text: 'Two servers with 16 GPUs share one network switch. A copper bar at the back brings the power to every device, so the servers need no power supplies of their own.',
    facts: [
      ['In the rack', 'Two servers and one Minipack2 switch at the top', 'documented', llama],
      ['The rack', 'Open Rack V3: 60 cm wide, 107 cm deep and 229 cm high, with 44 units', 'documented', rack],
      ['The switch', '8 modules with 16 ports each', 'documented', minipack],
      ['Copper cables', 'They join the GPUs of the rack to the switch. Fiber goes on from there.', 'documented', network],
      ['Two servers need', `Up to ${tenth((SERVERS_PER_RACK * SERVER_WATTS) / 1000)} kW`, 'calculated', platform],
      ['Power shelf', '15 kW from six power supplies, one of them to spare', 'documented', power],
      ['Batteries', 'They bridge about four minutes', 'documented', summit],
      ['Our own choice', 'Two power shelves, two battery shelves, the look of the batteries and every place below the switch', 'inferred'],
      ['Not drawn', 'A second network brings new text and takes saved states away. Meta does not say where its switch stands.', 'documented', network],
    ],
  }),
  tray: (n) => TRAYS[PIECES[n - 1]],
  storage: () => ({
    title: 'Storage for the saved states',
    text: 'From time to time every GPU writes its part of the model here. After a stop all GPUs read the last saved state and go on from there.',
    facts: [
      ['Meta’s storage', '240 petabytes on 7,500 servers with flash drives', 'documented', llama],
      ['Speed', '2 TB per second all the time, 7 TB per second for a short while', 'documented', llama],
      ['Saved by each GPU', 'Between 1 MB and 4 GB', 'documented', llama],
      ['The drawing', 'Shows far fewer racks than 7,500 servers need', 'inferred'],
    ],
  }),
  gpu: (n, stage) => ({
    title: `GPU ${n} in server ${stage}`,
    text: `It belongs to three groups at the same time. In the first it shares every layer with its ${TEAM - 1} neighbors. In the second it passes results to the next server. In the third it compares notes with the GPUs in the same place in the other ${COPIES - 1} copies.`,
    facts: [
      ['Its part of the model', `${PARAMETERS} billion numbers ÷ ${GPUS_PER_COPY} GPUs, about ${tenth(PART_GB)} GB`, 'calculated', llama],
      ['Talks inside the server', 'Four times in every layer', 'documented', split],
      ['Talks to the next server', 'After each of its layers', 'calculated', llama],
      ['Talks to the other copies', 'Once in a step', 'documented', split],
      ['The chip', '80 billion transistors on 814 mm²', 'documented', hopper],
      ['Its memory', '80 GB beside the chip. There are six places for memory, and H100 uses five.', 'documented', hopper],
      ['Way to the NVLink switches', '900 GB/s', 'documented', hopper],
      ['The drawing', 'Shown without its cooler. The power parts around the chip are simplified.', 'inferred'],
    ],
  }),
}
export const pageOf = ({ kind, n }: Thing, stage: number) => PAGES[kind](n, stage)
export const PLACES: { kind: ThingKind; name: string }[] = [
  { kind: 'job', name: 'The whole job' },
  { kind: 'copy', name: 'One copy' },
  { kind: 'rack', name: 'One rack' },
  { kind: 'server', name: 'One server' },
  { kind: 'gpu', name: 'One GPU' },
  { kind: 'storage', name: 'Storage' },
]
