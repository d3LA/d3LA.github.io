// The scales under the journeys.
import type { LadderScale } from '../rack3d/Ladder'
import { LONGEST_LINK } from '../center3d/paths'
import { TO_HUB, type Rung, type Scale } from './journeys'
import { travelTime, whole } from './numbers'

const distance = (id: Rung, name: string, value: number) => ({
  id,
  name,
  value,
  text: `${value < 10_000 ? `${whole(value)} m` : `${whole(value / 1000)} km`}, ${travelTime(value)}`,
})

export const LADDERS: Record<Scale, LadderScale> = {
  distance: {
    title: 'How far the data travels',
    isLog: true,
    lines: [100, 1000, 10_000, 100_000].map((value) => ({ value, text: value < 1000 ? `${value} m` : `${value / 1000} km` })),
    rungs: [
      distance('inside', 'Longest link in a data center', LONGEST_LINK),
      distance('duct', 'Data center to hub', TO_HUB),
      distance('near', 'Meta, shortest link', 2000),
      { ...distance('far', 'Meta, longest links', 100_000), text: `over 100 km, ${travelTime(100_000).replace('.0', '')}` },
    ] satisfies { id: Rung }[] as LadderScale['rungs'],
    foot: 'Each line is ten times farther. The time is for light in fiber, without the switches. The first two lengths come from this model and the others from Meta’s links between buildings.',
  },
  voltage: {
    title: 'Voltage on the way to the chip',
    isLog: true,
    lines: [1, 100, 10_000, 1_000_000].map((value) => ({ value, text: value === 1_000_000 ? '1,000,000 V' : whole(value) })),
    rungs: [
      { id: 'grid', name: 'Grid', value: 500_000, text: '500,000 V' },
      { id: 'site', name: 'Lines on the campus', value: 230_000, text: '230,000 V' },
      { id: 'yard', name: 'Data center and its halls', value: 34_500, text: '34,500 V' },
      { id: 'hall', name: 'Busways over the racks', value: 480, text: '480 V' },
      { id: 'chip', name: 'Chip', value: 1, text: 'about 1 V' },
    ] satisfies { id: Rung; [key: string]: unknown }[] as LadderScale['rungs'],
    foot: 'Each line is 100 times more. The last value is typical for chips and is not from the documents of the campus.',
  },
}
