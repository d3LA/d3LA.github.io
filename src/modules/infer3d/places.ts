// The text for every place in Explore.
import type { Fact } from '../hall3d/utilities'
import { GPUS, PIECES, RACKS, SERVERS, SERVERS_PER_RACK, upperIn, type Piece, type Thing, type ThingKind } from './layout'
import { AIR_MS, CHAT, CHIPS, WAYS, budget, glassMs, MLPERF, PARAMETERS, SERVER_KW, modelGb, serverGb, tenth, whole } from './numbers'
import { SOURCES } from './sources'

export type Page = { title: string; text: string; facts: Fact[] }
const { llama, server, service, racks, parts, network, h200, hopper, hgx, splitwise, mlperf } = SOURCES

const TRAYS: Record<Piece, Page> = {
  gpus: {
    title: 'The GPU tray',
    text: 'The upper tray slides out at the back of the server. Eight GPUs stand in two rows, and the four NVLink switches that join them stand closest to the back.',
    facts: [
      ['GPUs', `Eight H200 with ${CHIPS.h200.gb} GB of memory each`, 'documented', server],
      ['NVLink switches', 'Four. Every GPU has links to all of them.', 'documented', hgx],
      ['Speed between two GPUs', '900 GB per second, both directions together', 'documented', hgx],
      ['Air', 'It comes from the fans at the front, so the GPUs get it before the switches', 'inferred', server],
      ['The way in', 'The plugs at the inner end meet the midplane, which also brings the power', 'documented', server],
      ['Numbers on the GPUs', 'Our own order', 'inferred'],
    ],
  },
  board: {
    title: 'The motherboard tray',
    text: 'This tray is a computer of its own. A question arrives here, one of the two processors prepares it and the GPUs get it through the midplane.',
    facts: [
      ['Processors', 'Two Intel Xeon 8480C with 56 cores each', 'documented', server],
      ['Memory', '32 modules with 64 GB, together 2 TB', 'documented', server],
      ['Network chips for the GPUs', 'Eight ConnectX-7 on two boards, one for each GPU', 'documented', server],
      ['Ports for them', 'Four at the back. Each one carries two connections with 400 Gb/s.', 'documented', server],
      ['Network cards', 'Two with two ports. One port is for Ethernet and one for the storage.', 'documented', network],
      ['Boot drives', 'Two with 1.92 TB each', 'documented', server],
      ['PCIe switches', 'We take the two coolers in the middle of NVIDIA’s picture for them', 'inferred', server],
      ['Management', 'A small computer, the BMC, watches the server and has its own network port', 'documented', network],
    ],
  },
  power: {
    title: 'The power supplies',
    text: 'Six power supplies stand side by side below the trays. Each one comes out at the back on its own.',
    facts: [
      ['Power supplies', 'Six with 3.3 kW each', 'documented', server],
      ['Enough for full speed', 'Four. Two may fail.', 'documented', server],
      ['The whole server', `Up to ${SERVER_KW} kW`, 'documented', server],
      ['In our drawing', 'Each of the three power strips feeds two of them, so four are left when one strip fails', 'inferred'],
      ['Their length', 'Our own choice. The pictures show only the back.', 'inferred'],
    ],
  },
  front: {
    title: 'Fans and drives at the front',
    text: 'Behind a golden cover sit twelve fan modules, eight flash drives and a small console board. We took the cover off and pulled the fans out. The neighbors still have theirs.',
    facts: [
      ['Fan modules', 'Twelve with two fans each', 'documented', service],
      ['Air', 'About 31 cubic meters per minute from the front to the back, with the fans at 80 percent', 'calculated', server],
      ['Flash drives', 'Eight with 3.84 TB each', 'documented', server],
      ['The model from the drives', `${whole(modelGb(8))} GB, a small part of the 31 TB`, 'calculated'],
      ['Console board', 'Between the drives', 'documented', service],
    ],
  },
}
export const PIECE_NAMES: Record<Piece, string> = { gpus: 'GPUs', board: 'Board', power: 'Power', front: 'Front' }

const KM = WAYS[1].km
const FAR = Math.round(glassMs(KM))
const ours = 'Our own drawing. Real ones look different from place to place.'

