// The text for the campus, the building and the rooms around the racks.
import type { Page } from '../places'
import { ALL_RACKS, RACKS_IN_BUILDING, RACKS_PER_COPY, type Area } from '../layout'
import { FULL_MW, HALL_MW, RACK_KW, ROW_KW, RUN_MW, tenth, whole } from '../numbers'
import { SOURCES } from '../sources'
import { BOARDS, BOARD_KW, BUILDINGS, BUILDING_MW, HALLS, PANEL_KW, ROWS_PER_HALL, SIZE } from './layout'

const { llama, building, cooling, scale, clusters, evolution, store, fabric, summit, platform } = SOURCES
const RACKS_PER_HALL = ROWS_PER_HALL * RACKS_PER_COPY
/** One pod has 192 racks. Full switches join them, so any two GPUs talk at full speed. */
const POD_RACKS = 192

export const AREA_PAGES: Record<Area, Page> = {
  campus: {
    title: 'The campus',
    text: 'The model needs more than its GPUs. The building beside them keeps the text and the saved states, a substation brings the power and fiber leads to the rest of the world.',
    facts: [
      ['Buildings of one kind', 'Meta names five or more on a site', 'documented', evolution],
      ['Power for its cluster with 24,000 GPUs', 'All that a building has', 'documented', evolution],
      ['Storage and GPUs', 'In the same region, so the way stays short', 'documented', store],
      ['Text and saved states', 'We gave them a building of their own', 'inferred'],
      ['Where everything stands', `Our own drawing of ${BUILDINGS.length} buildings. Meta publishes no map.`, 'inferred'],
    ],
  },
  building: {
    title: 'The training building',
    text: 'A data center has two floors here. The servers stand below in four halls. The floor above only moves air. Power comes in at the back of each wing and people come in at the front.',
    facts: [
      ['Halls', `${HALLS}, as in Meta’s paper of 2016. Meta calls them suites.`, 'inferred', building],
      ['Floor for the air', 'It lies above the servers', 'documented', cooling],
      ['GPUs in one building', '24,000, in eight pods. A pod is a group of 192 racks whose GPUs all reach each other at full speed.', 'documented', llama],
      ['Racks here', `${HALLS} halls × ${RACKS_PER_HALL} = ${whole(RACKS_IN_BUILDING)}`, 'calculated', llama],
      ['Size of such buildings', '300,000 to 500,000 square feet, which is about 28,000 to 46,000 square meters', 'documented', SOURCES.frontier],
      ['Size of the drawing', `${whole(SIZE.long)} × ${whole(SIZE.deep)} meters in the shape of an H. Its two floors have about ${whole(Math.round(SIZE.area / 1000) * 1000)} square meters, a little less than the real ones.`, 'inferred'],
      ['Mixed sources', 'The halls come from a paper of 2016 and the GPUs from 2024. That they stood together is our assumption.', 'inferred'],
      ['No public floor plan', 'We drew the shape and the place of every room ourselves, from the parts that Meta describes', 'inferred'],
    ],
  },
  hall: {
    title: 'Hall 1',
    text: `${RACKS_PER_HALL} racks stand in ${ROWS_PER_HALL} rows. Two rows turn their backs to each other, and the closed aisle between them catches the warm air. Every row holds one copy of the model.`,
    facts: [
      ['A pod', `${POD_RACKS} racks with 3,072 GPUs, which all reach each other at full speed`, 'documented', llama],
      ['Pods in one hall', 'Two. That eight pods share four equal halls is our own choice.', 'inferred'],
      ['Power at the limit', `${RACKS_PER_HALL} racks × ${tenth(RACK_KW)} kW = ${tenth(HALL_MW)} MW`, 'calculated', platform],
      ['No raised floor', 'The cold air falls from above, so the hall needs none', 'inferred', cooling],
      ['What is missing', 'Meta moved helpers such as the readers of the text out of the hall to fit in more GPUs', 'documented', scale],
      ['The order of the rows', 'Our own drawing', 'inferred'],
    ],
  },
  storage: {
    title: 'The storage building',
    text: 'It keeps the cleaned text, the checkpoints and the finished model. Beside the racks with drives stand ordinary servers, which clean the text and hand it out.',
    facts: [
      ['Meta’s storage', '240 petabytes on 7,500 servers with flash drives', 'documented', llama],
      ['Speed', '2 TB per second all the time, 7 TB per second for a short while', 'documented', llama],
      ['Saved by each GPU', 'Between 1 MB and 4 GB', 'documented', llama],
      ['Software', 'Tectonic, Meta’s own file system for data centers', 'documented', clusters],
      ['Its own building', 'Our own choice, like the number of racks. A real one shares its place with other work.', 'inferred'],
    ],
  },
  network: {
    title: 'The network rooms',
    text: 'The switch at the top of a rack is only the first step. A room between the halls joins the racks to pods, and the core in the middle joins all pods of the building.',
    facts: [
      ['First level', 'A switch in every rack', 'documented', llama],
      ['Second level', `Joins ${POD_RACKS} racks to a pod at full speed`, 'documented', llama],
      ['Third level', 'Joins the eight pods. It carries one seventh of what all GPUs could send at once.', 'documented', llama],
      ['So the job', 'Keeps most of its talk inside a server or a pod', 'documented', llama],
      ['A core in the middle', 'Meta describes such rooms for its other data centers', 'documented', fabric],
      ['The second network', 'Text and checkpoints use one of their own. It is not drawn.', 'documented', SOURCES.network],
      ['Places and numbers of switches', 'Our own drawing', 'inferred'],
    ],
  },
  power: {
    title: 'The power rooms',
    text: 'Behind each hall stand four main switchboards, large steel cabinets with breakers, which cut the power when too much flows. Each has its own transformer and its own generator outside. Smaller boards share the power out to panels at the end of the rows.',
    facts: [
      ['For one data center', `${BUILDING_MW} MW`, 'documented', building],
      ['Main switchboards', `Up to ${BOARDS} for a hall, ${tenth(BOARD_KW / 1000)} MW each`, 'documented', building],
      ['Panel at a row', `${PANEL_KW} kW. Our eight racks need up to ${tenth(ROW_KW)} kW.`, 'calculated', building],
      [`Our ${whole(ALL_RACKS)} racks`, `Up to ${tenth(RUN_MW)} MW`, 'calculated', platform],
      ['A full building', `${whole(RACKS_IN_BUILDING)} racks would need up to ${tenth(FULL_MW)} MW`, 'calculated', platform],
      ['Batteries', 'In every rack, for about four minutes', 'documented', summit],
      ['Mixed sources', 'The boards come from a paper of 2016 and the racks from 2023. That they stood together is our assumption.', 'inferred'],
    ],
  },
  air: {
    title: 'The cooling floor',
    text: 'Air from outside passes slats, filters and a chamber with fine mist. A wall of fans then presses it through openings down into the hall. Warm air comes back up in channels of its own.',
    facts: [
      ['Air for the servers', '18 to 30 °C with 13 to 80 percent humidity', 'documented', cooling],
      ['On cold days', 'Warm air from the servers is mixed in', 'documented', cooling],
      ['On hot days', 'Mist cools the air', 'documented', cooling],
      ['Air for this cluster', 'Meta had no time to change the cooling and stayed with air', 'documented', scale],
      ['Sizes and channels', 'Our own drawing. Only hall 1 shows its cooling floor.', 'inferred'],
    ],
  },
  people: {
    title: 'Rooms for people and deliveries',
    text: 'Finished racks arrive by truck at the dock. People pass gates at the entrance, and in the operations room somebody watches power, air and machines day and night.',
    facts: [
      ['What Meta builds', 'One part with offices, security and meeting rooms for several halls', 'documented', SOURCES.offices],
      ['The rooms here', 'Our own drawing', 'inferred'],
    ],
  },
}
