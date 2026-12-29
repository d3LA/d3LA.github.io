import { Ladder, type LadderScale } from '../rack3d/Ladder'
import { SPEEDS, type Level } from './journeys'

const SCALE: LadderScale = {
  title: 'Speed for one GPU, one way',
  isLog: true,
  lines: [
    { value: 10, text: '10' },
    { value: 100, text: '100' },
    { value: 1000, text: '1,000' },
    { value: 10000, text: '10,000 GB/s' },
  ],
  rungs: SPEEDS.map(({ level, name, gigabytes, text }) => ({ id: level, name, value: gigabytes, text })),
  foot: 'Each line on the scale is ten times faster than the one before it.',
}

/** How fast one GPU can send at each level, on a scale where each line is ten times the last. */
export function SpeedLadder({ level }: { level: Level | null }) {
  return <Ladder scale={SCALE} now={level} />
}
