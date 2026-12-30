import { memo, type ReactNode } from 'react'
import { CPU_X, RAILS, SERVERS, SPINES, WIDTH, cable, cpuOf, leafX, placeOf, railX, type Layout, type Row, type Transfer } from './rack'
import { line, type Fault } from './traffic'

const MONO = 'IBM Plex Mono, monospace'
const DETOUR = { stroke: 'var(--red)', strokeWidth: 3 }

function Part({ x, y, w, h, text, size = 18, ...rest }: { x: number; y: number; w: number; h: number; text: ReactNode; size?: number; fill?: string; stroke?: string; strokeWidth?: number; strokeDasharray?: string }) {
  return (
    <>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="6" fill="var(--svg-chip)" stroke="var(--line-strong)" strokeWidth="1.4" {...rest} />
      <text x={x} y={y + size / 3} textAnchor="middle" fill="var(--text)" fontSize={size} fontFamily={MONO}>{text}</text>
    </>
  )
}

function Label({ y, children, strong, size = 16 }: { y: number; children: ReactNode; strong?: boolean; size?: number }) {
  return <text x="12" y={y + 5} fill={strong ? 'var(--text)' : 'var(--muted)'} fontSize={size} fontWeight={strong ? 600 : undefined}>{children}</text>
}

/** The PCIe links from a CPU to its four NICs. */
const cpuLinks = (row: Row, cpu: number) =>
  `M ${CPU_X} ${row.cpu[cpu]} H ${railX(cpu === 0 ? 3 : 7) - 8} ${RAILS.filter((rail) => cpuOf(rail) === cpu).map((rail) => `M ${railX(rail) - 8} ${row.cpu[cpu]} V ${row.nic}`).join(' ')}`

/** The two PCIe switches for storage. Each has four drives and one network card. */
const STORAGE = [
  { name: 'A', rail: 1 },
  { name: 'B', rail: 5 },
]
const controlX = railX(3)

/** The PCIe links from the CPUs to the PCIe switches A, B and C. They leave on the left. */
const switchLinks = ({ cpu, control, storage }: Row) => [
  `M ${CPU_X} ${cpu[0] - 4} H -20 V ${storage} H ${railX(1)}`,
  `M ${CPU_X} ${cpu[1]} H -13 V ${control + 28} H ${railX(5)} V ${storage}`,
  // A small bump where it crosses the link of CPU 1.
  `M ${CPU_X} ${cpu[0] + 4} H -6 V ${cpu[1] - 6} a 6 6 0 0 1 0 12 V ${control + 20} H ${controlX} V ${control}`,
]

/** What hangs on the PCIe switches: the four NVSwitch chips, the drives and the storage network cards. */
const switchParts = ({ chips, control, storage, drives }: Row) => [
  ...[0, 2, 4, 6].map((rail) => `M ${railX(rail)} ${chips} V ${control + (rail === 0 || rail === 6 ? 6 : -6)} H ${controlX}`),
  ...STORAGE.flatMap(({ rail }) => [`M ${railX(rail)} ${storage} H ${railX(rail + 2)}`, ...[-1, 0, 1, 2].map((step) => `M ${railX(rail)} ${storage} L ${railX(rail + step)} ${drives}`)]),
]

const hasDetour = (fault: Fault) => fault === 'cable' || fault === 'down'
const changesRails = (rail: number, fault: Fault) => hasDetour(fault) && (rail === 2 || rail === 3)

