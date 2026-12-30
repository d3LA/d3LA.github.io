// Five stories: one question from a phone to the GPUs and back, what fills the memory, many people at once,
// the power of the building and the air that cools it.
import type { Source } from '../hall3d/sources'
import type { Evidence } from '../rack3d/facts'
import { GPUS, SERVERS } from './layout'
import { AIR_MS, AIR_PER_KW, BUILDING_MW, CHAT, HALL_KW, SERVER_AIR, SERVER_KW, UNIT_KW, UPS_KVA, LAYERS, LINES, WAYS, glassMs, MLPERF, PARAMETERS, TOGETHER, conversations, freeGb, modelGb, notesGb, serverGb, tenth, whole } from './numbers'
import { SOURCES } from './sources'
import type { Journey } from './state'

/** The number on the drawing, which changes while the light moves. */
export type Count = { from: number; to: number; what: string }
export type SceneName =
  | 'ask' | 'tower' | 'carrier' | 'exchange' | 'edge' | 'fiber' | 'gate' | 'door' | 'inside' | 'read' | 'first' | 'write' | 'home' | 'answer'
  | 'load' | 'notes' | 'grow' | 'full' | 'blocks' | 'reuse'
  | 'one' | 'batch' | 'join' | 'stall' | 'split'
  | 'grid' | 'gear' | 'battery' | 'outage' | 'bus' | 'strips'
  | 'blow' | 'under' | 'aisle' | 'through' | 'warm' | 'roof'
export type Step = {
  scene: SceneName
  title: string
  text: string
  note: string
  evidence: Evidence
  source?: Source
  count?: Count
}
const { llama, speed, mlperf, splitwise, vllm, orca, sarathi, mooncake, dynamo, vertiv, electrical, airUnit } = SOURCES
/** Kilometers from the front door to the data center, and the milliseconds on the way. */
const KM = WAYS[1].km
const NEAR = LINES['4g'].ms
const FAR = Math.round(glassMs(KM))
const onTheWay = 'Milliseconds on the way'

/** One conversation of the MLPerf test, with its answer. */
export const TALK_TOKENS = MLPERF.question + MLPERF.answer
export const TALKS = conversations('h200', 8, TALK_TOKENS)
const OUR_MB = Math.round(notesGb(CHAT.question) * 1000)

