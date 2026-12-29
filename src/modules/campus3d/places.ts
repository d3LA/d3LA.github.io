// The text for every place in Explore.
import type { Fact } from '../hall3d/utilities'
import {
  ACRES,
  ACRES_OF_SOLAR,
  CAMPUS_GPUS,
  CAMPUS_RACKS,
  GPUS_PER_SITE,
  RACKS_PER_SITE,
  SITES,
  TURBINES,
  thingName,
  type Thing,
  type ThingKind,
} from './layout'
import { TO_HUB } from './journeys'
import { ACRES_PER_MW, BETWEEN_GBPS, CAMPUS_MW, GAS_MW, INSIDE_GBPS, SITE_MW, SITE_PBPS, SOLAR_MW, gridAmps, megawatts, tenth, travelTime, whole } from './numbers'
import { SOURCES } from './sources'

export type Page = { title: string; text: string; facts: Fact[] }
const { dsx, meta, metaNetwork, crusoe, tribune, gridStatus, superfactory, solar, turbine, reactor } = SOURCES

const PAGES: Record<ThingKind, (n: number) => Omit<Page, 'title'> & { title?: string }> = {
  campus: () => ({
    title: `One campus with ${whole(CAMPUS_GPUS)} GPUs`,
    text: 'Four copies of the site from the data center page share one grid connection and one network. A corridor for the fibers runs through the middle. Power comes in from the north.',
    facts: [
      ['GPUs', `${SITES} × ${whole(GPUS_PER_SITE)} = ${whole(CAMPUS_GPUS)}, in ${whole(CAMPUS_RACKS)} racks`, 'calculated', dsx],
      ['Power', `${SITES} × ${tenth(SITE_MW)} = ${megawatts(CAMPUS_MW)}, about one nuclear reactor`, 'calculated', reactor],
      ['Four data centers', 'Our choice, so the campus comes to about one gigawatt', 'inferred'],
      ['Land', `About ${whole(ACRES)} acres in this model`, 'inferred'],
      ['A real one', 'The Stargate campus in Abilene has 1,100 acres', 'documented', tribune],
      ['Its buildings', 'Eight, with about 4 million square feet and 1.2 GW', 'documented', crusoe],
    ],
  }),
  site: (n) => ({
    text: `This is the site from the data center page with its roof on. It has its own substation, batteries, cooling plants and network core. ${n === 4 ? 'The journeys on this page start here.' : 'All four are built the same way.'}`,
    facts: [
      ['GPUs', `${whole(RACKS_PER_SITE)} racks × 72 = ${whole(GPUS_PER_SITE)}`, 'documented', dsx],
      ['Power', `${megawatts(SITE_MW)} with its cooling`, 'calculated', dsx],
      ['Out to the campus', `${tenth(SITE_PBPS)} petabits per second at Meta’s usual ratio`, 'calculated', metaNetwork],
      ['On its own', 'Each data center can stop without taking the others down', 'inferred'],
    ],
  }),
  hub: () => ({
    text: 'Fibers from all four data centers end at switches in this building. They let any GPU on the campus talk to any other one. Meta calls this layer Backend Aggregation.',
    facts: [
      ['For each GPU', `About ${BETWEEN_GBPS} of its ${INSIDE_GBPS} gigabits per second fit through at the same time`, 'calculated', metaNetwork],
      ['Switches', 'Large ones with deep buffers, because data on long fibers takes time to stop', 'documented', metaNetwork],
      ['Two hubs', 'Our choice. The second one stands 840 m away.', 'inferred'],
      ['To the next campus', 'Meta’s hubs also join buildings that are 2 to more than 100 km apart', 'documented', meta],
    ],
  }),
  duct: () => ({
    text: 'Fibers from every data center run underground to the hubs. Each data center has two routes that leave its building on different sides.',
    facts: [
      ['Longest way to a hub', `About ${whole(TO_HUB)} m from data center 4, or ${travelTime(TO_HUB)} for light`, 'calculated'],
      ['Separate paths', 'NVIDIA asks for this for the carrier fibers of a site', 'documented', dsx],
      ['How much fiber', 'Meta counts millions of miles of fiber strand in its cluster', 'documented', meta],
      ['The routes', 'Our choice', 'inferred'],
    ],
  }),
  substation: () => ({
    text: 'Two lines arrive at 500,000 volts. Four groups of transformers lower it to 230,000 volts, and one line leaves for each data center.',
    facts: [
      ['Load', `${megawatts(CAMPUS_MW)}, or ${gridAmps(CAMPUS_MW)} A at 500 kV`, 'calculated', dsx],
      ['500 to 230 kV', 'As at Meta’s campus in Louisiana', 'documented', gridStatus],
      ['Other campuses', 'Abilene connects at 345 kV', 'documented', gridStatus],
      ['Number of lines and transformers', 'Our choice', 'inferred'],
    ],
  }),
  gas: () => ({
    text: 'Ten gas turbines stand in two rows. Air goes in through the filter house on top, and the exhaust leaves through the stack at the end.',
    facts: [
      ['Power', `${TURBINES} turbines with ${megawatts(GAS_MW)}, as at Stargate in Abilene`, 'documented', tribune],
      ['Share of the campus', `${Math.round((GAS_MW / CAMPUS_MW) * 100)} percent at full load`, 'calculated', tribune],
      ['Start', 'Five minutes, and they can do it without the grid', 'documented', turbine],
      ['Use', 'The developer in Abilene says its turbines are for backup power only', 'documented', tribune],
      ['Exhaust', 'The turbines and diesel generators in Abilene are allowed to emit more than 1.6 million tons of greenhouse gases a year', 'documented', tribune],
      ['Without one', 'Microsoft’s site in Atlanta relies on the grid alone', 'documented', superfactory],
    ],
  }),
  solar: () => ({
    text: 'Rows of panels cover the land in the northwest. The field looks large, and it feeds only a small part of the campus.',
    facts: [
      ['Size', `About ${ACRES_OF_SOLAR} acres in this model`, 'inferred'],
      ['Land for each megawatt', 'About 8 acres, counted at plants in the United States', 'documented', solar],
      ['Power', `About ${SOLAR_MW} MW at noon, less than 1 percent of the campus`, 'calculated', solar],
      ['For the whole campus', `It would take ${Math.round((CAMPUS_MW * ACRES_PER_MW) / 640)} square miles of panels, and they would only reach that power in full sun`, 'calculated', solar],
      ['A real plan', 'The Abilene campus lists solar and large batteries beside its grid connection', 'documented', crusoe],
    ],
  }),
  gate: () => ({
    text: 'Trucks with racks and the people who work here come in at the gate in the south. One of the two carrier fibers follows the same road.',
    facts: [
      ['Two carrier fibers', 'One comes in here and one from the west', 'inferred', dsx],
      ['Racks to deliver', `${whole(CAMPUS_RACKS)} for the whole campus, without the network`, 'calculated', dsx],
    ],
  }),
}

export const PLACES: { thing: Thing; name: string }[] = [
  { thing: { kind: 'campus', n: 1 }, name: 'Whole campus' },
  { thing: { kind: 'site', n: 4 }, name: 'Data center' },
  { thing: { kind: 'hub', n: 1 }, name: 'Network hub' },
  { thing: { kind: 'duct', n: 1 }, name: 'Fiber corridor' },
  { thing: { kind: 'substation', n: 1 }, name: 'Substation' },
  { thing: { kind: 'gas', n: 1 }, name: 'Gas power plant' },
  { thing: { kind: 'solar', n: 1 }, name: 'Solar field' },
  { thing: { kind: 'gate', n: 1 }, name: 'Main gate' },
]

export function pageOf(thing: Thing): Page {
  return { title: thingName(thing), ...PAGES[thing.kind](thing.n) }
}