/** Every line, below the dots. */
const Wires = memo(function Wires({ layout, fault, colorTheWay }: { layout: Layout; fault: Fault; colorTheWay: boolean }) {
  // The color of a sender lies on top, so the red below has to be wider to stay visible.
  const red = colorTheWay ? { ...DETOUR, strokeWidth: 7 } : DETOUR
  const { full, left, rows, spine, leaf } = layout
  return (
    <>
      <g fill="none" stroke="var(--line-strong)" strokeWidth="1.4">
        {full ? (
          rows.map((row) => <rect key={row.top} x={3 - left} y={row.top} width={WIDTH + left - 6} height={layout.block} rx="12" />)
        ) : (
          <rect x="4" y={layout.frame} width={WIDTH - 8} height={layout.height - layout.frame - 4} rx="14" />
        )}
        {RAILS.map((rail) =>
          full ? (
            SPINES.map((x, index) => <path key={`${rail}-${x}`} d={`M ${leafX(rail)} ${leaf} L ${x} ${spine}`} strokeWidth="1" {...(changesRails(rail, fault) && index === 1 ? red : {})} />)
          ) : (
            <path key={rail} d={`M ${leafX(rail)} ${spine} V ${leaf}`} {...(changesRails(rail, fault) ? red : {})} />
          ),
        )}
        {SERVERS.flatMap((server) =>
          RAILS.map((nic) =>
            <path
              key={`${server}-${nic}`}
              d={`M ${line(cable(layout, server, nic, fault))}`}
              {...(server === 0 && fault === 'cable' && changesRails(nic, fault) ? red : {})}
              {...(server === 0 && nic === 3 && fault === 'down' ? { ...DETOUR, strokeDasharray: '6 4' } : {})}
            />
          ),
        )}
        {full
          ? rows.map((row, server) => (
              <g key={row.top}>
                {RAILS.map((rail) => (
                  <path key={rail} d={`M ${railX(rail)} ${row.nic} V ${row.gpu}`} {...(fault === 'slow' && server === 0 && rail === 3 ? { ...red, strokeWidth: colorTheWay ? 8 : 5 } : {})} />
                ))}
                <path d={`M ${CPU_X} ${row.cpu[0]} V ${row.cpu[1]}`} />
                {[0, 1].map((cpu) => (
                  <path key={cpu} strokeDasharray="5 3" d={cpuLinks(row, cpu)} />
                ))}
                {switchLinks(row).map((d) => (
                  <path key={d} strokeDasharray="5 3" d={d} />
                ))}
                {switchParts(row).map((d) => (
                  <path key={d} d={d} />
                ))}
              </g>
            ))
          : null}
        {fault === 'down' && !full ? <path strokeDasharray="5 3" d={cpuLinks(rows[0], 0)} /> : null}
      </g>

      <g fill="none" stroke="var(--nv)" strokeWidth="2.4">
        {rows.map((row) => (
          <path key={row.top} d={`M ${railX(0)} ${row.nvlink} H ${railX(7)} ${RAILS.map((rail) => `M ${railX(rail)} ${row.gpu} V ${row.nvlink}`).join(' ')} ${full ? [0, 2, 4, 6].map((rail) => `M ${railX(rail)} ${row.nvlink} V ${row.chips}`).join(' ') : ''}`} />
        ))}
      </g>

    </>
  )
})

type BoxProps = {
  layout: Layout
  fault: Fault
  followed: Transfer[]
  /** The time of the last arrival, 0 before the first one. Below 0 every GPU still has its own data. */
  arrival: number
}