const PAGES: Record<ThingKind, (n: number, server: number) => Page> = {
  room: () => ({
    title: `One model in ${SERVERS} servers`,
    text: `This room answers questions with Llama 3, the model from the training page. In training 128 GPUs shared one copy. Here every server with ${GPUS} GPUs holds a whole copy, so ${SERVERS} copies work side by side and do not wait for each other.`,
    facts: [
      ['Servers', `${SERVERS} DGX H200 in ${RACKS} racks, one “scalable unit” in NVIDIA’s design`, 'documented', racks],
      ['GPUs', `${SERVERS * GPUS}, eight in each server`, 'calculated', racks],
      ['The model', `${PARAMETERS} billion numbers. With one byte for each they take ${whole(modelGb(8))} GB.`, 'calculated', llama],
      ['One server is enough', `Its GPUs have ${whole(serverGb('h200'))} GB together`, 'documented', server],
      ['Power', `Up to ${whole(SERVERS * SERVER_KW)} kW for the servers`, 'calculated', server],
      ['The floor plan', 'Our own choice. NVIDIA shows the racks and what they hold.', 'inferred'],
      ['Our own idea', 'NVIDIA built this design for training as well. Using all of it for one model is our example.', 'inferred'],
    ],
  }),
  trip: () => {
    const { first, read } = budget({ line: '4g', km: KM, hasDoor: true })
    return {
      title: 'From a phone to a GPU and back',
      text: `A person in a city asks a question. The GPUs that answer it stand on the other side of the country. Follow the question through the air, the phone company, an exchange and ${whole(KM)} kilometers of glass, and then all the way back.`,
      facts: [
        ['Until the first word', `About ${(first / 1000).toFixed(1)} seconds on 4G in our example`, 'calculated', SOURCES.mobile],
        ['Of that, the GPUs', `At least ${whole(read)} milliseconds to read a typical question. The rest is the way.`, 'calculated', h200],
        ['The distance', 'As far as New York is from San Francisco', 'documented', SOURCES.latency],
        ['Our example', 'The distance, the 4G phone and the length of the question', 'inferred'],
        ['The land', 'Invented and much too small. The city, the roads and the buildings follow no real place.', 'inferred'],
        ['Left out', 'Undersea cables, satellites, other networks in between, storage of the chat and safety checks of the text', 'inferred'],
      ],
    }
  },
  tower: () => ({
    title: 'The cell tower',
    text: 'In a city the antennas often stand on roofs. They catch the radio waves of the phones around them. A cable leads from here to the phone company.',
    facts: [
      ['From the phone to here', `Less than ${AIR_MS} milliseconds on 4G`, 'documented', SOURCES.mobile],
      ['From here to the gateway', '30 to 100 milliseconds on many 4G networks', 'documented', SOURCES.mobile],
      ['When the person moves', 'Another tower takes over. The phone keeps its address, because the gateway holds it.', 'documented', SOURCES.mobile],
      ['The drawing', ours, 'inferred'],
    ],
  }),
  carrier: () => ({
    title: 'The phone company',
    text: 'Everything that the phones send passes a gateway here before it reaches the internet. Computers next to it answer the question which address belongs to a name.',
    facts: [
      ['The gateway', 'It gives each phone its address, and all traffic to the outside passes through it', 'documented', SOURCES.mobile],
      ['One address for many', 'Dozens or hundreds of phones can share one', 'documented', SOURCES.mobile],
      ['DNS', 'A directory in many parts. The server here asks other servers and remembers their answers for a while.', 'documented', SOURCES.dns],
      ['Its delay', 'One carrier expects 40 to 50 milliseconds for its 4G network', 'documented', SOURCES.mobile],
      ['The drawing', ours, 'inferred'],
    ],
  }),
  exchange: () => ({
    title: 'The internet exchange',
    text: 'Many networks bring a router into the same building and connect to each other. The question leaves the network of the phone company here and enters the network of the service.',
    facts: [
      ['Why here', 'Networks that meet directly need no third one in between. That costs less and saves time.', 'documented', SOURCES.exchange],
      ['Other ways in', 'Two large networks often connect directly, without an exchange', 'inferred'],
      ['Time inside', 'We found no number for it, so our time budget leaves it out', 'inferred'],
      ['The drawing', ours, 'inferred'],
    ],
  }),
  edge: () => ({
    title: 'The front door of the service',
    text: 'Large services keep small sites in many cities, so a person reaches one of them quickly. The first computers of the service stand here. The GPUs do not.',
    facts: [
      ['The encryption', 'The connection of the phone ends here, and the way inside is encrypted again', 'documented', SOURCES.frontEnd],
      ['Attacks', 'This is where floods of fake requests are stopped', 'documented', SOURCES.frontEnd],
      ['Why close by', 'Phone and service greet each other, usually in two round trips, before the question can leave', 'documented', SOURCES.tls],
      ['The way inside', 'Connections to the data center can stay open, so they need no new greeting', 'documented', SOURCES.tls],
      ['Finding the nearest one', 'Many sites can share one address. The network leads each person to one of them.', 'documented', SOURCES.anycast],
      ['The drawing', ours, 'inferred'],
    ],
  }),
  fiber: () => ({
    title: 'The long fiber',
    text: 'Thin strands of glass join the cities. The light in them gets weaker on the way, so huts beside the line make it stronger again.',
    facts: [
      ['Speed of the light', 'About 200,000 kilometers per second in glass', 'documented', SOURCES.latency],
      ['Our distance', `${whole(KM)} kilometers, ${FAR} milliseconds one way`, 'documented', SOURCES.latency],
      ['A hut', 'Every 80 to 100 kilometers', 'documented', SOURCES.amplifiers],
      ['On our line', `About ${Math.floor(KM / 100)} to ${Math.floor(KM / 80)}. The drawing shows a few of them.`, 'calculated', SOURCES.amplifiers],
      ['Where the lines run', 'In the US many follow roads and railways', 'documented', SOURCES.tubes],
      ['Two routes', 'The answer may take the other one', 'inferred'],
    ],
  }),
  center: () => ({
    title: 'The data center from outside',
    text: `Both long routes end at this building. The room with the ${SERVERS} servers is one part of it. The way in leads past a fiber panel, a router and a load balancer.`,
    facts: [
      ['Load balancer', 'It spreads the questions over many machines and keeps each connection at the same one', 'documented', SOURCES.balancer],
      ['Two routes', 'One cut then leaves the other one', 'inferred'],
      ['The size', 'The building is drawn in meters and the room inside ten times larger, so the devices can be seen', 'inferred'],
      ['A whole data center', 'The data center page shows its power and cooling', 'inferred'],
    ],
  }),
  phone: () => ({
    title: 'The person who asks',
    text: 'The phone does none of the work. It sends the question away and shows the answer piece by piece as it arrives.',
    facts: [
      ['A typical question', `${whole(CHAT.question)} tokens in a chat service at Microsoft`, 'documented', splitwise],
      ['A typical answer', `${CHAT.answer} tokens`, 'documented', splitwise],
      ['Piece by piece', 'The service can send each new piece of text as its own small message', 'documented', SOURCES.stream],
      ['Longest wait for the first token', `${MLPERF.first} seconds in the MLPerf test for this model`, 'documented', mlperf],
      ['For every further token', `${MLPERF.next * 1000} milliseconds in the same test`, 'documented', mlperf],
      ['The place', 'A roof in a city that we invented. The chat on the screen is our own example too.', 'inferred'],
    ],
  }),
  network: () => ({
    title: 'The racks with the switches',
    text: 'Four separate networks meet here. A question comes in over the Ethernet switches in the middle. The InfiniBand switches join the GPUs of all servers.',
    facts: [
      ['For the GPUs', '32 leaf and 16 spine switches with InfiniBand', 'documented', racks],
      ['For the storage', '12 more of the same kind', 'documented', racks],
      ['Ethernet', '6 switches lead to the servers and 2 lead out of the room', 'documented', racks],
      ['For the management ports', '8 small switches', 'documented', racks],
      ['Management servers', 'Four in the picture', 'documented', racks],
      ['Enough for', `Four rooms like this one, ${4 * SERVERS - 1} servers in all. One place goes to the network manager.`, 'documented', network],
      ['The router', 'NVIDIA does not say where it runs. We put it on a management server.', 'inferred'],
      ['Not drawn', 'The storage. NVIDIA leaves it to its partners.', 'documented', parts],
    ],
  }),
  rack: (n) => ({
    title: `Rack ${n} of ${RACKS}`,
    text: `We look at its back, where the trays come out and all cables end. It holds the servers ${upperIn(n)} and ${upperIn(n) + 8}. The upper half stays empty.`,
    facts: [
      ['In the rack', 'Two servers and three power strips', 'documented', racks],
      ['Space for devices', '48 units of 44.45 millimeters, about 2.1 meters', 'calculated', racks],
      ['Why so few', `Two servers already take up to ${tenth(SERVERS_PER_RACK * SERVER_KW)} kW, and all of it leaves as warm air`, 'calculated', server],
      ['NVIDIA’s figure', 'More than 25 kW for each rack. NVIDIA does not say what it counts besides the servers.', 'documented', racks],
      ['A different count', 'NVIDIA’s parts list has 38 racks for four rooms, fewer than this picture needs. We follow the picture.', 'documented', SOURCES.list],
      ['Fibers', 'Eight connections with 400 Gb/s for the GPUs of each server', 'documented', parts],
      ['Other cables', 'Two for Ethernet, two for the storage and one for the management port', 'documented', network],
      ['Our own choice', 'The depth of the rack, the way of the cables, the panels at the front and that the strips face the back', 'inferred'],
    ],
  }),
  server: (n) => ({
    title: `Server ${n} of ${SERVERS}`,
    text: 'A DGX H200. Everything that a technician takes out for service comes out at the back, except the fans and the drives. Here all trays stand open like steps.',
    facts: [
      ['Its trays', 'GPUs at the top, the motherboard in the middle and six power supplies at the bottom', 'documented', server],
      ['Memory on the GPUs', `${whole(serverGb('h200'))} GB`, 'documented', server],
      ['Size', '8 rack units: 36 cm high, 48 cm wide and 90 cm deep', 'documented', server],
      ['Weight', '130 kg', 'documented', server],
      ['Power', `Up to ${SERVER_KW} kW`, 'documented', server],
      ['With H100', `The same server exists with H100 and ${whole(serverGb('h100'))} GB`, 'documented', server],
      ['Not drawn', 'Covers, air guides and screws. The colors on the coolers only tell the chips apart.', 'inferred'],
    ],
  }),
  tray: (n) => TRAYS[PIECES[n - 1]],
  gpu: (n, at) => ({
    title: `GPU ${n} in server ${at}`,
    text: `An H200 computes as fast as an H100. What changed is the memory beside the chip: there is more of it, and it is faster. Both help when a model answers questions.`,
    facts: [
      ['Memory', `${CHIPS.h200.gb} GB with ${CHIPS.h200.speed} TB per second`, 'documented', h200],
      ['Memory of H100', `${CHIPS.h100.gb} GB with ${CHIPS.h100.speed} TB per second`, 'documented', SOURCES.h100],
      ['Computing', 'NVIDIA gives the same numbers for both chips', 'documented', SOURCES.h100],
      ['Its part of the model', `About ${whole(modelGb(8) / GPUS)} GB with one byte for each number`, 'calculated', llama],
      ['What is left for conversations', `About ${whole(CHIPS.h200.gb - modelGb(8) / GPUS)} GB. On H100 it is ${whole(CHIPS.h100.gb - modelGb(8) / GPUS)} GB.`, 'calculated'],
      ['The chip of H100', '80 billion transistors on 814 mm²', 'documented', hopper],
      ['Both do both jobs', 'H100 answers questions too, and H200 also trains models', 'documented', h200],
      ['The drawing', 'Shown without its cooler. The power parts around the chip are simplified.', 'inferred'],
    ],
  }),
}
export const pageOf = ({ kind, n }: Thing, at: number) => PAGES[kind](n, at)
/** The stops on the way and the places in the data center, as buttons. */
export const WAY_STOPS: { kind: ThingKind; name: string }[] = [
  { kind: 'trip', name: 'The whole trip' },
  { kind: 'phone', name: 'The phone' },
  { kind: 'tower', name: 'Cell tower' },
  { kind: 'carrier', name: 'Phone company' },
  { kind: 'exchange', name: 'Internet exchange' },
  { kind: 'edge', name: 'Front door' },
  { kind: 'fiber', name: 'Long fiber' },
  { kind: 'center', name: 'Data center' },
]
export const PLACES: { kind: ThingKind; name: string }[] = [
  { kind: 'room', name: 'The room' },
  { kind: 'network', name: 'Switches' },
  { kind: 'rack', name: 'One rack' },
  { kind: 'server', name: 'One server' },
  { kind: 'gpu', name: 'One GPU' },
]