export const JOURNEYS: Record<Journey, { name: string; intro: string; steps: Step[] }> = {
  question: {
    name: 'One question',
    intro: 'One question from a phone in a city to eight GPUs on the other side of the country and back. Between the two lie a tower, a phone company, an exchange and thousands of kilometers of glass.',
    steps: [
      {
        scene: 'ask',
        title: 'A question leaves the phone',
        text: `For the model a text is a row of tokens, which are short pieces of words. Many people add earlier messages or a document. Our question has ${whole(CHAT.question)} tokens. The one on the screen is shorter, so it can be read.`,
        note: `In a chat service at Microsoft, half of the questions had more than ${whole(CHAT.question)} tokens.`,
        evidence: 'documented',
        source: splitwise,
        count: { from: 0, to: CHAT.question, what: 'Tokens in the question' },
      },
      {
        scene: 'tower',
        title: 'Through the air to a tower',
        text: `The phone turns the question into radio waves. An antenna on a roof nearby catches them, and a cable takes the question on from there. On 4G this hop takes less than ${AIR_MS} milliseconds.`,
        note: 'At home the same question starts over Wi-Fi and the line of the internet provider. The way after that is similar.',
        evidence: 'documented',
        source: SOURCES.mobile,
        count: { from: 0, to: AIR_MS, what: onTheWay },
      },
      {
        scene: 'carrier',
        title: 'The phone company lets it out',
        text: 'All its phones reach the internet through a gateway. It gives a phone its address, which many phones often share. A directory called DNS tells the phone which address belongs to the service.',
        note: 'One carrier expects 40 to 50 milliseconds between the tower and the gateway on 4G.',
        evidence: 'documented',
        source: SOURCES.mobile,
        count: { from: AIR_MS, to: NEAR, what: onTheWay },
      },
      {
        scene: 'exchange',
        title: 'Where the networks meet',
        text: 'The internet is made of many networks that pass on each other’s traffic. At an internet exchange they connect in one building. The phone company hands the question to the network of the service here.',
        note: 'Networks that meet directly save detours, so the data arrives sooner. We found no number for the time inside the building.',
        evidence: 'documented',
        source: SOURCES.exchange,
      },
      {
        scene: 'edge',
        title: 'The front door is close by',
        text: 'Large services keep small sites in many cities. The first computers of the service wait here. They end the encrypted connection of the phone, fend off attacks and send the question on over another encrypted connection, which is already open.',
        note: 'Before the first word can leave, the phone and the service greet each other, usually in two round trips. A front door nearby keeps them short.',
        evidence: 'documented',
        source: SOURCES.tls,
      },
      {
        scene: 'fiber',
        title: 'Across the country in glass',
        text: `Light carries the question now. Our data center is as far away as San Francisco is from New York, ${whole(KM)} kilometers. Light in glass needs ${FAR} milliseconds for that. The distance is our example, and the land in the drawing is much too short.`,
        note: `In reality ${Math.floor(KM / 100)} to ${Math.floor(KM / 80)} huts would stand along such a line, one every 80 to 100 kilometers, and make the light stronger.`,
        evidence: 'calculated',
        source: SOURCES.amplifiers,
        count: { from: NEAR, to: NEAR + FAR, what: onTheWay },
      },
      {
        scene: 'gate',
        title: 'Into the data center',
        text: 'The fiber comes out of the ground in a room of its own and ends at a panel. A router takes the question in, and a load balancer spreads the questions of all people over many machines.',
        note: 'Google describes load balancers like this one. The rest of this entrance is our own drawing, and other services build theirs differently.',
        evidence: 'inferred',
        source: SOURCES.balancer,
      },
      {
        scene: 'door',
        title: 'One of 32 servers gets it',
        text: `Over the corridor the question reaches our hall. In the first block every one of the ${SERVERS} servers holds the whole model, so each of them could answer. A program called the router picks one. NVIDIA does not say where it runs, so we put it on a management server.`,
        note: 'NVIDIA’s router turns the text into tokens first and prefers a server that still has notes from the same conversation.',
        evidence: 'documented',
        source: dynamo,
        count: { from: SERVERS, to: 1, what: 'Servers to choose from' },
      },
      {
        scene: 'inside',
        title: 'A processor prepares it',
        text: 'The question arrives at a network card. A processor puts it in line with the other questions and hands its tokens to the GPUs.',
        note: 'This is the usual way. The documents do not describe it for this server.',
        evidence: 'inferred',
      },
      {
        scene: 'read',
        title: 'The GPUs read it all at once',
        text: `All ${whole(CHAT.question)} tokens go through the ${LAYERS} layers of the model together. The ${GPUS} GPUs split every layer and put their shares together over NVLink. The limit here is how fast they compute.`,
        note: 'Engineers call this part prefill.',
        evidence: 'documented',
        source: splitwise,
        count: { from: 0, to: LAYERS, what: 'Layers done' },
      },
      {
        scene: 'first',
        title: 'The first piece of the answer',
        text: 'After the last layer the model picks the first token of its answer and sends it off. Until now the person has only seen that something is happening.',
        note: `The time until here is called time to first token. The MLPerf test for this model allows ${MLPERF.first} seconds, and 99 of 100 questions have to make it.`,
        evidence: 'documented',
        source: mlperf,
        count: { from: 0, to: 1, what: 'Tokens written' },
      },
      {
        scene: 'write',
        title: 'Then one token at a time',
        text: `For every next token the GPUs go through all ${LAYERS} layers again and fetch the whole model from their memory, ${whole(modelGb(8))} GB each time. The limit is now the speed of the memory. Here H200 is 1.4 times as fast as H100.`,
        note: 'Microsoft measured both parts: reading depends on computing power, and writing depends on the memory. Engineers call the second part decode.',
        evidence: 'documented',
        source: splitwise,
        count: { from: 1, to: CHAT.answer, what: 'Tokens written' },
      },
      {
        scene: 'home',
        title: 'Every token travels home',
        text: 'The server sends each new piece of text right away, as a small message on the open connection. All of them cross the country, pass the front door and the phone company and reach the phone through the air.',
        note: 'The way back is often another one, because every network picks the next step by itself. Researchers found different paths for more than 60 percent of the pairs they compared.',
        evidence: 'documented',
        source: SOURCES.paths,
        count: { from: 0, to: NEAR + FAR, what: onTheWay },
      },
      {
        scene: 'answer',
        title: 'The person reads along',
        text: `The text grows word by word. The distance delays the first word, and the others follow at the pace of the GPUs. In the same chat service, half of the answers had more than ${CHAT.answer} tokens.`,
        note: `NVIDIA measured ${TOGETHER.one} tokens per second for one user on eight H200 with this model.`,
        evidence: 'documented',
        source: speed,
      },
    ],
  },
  memory: {
    name: 'The memory',
    intro: `A server with eight H200 has ${whole(serverGb('h200'))} GB of memory on its GPUs. Each column stands for the ${whole(serverGb('h200') / GPUS)} GB of one GPU.`,
    steps: [
      {
        scene: 'load',
        title: 'The model moves in',
        text: `The server copies the model from its drives into the memory of the GPUs. With one byte for each of its ${PARAMETERS} billion numbers it takes ${whole(modelGb(8))} GB, about ${whole(modelGb(8) / GPUS)} GB on every GPU.`,
        note: `With two bytes for each number it is ${whole(modelGb(16))} GB, more than the ${whole(serverGb('h100'))} GB of eight H100. Meta then used two servers for one copy.`,
        evidence: 'documented',
        source: llama,
        count: { from: 0, to: modelGb(8), what: 'Gigabytes for the model' },
      },
      {
        scene: 'notes',
        title: 'Every question leaves notes',
        text: 'While the GPUs read, they keep short lists of numbers for every token in every layer. These notes are the KV cache. Thanks to them the model reads each token only once.',
        note: 'One token takes about half a megabyte. We worked this out from the size of the model, with two bytes for each number.',
        evidence: 'calculated',
        source: llama,
        count: { from: 0, to: OUR_MB, what: 'Megabytes for our question' },
      },
      {
        scene: 'grow',
        title: 'The notes pile up',
        text: `Next to the model ${whole(freeGb('h200', 8))} GB are free. A long question with its answer, ${whole(TALK_TOKENS)} tokens as in the MLPerf test, needs ${tenth(notesGb(TALK_TOKENS))} GB. So ${TALKS} of these conversations fit at the same time.`,
        note: 'A real server keeps some memory for its calculations, so fewer fit.',
        evidence: 'calculated',
        source: mlperf,
        count: { from: 0, to: TALKS, what: 'Conversations' },
      },
      {
        scene: 'full',
        title: 'The memory is full',
        text: 'All answers grow with every step, and at some point nothing is free. The server then pauses the newest conversations, so the older ones can finish.',
        note: 'Their notes move to the memory of the processors, or the GPUs work them out again later. The person sees an answer that stops for a while.',
        evidence: 'documented',
        source: vllm,
      },
      {
        scene: 'blocks',
        title: 'Reserved and never used',
        text: 'Older programs kept room for the longest possible answer. Only 20 to 38 percent of that room held real notes. The faded tiles show the waste. Newer programs hand out small blocks when they are needed.',
        note: 'The authors of vLLM measured this, and with the blocks the same GPUs handled 2 to 4 times as many questions.',
        evidence: 'documented',
        source: vllm,
      },
      {
        scene: 'reuse',
        title: 'Notes that help twice',
        text: 'Many questions begin with the same text, such as the same document or the same instructions. If the server keeps those notes, it can skip this part of the reading.',
        note: 'This makes the choice of the server matter: the best one is often the one that already has the notes.',
        evidence: 'documented',
        source: mooncake,
      },
    ],
  },
  crowd: {
    name: 'Many at once',
    intro: 'Why one server answers many people in the same moment, and what they notice of each other.',
    steps: [
      {
        scene: 'one',
        title: 'One person cannot fill a server',
        text: `The GPUs fetch the whole model from memory for every token, and most of their computing power waits. With a single user, eight H200 write ${TOGETHER.one} tokens per second.`,
        note: 'NVIDIA measured this with 2,048 tokens in the question and 128 in the answer.',
        evidence: 'documented',
        source: speed,
        count: { from: 0, to: TOGETHER.one, what: 'Tokens per second' },
      },
      {
        scene: 'batch',
        title: 'Together they get nine times more',
        text: `Once the model is on its way through the GPUs, it can write the next token for many conversations in the same step. Such a group is called a batch. Each person gets the tokens more slowly, and the total is much larger.`,
        note: `In the same test with as many conversations as fit into the memory, the server reached ${TOGETHER.many} tokens per second.`,
        evidence: 'documented',
        source: speed,
        count: { from: TOGETHER.one, to: TOGETHER.many, what: 'Tokens per second' },
      },
      {
        scene: 'join',
        title: 'Come and go at every step',
        text: 'Some answers end after a few words and others go on for pages. After every step the finished ones leave and new questions join, so nobody waits for the longest answer.',
        note: 'Orca introduced this in 2022 and reached up to 36.9 times the throughput of the older way.',
        evidence: 'documented',
        source: orca,
      },
      {
        scene: 'stall',
        title: 'A long question stops the others',
        text: 'Reading a long question keeps the GPUs busy for a while. All the people who are already getting an answer see it stop in the middle.',
        note: 'Sarathi-Serve cuts the question into pieces and reads one piece in every step, so the answers go on.',
        evidence: 'documented',
        source: sarathi,
      },
      {
        scene: 'split',
        title: 'Read here and write there',
        text: 'Some operators go further. One group of servers only reads and another one only writes. Here the back row reads and the front row writes. Which servers do what is our own choice.',
        note: 'After the reading, the notes move over the InfiniBand network to the server that writes.',
        evidence: 'documented',
        source: splitwise,
      },
    ],
  },
  power: {
    name: 'The power',
    intro: 'From the cable of the power company to the six plugs of one server, and what happens when that cable goes dead.',
    steps: [
      {
        scene: 'grid',
        title: 'It arrives at thousands of volts',
        text: `A higher voltage keeps the cables thin. Behind the building, transformers bring it down to a voltage that the machines inside can use. Our four halls need up to ${tenth(BUILDING_MW)} megawatts for them, and the cooling comes on top.`,
        note: `NVIDIA’s table adds up to ${whole(HALL_KW)} kW for a hall with 127 servers, their switches and an example of storage. We took it four times.`,
        evidence: 'calculated',
        source: SOURCES.facility,
        count: { from: 0, to: BUILDING_MW * 1000, what: 'Kilowatts for machines' },
      },
      {
        scene: 'gear',
        title: 'Three separate ways to the hall',
        text: 'Each hall has three power lines, A, B and C, with a room for each of them. In the switchgear a breaker cuts off its own branch when something goes wrong there, so the rest keeps running.',
        note: 'Vertiv’s plan shows one main switchboard before the three lines split. We drew one for each line, which costs more.',
        evidence: 'inferred',
        source: vertiv,
      },
      {
        scene: 'battery',
        title: 'Batteries stand in between',
        text: `The power passes a UPS on its way to the servers. When the voltage outside drops, its batteries carry on at once. Each block has three of them, one on every line, with ${UPS_KVA} kVA each.`,
        note: 'Batteries only bridge the time until the generators run. In a design by Schneider Electric for newer racks with liquid cooling they last five minutes at full load.',
        evidence: 'documented',
        source: SOURCES.backup,
        count: { from: 0, to: 5, what: 'Minutes from batteries' },
      },
      {
        scene: 'outage',
        title: 'Engines for the long outage',
        text: 'If the cable stays dead, diesel engines in the yard start and take over. NVIDIA wants a UPS and a generator behind every line. How many engines there are and how large they are is our own choice.',
        note: 'One US standard for emergency systems asks for power within ten seconds. It does not apply to every data center.',
        evidence: 'documented',
        source: SOURCES.engines,
        count: { from: 0, to: 10, what: 'Seconds in that standard' },
      },
      {
        scene: 'bus',
        title: 'Rails above the racks',
        text: 'In the hall the power runs in busways, which are long metal rails in a case. Over every rack a box taps each of the three rails, and a cable leads down into the rack.',
        note: 'Three rails for each block, three boxes for each rack and 180 kVA for each rail come from Vertiv’s design.',
        evidence: 'documented',
        source: vertiv,
        count: { from: 0, to: SERVERS * SERVER_KW, what: 'Kilowatts for 32 servers' },
      },
      {
        scene: 'strips',
        title: 'Six plugs for one server',
        text: `Each rail feeds one of the three power strips in the rack, and each strip feeds two of the six power supplies. A server needs four of them, so one whole line can fail. At full speed it takes up to ${SERVER_KW} kW.`,
        note: 'With only two lines one failure would leave three supplies, and the server would shut down. This is why NVIDIA asks for three.',
        evidence: 'documented',
        source: electrical,
        count: { from: 0, to: SERVER_KW * 1000, what: 'Watts for one server' },
      },
    ],
  },
  air: {
    name: 'The air',
    intro: 'Almost all the power of a server turns into heat. This is how air carries it away and where it ends up.',
    steps: [
      {
        scene: 'blow',
        title: 'Cold air starts at the wall',
        text: 'Along both walls of the hall stand twelve air units, three for each block of servers. They take in warm air at the top, clean it, cool it and press it under the floor with fans.',
        note: `One unit takes away ${UNIT_KW} kW when the air comes back at 35 °C and it is 35 °C outside.`,
        evidence: 'documented',
        source: airUnit,
        count: { from: 0, to: UNIT_KW, what: 'Kilowatts for one unit' },
      },
      {
        scene: 'under',
        title: 'Under the floor to the racks',
        text: 'The floor stands on posts, and the space below it is one large channel for cold air. It can leave only through tiles with holes, and those lie in front of the racks.',
        note: 'We drew 80 centimeters of space. The maker of the air units asks for at least 61.',
        evidence: 'documented',
        source: airUnit,
      },
      {
        scene: 'aisle',
        title: 'A closed aisle',
        text: 'Both rows turn their fronts to the same aisle. Clear panels close it at the top and doors close it at the ends, so the cold air stays in front of the servers.',
        note: 'NVIDIA recommends 18 to 27 °C for the air that the servers take in and allows up to 30 °C.',
        evidence: 'documented',
        source: SOURCES.facility,
        count: { from: 0, to: 27, what: '°C recommended at most' },
      },
      {
        scene: 'through',
        title: 'Through the server',
        text: `Fans pull the air out of the aisle and push it over the GPUs. At 80 percent of their speed they move about ${whole(SERVER_AIR)} cubic meters every minute. We took the golden cover off here to show them.`,
        note: `The hall has to supply more than the fans take: NVIDIA asks for ${tenth(AIR_PER_KW)} cubic meters per minute for each kilowatt, about ${whole(SERVER_KW * AIR_PER_KW)} for this server.`,
        evidence: 'calculated',
        source: SOURCES.facility,
        count: { from: 0, to: SERVER_AIR, what: 'Cubic meters a minute' },
      },
      {
        scene: 'warm',
        title: 'Warm air comes out at the back',
        text: 'The air leaves the servers about 14 to 17 degrees warmer. It rises, flows over the racks and reaches the top of the air units again.',
        note: 'NVIDIA gives 25 to 30 °F for this step. The way of the warm air through the hall is our own drawing.',
        evidence: 'documented',
        source: SOURCES.rooms,
        count: { from: 0, to: 17, what: 'Degrees warmer, at most' },
      },
      {
        scene: 'roof',
        title: 'The heat goes out over the roof',
        text: `Inside the air unit a refrigerant takes the heat. Four pipes join each unit with two condensers outside, where fans blow the heat into the open air. For our hall that is about ${whole(HALL_KW)} kW from the machines, and the power of the compressors on top.`,
        note: 'When it is cold outside, a pump can move the refrigerant and the compressors rest. Condensers on the roof are our own choice.',
        evidence: 'documented',
        source: airUnit,
        count: { from: 0, to: HALL_KW, what: 'Kilowatts from machines' },
      },
    ],
  },
}