/** Every box and label, above the dots. */
const Boxes = memo(function Boxes({ layout, fault, followed, arrival }: BoxProps) {
  const { full, rows, spine, leaf } = layout
  const detour = hasDetour(fault)
  const touched = (server: number, rail: number) =>
    followed.some((transfer) => transfer.late && transfer.rail === rail && (transfer.from === server || transfer.to === server))
  /** A GPU has the color of its own data before the step, and of the data that arrived after it. */
  const colorOf = (server: number, rail: number) => {
    const data = followed.find((transfer) => transfer.rail === rail && (arrival < 0 ? transfer.sent && transfer.from === server : transfer.to === server && transfer.seconds <= arrival))
    return data ? `color-mix(in srgb, var(--sender-${data.from + 1}) 45%, var(--svg-chip))` : 'var(--svg-chip)'
  }
  const faultFrame = { stroke: 'var(--red)', strokeWidth: 4, strokeDasharray: fault === 'dead' ? '4 4' : undefined }

  return (
    <>
      {full ? (
        <>
          <Label y={spine}>Spine</Label>
          {SPINES.map((x, index) => (
            <g key={x}>
              <Part x={x} y={spine} w={62} h={34} text={index + 1} {...(detour && index === 1 ? DETOUR : {})} />
            </g>
          ))}
        </>
      ) : (
        <Part x={276} y={spine} w={WIDTH - railX(0) + 5} h={34} text="Spine switches" {...(detour ? DETOUR : {})} />
      )}
      <Label y={leaf}>Leaf</Label>
      {RAILS.map((rail) => (
        <g key={rail}>
          <Part x={leafX(rail) + 0.5} y={leaf} w={43} h={36} text={rail} />
        </g>
      ))}
      {full ? null : <Label y={layout.height - 24}>One rack</Label>}
      {fault === 'down' && !full ? <Part x={CPU_X} y={rows[0].cpu[0]} w={54} h={20} text="CPU 0" size={15} /> : null}

      {rows.map((row, server) => (
        <g key={row.top}>
          {full ? (
            <>
              <Label y={row.top + 15} strong>Server {server + 1}</Label>
              <Label y={row.nic + 7}>NIC</Label>
              <Label y={row.gpu}>GPU</Label>
              <Label y={row.chips} size={14}>NVSwitch</Label>
              <Label y={row.control}>PCIe</Label>
              <Label y={row.storage + 13} size={15}>PCIe</Label>
              <Label y={row.drives + 2} size={15}>Drives</Label>
              {[0, 1].map((cpu) => (
                <g key={cpu}>
                  <Part x={CPU_X} y={row.cpu[cpu]} w={54} h={20} text={`CPU ${cpu}`} size={15} />
                </g>
              ))}
              {[0, 2, 4, 6].map((rail) => (
                <g key={rail}>
                  <Part x={railX(rail)} y={row.chips} w={26} h={22} text={rail / 2 + 1} size={16} stroke="var(--nv)" />
                </g>
              ))}
              <Part x={controlX} y={row.control} w={24} h={26} text="C" size={16} />
              {STORAGE.map(({ name, rail }) => (
                <g key={name}>
                  <Part x={railX(rail)} y={row.storage} w={24} h={24} text={name} size={16} />
                  <Part x={railX(rail + 2)} y={row.storage} w={24} h={24} text="S" size={16} />
                  {[-1, 0, 1, 2].map((step) => (
                    <g key={step}>
                      <Part x={railX(rail + step)} y={row.drives} w={24} h={20} text="D" size={14} />
                    </g>
                  ))}
                </g>
              ))}
            </>
          ) : (
            <Label y={row.gpu} strong>Server {server + 1}</Label>
          )}
          {RAILS.map((rail) => {
            const here = server === 0 && rail === 3
            const late = touched(server, rail) ? { stroke: 'var(--red)' } : {}
            // The slow link is a line in the full view. The simple view has only one box for it.
            const marked = here && (fault === 'dead' || (fault === 'slow' && !full)) ? faultFrame : {}
            return (
              <g key={rail}>
                {full ? <Part x={railX(rail)} y={row.nic} w={26} h={24} text={rail} size={16} {...marked} /> : null}
                <Part x={railX(rail)} y={row.gpu} w={26} h={full ? 28 : 32} text={rail} fill={colorOf(server, rail)} {...late} {...marked} />
              </g>
            )
          })}
        </g>
      ))}
      {full && fault === 'dead' ? (
        <g transform={`translate(${railX(3) - 8} ${rows[0].cpu[0] - 8})`}>
          <circle r="9" fill="var(--red)" />
          <path d="M-4 -4 l8 8 m0 -8 l-8 8" stroke="var(--svg-panel)" strokeWidth="2.6" />
        </g>
      ) : null}
    </>
  )
})

type Props = {
  layout: Layout
  fault: Fault
  title: string
  /** The transfers whose dots and way are drawn, and whether their way gets a color. */
  followed: Transfer[]
  colorTheWay: boolean
  now: number
  watch: (drawing: Element | null) => void
}

export function RackDrawing({ layout, fault, title, followed, colorTheWay, now, watch }: Props) {
  const waiting = now <= 0
  const isHere = (transfer: Transfer) => now >= transfer.seconds
  const arrival = waiting ? -1 : Math.max(0, ...followed.filter(isHere).map((transfer) => transfer.seconds))

  return (
    <svg ref={watch} viewBox={`${-layout.left} 0 ${WIDTH + layout.left} ${layout.height}`} role="img" aria-label={`Four servers in one rack, each with eight GPUs, connected to eight leaf switches. ${title}.`}>
      <Wires layout={layout} fault={fault} colorTheWay={colorTheWay} />

      {colorTheWay ? (
        <g fill="none" stroke={`var(--sender-${followed[0].from + 1})`} strokeWidth="2.4">
          {followed.flatMap((transfer) => transfer.legs.map((leg, index) => <path key={`${transfer.id}-${index}`} d={`M ${line(leg.points)}`} />))}
        </g>
      ) : null}

      {waiting
        ? null
        : followed.filter((transfer) => transfer.sent && !isHere(transfer)).map((transfer) => {
            const [x, y] = placeOf(transfer, now)
            return (
              <g key={transfer.id}>
                {transfer.late ? <circle cx={x} cy={y} r="11.5" fill="var(--svg-panel)" stroke="var(--red)" strokeWidth="2.4" /> : null}
                <circle cx={x} cy={y} r="8" fill={`var(--sender-${transfer.from + 1})`} stroke="var(--svg-panel)" strokeWidth="1" />
                <text x={x} y={y + 4.5} textAnchor="middle" fill={`var(--sender-ink-${transfer.from + 1})`} fontSize="13" fontWeight="700" fontFamily={MONO}>{transfer.from + 1}</text>
              </g>
            )
          })}

      <Boxes layout={layout} fault={fault} followed={followed} arrival={arrival} />
    </svg>
  )
}
