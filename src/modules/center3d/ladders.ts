// The scales under the journeys and beside the cooling slider.
import type { LadderScale } from '../rack3d/Ladder'
import { OUR_WAY, type Rung, type Scale } from './journeys'
import { COOLANT_LIMIT, COOLANT_OUT, coolantAt, travelTime } from './numbers'
import { LONGEST_LINK, lengthOf, rackToLeaf } from './paths'
import { HERO, HERO_RACK } from './state'

const TO_LEAF = Math.round(lengthOf(rackToLeaf(HERO, HERO_RACK, 3)))
const distance = (id: Rung, name: string, value: number) => ({
  id,
  name,
  value,
  text: `${value} m, ${travelTime(value)}`,
})

export const LADDERS: Record<Scale, LadderScale> = {
  distance: {
    title: 'How far the data travels',
    isLog: true,
    lines: [1, 10, 100, 1000].map((value) => ({ value, text: value === 1000 ? '1,000 m' : String(value) })),
    rungs: [
      distance('rack', 'Across one rack', 2),
      distance('unit', 'Rack to leaf switch', TO_LEAF),
      distance('way', 'Our unit to the spine', OUR_WAY),
      distance('longest', 'Longest link here', LONGEST_LINK),
      distance('limit', 'NVIDIA’s limit', 500),
    ] satisfies { id: Rung }[] as LadderScale['rungs'],
    foot: 'Each line is ten times farther. The time is for light in fiber or a signal in copper, without the switches. Lengths come from this model.',
  },
  voltage: {
    title: 'Voltage on the way to the chip',
    isLog: true,
    lines: [
      { value: 1, text: '1' },
      { value: 10, text: '10' },
      { value: 100, text: '100' },
      { value: 1000, text: '1,000' },
      { value: 10000, text: '10,000' },
      { value: 1000000, text: '1,000,000 V' },
    ],
    rungs: [
      { id: 'grid', name: 'Grid', value: 230000, text: '230,000 V' },
      { id: 'yard', name: 'Site and hall loops', value: 34500, text: '34,500 V' },
      { id: 'hall', name: 'Busways over the racks', value: 480, text: '480 V' },
      { id: 'bar', name: 'Bar in the rack', value: 50, text: 'about 50 V' },
      { id: 'chip', name: 'Chip', value: 1, text: 'about 1 V' },
    ] satisfies { id: Rung; [key: string]: unknown }[] as LadderScale['rungs'],
    foot: 'Each line is ten times more. The last value is typical for chips and is not from the site’s documents.',
  },
  temperature: {
    title: 'Temperature of the loop',
    isLog: false,
    lines: [0, 20, 40, 60].map((value) => ({ value, text: value === 60 ? '60 °C' : String(value) })),
    rungs: [
      { id: 'out', name: 'Liquid leaving the racks', value: COOLANT_OUT, text: `about ${COOLANT_OUT} °C` },
      { id: 'in', name: 'Liquid entering the racks', value: COOLANT_LIMIT, text: `${COOLANT_LIMIT} °C` },
      { id: 'tub', name: 'Hot tub', value: 40, text: 'about 40 °C' },
      { id: 'day', name: 'Air on a warm day', value: 30, text: '30 °C' },
    ],
    foot: 'Heat moves by itself from warm to cold. As long as the air is cooler than the water, fans are enough.',
  },
}

/** The temperatures for the weather that the visitor has set. */
export const weatherScale = (outdoor: number): LadderScale => ({
  title: 'What the weather does',
  isLog: false,
  lines: [-20, 0, 20, 40, 60].map((value) => ({ value, text: value === 60 ? '60 °C' : String(value) })),
  rungs: [
    { id: 'limit', name: 'The racks accept', value: COOLANT_LIMIT, text: `up to ${COOLANT_LIMIT} °C` },
    { id: 'coolant', name: 'Coolant without chillers', value: coolantAt(outdoor), text: `${coolantAt(outdoor)} °C` },
    { id: 'air', name: 'Air outside', value: outdoor, text: `${outdoor} °C` },
  ],
  foot: 'When the middle dot passes the upper one, the chillers have to help.',
})
