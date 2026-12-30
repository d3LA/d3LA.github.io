// How power reaches the racks and how air carries the heat away. Both follow Meta’s own descriptions.
import type { JourneyPage } from '../journeys'
import { ALL_RACKS, RACKS_IN_BUILDING, RACKS_PER_COPY } from '../layout'
import { FULL_MW, RACK_KW, ROW_KW, RUN_MW, tenth, whole } from '../numbers'
import { SOURCES } from '../sources'
import { BOARD_KW, BUILDING_MW, PANEL_KW, ROWS_PER_BOARD } from './layout'

const { building, cooling, power, summit, platform } = SOURCES

export const POWER_WAY: JourneyPage = {
  name: 'The power',
  intro: 'From the lines of the power company to the copper bar of one rack. The parts come from a paper about Meta’s data centers from 2016. Meta has not published the plan of the training building.',
  steps: [
    {
      scene: 'grid',
      title: 'The lines end at a substation',
      text: 'High voltage keeps the losses on a long way small. A substation on the campus lowers it, and cables in the ground bring the power to each building.',
      note: `The paper gives ${BUILDING_MW} megawatts for one data center.`,
      evidence: 'documented',
      source: building,
      count: { from: 0, to: BUILDING_MW, what: 'Megawatts for a building' },
    },
    {
      scene: 'boards',
      title: 'Switchboards behind the hall',
      text: `A transformer lowers the voltage again. Then the power reaches a main switchboard, a row of steel cabinets with large breakers. A breaker is a switch that cuts the power when too much flows. We drew four for each hall.`,
      note: `Meta names up to four for each hall with ${tenth(BOARD_KW / 1000)} megawatts each.`,
      evidence: 'documented',
      source: building,
      count: { from: 0, to: BOARD_KW, what: 'Kilowatts for each' },
    },
    {
      scene: 'engine',
      title: 'A generator for every board',
      text: 'When the line from outside goes dead, engines in the yard start and feed the boards. Each board has its own, so one broken engine never takes down the whole hall.',
      note: 'The paper gives every main switchboard a standby generator of its own.',
      evidence: 'documented',
      source: building,
    },
    {
      scene: 'panels',
      title: 'Smaller boards share it out',
      text: `Behind each main switchboard stand four smaller ones. Cables lead from them over the racks to the end of every row. Here one main switchboard feeds ${ROWS_PER_BOARD} rows.`,
      note: `A smaller board can carry 1.25 megawatts. Four of them could take twice what their main switchboard gives, because they are never all full at the same time.`,
      evidence: 'documented',
      source: building,
    },
    {
      scene: 'panel',
      title: 'One panel for one copy',
      text: `The panel at the end of a row holds the breakers for its ${RACKS_PER_COPY} racks. In our plan these are exactly the racks of one copy of the model.`,
      note: `${RACKS_PER_COPY} racks × ${tenth(RACK_KW)} kW = ${tenth(ROW_KW)} kW, and Meta’s panel is made for ${PANEL_KW}. The match is our own calculation. It leaves out the switches.`,
      evidence: 'calculated',
      source: building,
      count: { from: 0, to: Math.round(ROW_KW), what: 'Kilowatts for one row' },
    },
    {
      scene: 'bar',
      title: 'A copper bar feeds the servers',
      text: 'In the rack, power shelves turn the power into about 51 volts of direct current. A copper bar at the back passes it to both servers and to the switch.',
      note: 'One shelf holds six power supplies and gives 15 kilowatts, even when one of the six fails.',
      evidence: 'documented',
      source: power,
      count: { from: 0, to: 51, what: 'Volts on the bar' },
    },
    {
      scene: 'gap',
      title: 'Batteries fill the gap',
      text: 'An engine needs some time to start. Until then the batteries in every rack keep the servers running, and nobody notices the change.',
      note: 'Meta gives about four minutes for the batteries of this kind of rack.',
      evidence: 'documented',
      source: summit,
      count: { from: 0, to: 4, what: 'Minutes from batteries' },
    },
    {
      scene: 'limit',
      title: 'More racks than power',
      text: `Our job alone fits into the ${BUILDING_MW} megawatts of a building. If every rack in the building worked at its limit, that would no longer be enough. Meta connects more machines than the power can carry, on purpose. A program watches the load and slows servers down before a breaker opens.`,
      note: `${whole(ALL_RACKS)} racks × ${tenth(RACK_KW)} kW = ${tenth(RUN_MW)} MW for our job. All ${whole(RACKS_IN_BUILDING)} racks would need ${tenth(FULL_MW)} MW.`,
      evidence: 'calculated',
      source: building,
      count: { from: 0, to: Math.round(FULL_MW), what: 'Megawatts at the limit' },
    },
  ],
}

export const AIR_WAY: JourneyPage = {
  name: 'The air',
  intro: 'Almost all the power of a server turns into heat. Meta cools with air from outside, on a floor of its own above the halls. We cut the building open to show it.',
  steps: [
    {
      scene: 'fresh',
      title: 'The building breathes in',
      text: 'The floor above the halls has no computers. Slats in its outer wall open and let air in from outside. We lifted the roof to look inside.',
      note: 'Meta describes two floors: one for the servers and one above it for the air.',
      evidence: 'documented',
      source: cooling,
    },
    {
      scene: 'filter',
      title: 'Filters hold back the dust',
      text: 'The air passes a wall of filters. On cold days some warm air from the servers is mixed in before them, so the halls do not get too cold.',
      note: 'The air for the servers should have between 18 and 30 °C.',
      evidence: 'documented',
      source: cooling,
      count: { from: 0, to: 30, what: '°C at most' },
    },
    {
      scene: 'wet',
      title: 'Water cools it on hot days',
      text: 'Behind the filters, nozzles fill the air with fine mist. The water turns into vapor and takes heat with it, the way sweat cools your skin.',
      note: 'The air that goes down to the servers may have between 13 and 80 percent humidity.',
      evidence: 'documented',
      source: cooling,
      count: { from: 0, to: 80, what: 'Percent humidity at most' },
    },
    {
      scene: 'down',
      title: 'Fans press it down',
      text: 'A wall of fans pushes the air through openings in the floor. It falls into the cold aisles in front of the racks, so the hall needs no hollow floor.',
      note: 'The order of slats, filters, mist, fans and openings comes from Meta. The sizes are our own drawing.',
      evidence: 'inferred',
      source: cooling,
    },
    {
      scene: 'through',
      title: 'Through the servers',
      text: 'The fans of every server pull the cold air over the GPUs. Behind the racks it comes out warm, in an aisle that is closed with doors and panels. So warm and cold air do not mix in the hall.',
      note: `One row gives off up to ${whole(ROW_KW)} kilowatts of heat, as much as it takes in power.`,
      evidence: 'calculated',
      source: platform,
      count: { from: 0, to: Math.round(ROW_KW), what: 'Kilowatts of heat from a row' },
    },
    {
      scene: 'out',
      title: 'The warm air leaves',
      text: 'It rises through closed channels, and fans at the side of the building blow it out. When it is cold outside, the red channels bring a part of it back to the slats.',
      note: 'Meta had no time to change the cooling for its first clusters with 24,000 GPUs, so they stayed with air.',
      evidence: 'documented',
      source: SOURCES.scale,
    },
  ],
}
