import type { Kind, Mark } from './locate'

const COLUMN = 90
const BANK = COLUMN * 4
const PAD = 12
const ROW = { cpu: [0, 32], nic: [50, 34], switch: [100, 30], gpu: [148, 56] } as const
const BANK_HEIGHT = 204
const GAP = 22

type Box = { x: number; y: number; width: number; height: number }

type Props = {
  marks: Record<string, Mark>
  cards: Record<number, string>
  picked: Kind | null
  onPick: (kind: Kind) => void
  narrow: boolean
  label: string
}

function Part({ box, kind, text, mark, picked, onPick }: {
  box: Box
  kind: Kind
  text: string
  mark?: Mark
  picked: boolean
  onPick: (kind: Kind) => void
}) {
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const word = mark?.word
  const gone = kind === 'nic' && word !== undefined
  return (
    <g
      className={`ff-part is-${kind}${mark ? ` is-${mark.tone}` : ''}${gone ? ' is-gone' : ''}${picked ? ' is-picked' : ''}`}
      onClick={() => onPick(kind)}
    >
      <rect x={box.x} y={box.y} width={box.width} height={box.height} rx="8" />
      {word && !gone ? (
        <>
          <text x={x} y={y - 4}>{text}</text>
          <text className="ff-word" x={x} y={y + 14}>{word}</text>
        </>
      ) : (
        <text x={x} y={y + 5}>{gone ? word : text}</text>
      )}
      {mark?.order ? (
        <g className="ff-badge">
          <circle cx={box.x + box.width + 1} cy={box.y - 3} r="10" />
          <text x={box.x + box.width + 1} y={box.y + 2}>{mark.order}</text>
        </g>
      ) : null}
    </g>
  )
}

/** How the parts of one server are wired. On a phone the two halves stand above each other. */
export function ServerMap({ marks, cards, picked, onPick, narrow, label }: Props) {
  const width = narrow ? BANK : BANK * 2 + GAP
  const middle = BANK_HEIGHT + GAP
  const bankTop = narrow ? middle + 38 + GAP : 0
  const bottom = (narrow ? bankTop + BANK_HEIGHT : middle + 38) + GAP + 6
  const height = bottom + 42

  const place = (gpu: number, row: keyof typeof ROW, from = 0, size = 1): Box => {
    const second = gpu > 3
    const flip = second && narrow
    const [top, tall] = ROW[row]
    return {
      x: (second && !narrow ? BANK + GAP : 0) + (gpu % 4) * COLUMN + 4 + (COLUMN - 8) * from,
      y: flip ? bankTop + BANK_HEIGHT - top - tall : top,
      width: (COLUMN - 8) * size,
      height: tall,
    }
  }
  /** A line between two rows, at a share of the column. */
  const wire = (gpu: number, a: keyof typeof ROW | 'nvswitch', b: keyof typeof ROW, at: number, name?: string) => {
    const near = place(gpu, b)
    const far = a === 'nvswitch' ? { y: middle, height: 38 } : place(gpu, a)
    const [upper, lower] = far.y < near.y ? [far, near] : [near, far]
    const x = near.x + near.width * at
    const mark = name ? marks[`${name}-${gpu}`] : undefined
    return (
      <line
        key={`${a}-${b}-${gpu}`}
        className={`ff-wire${name === 'nvlink' ? ' is-nvlink' : ''}${mark ? ` is-${mark.tone}` : ''}`}
        x1={x}
        x2={x}
        y1={upper.y + upper.height}
        y2={lower.y}
      />
    )
  }
  const gpus = [0, 1, 2, 3, 4, 5, 6, 7]
  const part = (id: string, kind: Kind, text: string, box: Box) => (
    <Part key={id} box={box} kind={kind} text={text} mark={marks[id]} picked={picked === kind} onPick={onPick} />
  )
  const cpu = (id: 0 | 1): Box => ({ ...place(id * 4, 'cpu'), width: BANK - 8 })
  const [cpu0, cpu1] = [cpu(0), cpu(1)]

  return (
    <svg
      className="ff-map"
      viewBox={`${-PAD} ${-PAD} ${width + PAD * 2} ${height + PAD * 2}`}
      role="img"
      aria-label={label}
    >
      {narrow ? (
        <polyline
          className="ff-wire"
          points={`${cpu0.x + cpu0.width},16 ${BANK + 6},16 ${BANK + 6},${cpu1.y + 16} ${cpu1.x + cpu1.width},${cpu1.y + 16}`}
        />
      ) : (
        <line className="ff-wire" x1={cpu0.x + cpu0.width} x2={cpu1.x} y1="16" y2="16" />
      )}
      {gpus.map((gpu) => wire(gpu, 'cpu', 'switch', 0.86))}
      {gpus.map((gpu) => wire(gpu, 'nic', 'switch', 0.35, 'pcie'))}
      {gpus.map((gpu) => wire(gpu, 'switch', 'gpu', 0.5))}
      {gpus.map((gpu) => wire(gpu, 'nvswitch', 'gpu', 0.5, 'nvlink'))}

      {part('cpu-0', 'cpu', 'CPU 0', cpu0)}
      {part('cpu-1', 'cpu', 'CPU 1', cpu1)}
      {gpus.map((gpu) => part(`nic-${gpu}`, 'nic', cards[gpu] ?? `NIC ${gpu}`, place(gpu, 'nic', 0, 0.7)))}
      {gpus.map((gpu) => part(`switch-${gpu}`, 'switch', 'PCIe switch', place(gpu, 'switch')))}
      {gpus.map((gpu) => part(`gpu-${gpu}`, 'gpu', `GPU ${gpu}`, place(gpu, 'gpu')))}
      {part('nvswitch', 'nvswitch', '4 NVSwitch chips', { x: 4, y: middle, width: width - 8, height: 38 })}
      {part('power', 'power', 'Power supplies', { x: 4, y: bottom, width: width / 2 - 12, height: 42 })}
      {part('cooling', 'cooling', 'Fans and air flow', { x: width / 2 + 8, y: bottom, width: width / 2 - 12, height: 42 })}
    </svg>
  )
}
