import { useState } from 'react'
import { useDrawingClock } from './useDrawingClock'

type Kind = 'run' | 'slow' | 'retry' | 'stop' | 'again'
type Block = { kind: Kind; width: number }
type Job = { name: string; fault: number; blocks: Block[]; text: string }

const repeat = (kind: Kind, count: number, width: number): Block[] => Array.from({ length: count }, () => ({ kind, width }))
const STATE: Record<Kind, string> = { run: 'Running', slow: 'Running slower', retry: 'Retrying', stop: 'Stopped', again: 'Restarting' }
const INSIDE: Partial<Record<Kind, string>> = { retry: '~30 s', stop: 'stopped', again: 'restart' }

const JOBS: Job[] = [
  {
    name: 'Training across servers',
    fault: 30,
    blocks: [...repeat('run', 6, 5), { kind: 'retry', width: 20 }, { kind: 'stop', width: 17 }, { kind: 'again', width: 15 }, ...repeat('slow', 2, 9)],
    text: 'NCCL, the library that moves data between GPUs, retries a network transfer for about 30 seconds. Server 1 itself may notice the fault sooner. Then the run fails or hangs. It usually starts again from its last checkpoint, and it runs slower while the network link is still down.',
  },
  {
    name: 'Inference across servers',
    fault: 30,
    blocks: [...repeat('run', 6, 5), { kind: 'retry', width: 20 }, { kind: 'stop', width: 50 }],
    text: 'Requests that need this link fail in the same way. They stay stopped until the service starts again without NIC 3 or moves to another server.',
  },
  {
    name: 'Training or inference inside one server',
    fault: 30,
    blocks: repeat('run', 20, 5),
    text: 'It keeps running, because these GPUs talk to each other over NVLink. It still suffers if its data comes in through NIC 3.',
  },
  {
    name: 'A new job, the network link is already down',
    fault: 0,
    blocks: repeat('slow', 10, 10),
    text: 'It can start without an error and run slower. Check that every NIC has an active link before a server goes back to the pool.',
  },
  {
    name: 'Training across servers, the PCIe link to GPU 3 is slow',
    fault: 30,
    blocks: [...repeat('run', 6, 5), ...repeat('slow', 7, 10)],
    text: 'Nothing stops. Every GPU waits for the slowest one, so the whole job slows down.',
  },
  {
    name: 'Any job that uses GPU 3, the PCIe link to the CPU dies',
    fault: 30,
    blocks: [...repeat('run', 6, 5), { kind: 'stop', width: 30 }, { kind: 'again', width: 15 }, ...repeat('run', 5, 5)],
    text: 'GPU 3 is lost, so even a job inside one server stops. It can start again on a healthy server.',
  },
]

export function JobTimelines() {
  const [clock, setClock] = useState(0)
  const { watch, moving, still, play } = useDrawingClock((seconds) => setClock((old) => (old > 125 ? 0 : old + seconds * 11)))
  const now = still ? 100 : Math.min(clock, 100)

  return (
    <article className="card traffic-block">
      <div className="job-head">
        <h3>If the network link of NIC 3 goes down, which jobs stop?</h3>
        <button type="button" className="btn" aria-label={`${moving ? 'Pause' : 'Play'} the timelines`} onClick={() => play(!moving)}>
          {moving ? 'Pause' : 'Play'}
        </button>
      </div>
      <p className="muted">Each block is one step of work. A wider block is a slower step. The red line is the moment of the problem. The last two jobs have a PCIe problem instead.</p>
      <ul className="job-list" ref={watch}>
        {JOBS.map((job) => {
          let start = 0
          let state: Kind = job.blocks[0].kind
          const blocks = job.blocks.map((block) => {
            const from = start
            start += block.width
            const on = from <= now
            if (on) state = block.kind
            return { ...block, from, on }
          })
          return (
            <li key={job.name}>
              <div className="job-title">
                <strong>{job.name}</strong>
                <span className={`job-state is-${state}`}>{STATE[state]}</span>
              </div>
              <div className="job-track" aria-hidden="true">
                {blocks.map((block) => (
                  <i key={block.from} className={`is-${block.kind}${block.on ? ' is-on' : ''}`} style={{ width: `${block.width}%` }}>
                    {INSIDE[block.kind]}
                  </i>
                ))}
                <b className="job-fault" style={{ left: `${job.fault}%` }} />
                <b className="job-now" style={{ left: `${now}%` }} />
              </div>
              <p className="muted">{job.text}</p>
            </li>
          )
        })}
      </ul>
      <p className="muted">
        <span className="evidence-label is-inferred">inferred</span> What each job does is our conclusion, and the
        widths are not to scale. Only the 30 seconds are a documented default of NCCL.
      </p>
    </article>
  )
}
