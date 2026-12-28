import { useRef, useState } from 'react'
import { fieldScenarios, scenarioGroups } from './scenarioData'

type Picks = { first: number; latest: number }

export function FieldScenarios() {
  const [index, setIndex] = useState(0)
  const [picks, setPicks] = useState<Record<string, Picks>>({})
  const heading = useRef<HTMLHeadingElement>(null)

  const scenario = fieldScenarios[index]
  const group = scenarioGroups.find((item) => item.id === scenario.group) ?? scenarioGroups[0]
  const picked = picks[scenario.id]
  const Figure = scenario.figure
  const answered = fieldScenarios.filter((item) => picks[item.id])
  const firstTime = answered.filter((item) => picks[item.id].first === item.right)

  function pick(choice: number) {
    setPicks((all) => ({
      ...all,
      [scenario.id]: { first: all[scenario.id]?.first ?? choice, latest: choice },
    }))
  }

  function open(next: number) {
    setIndex(next)
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'center' })
  }

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <p className="kicker">Field scenarios</p>
          <h2>Make the call before you pull a card</h2>
        </div>
      </div>
      <p className="muted">
        Each scenario has a trap that can blame the wrong part. Read what the tools show, pick an
        answer and see why. <strong>Watch</strong> means the server stays in the pool while you
        collect more data. <strong>Drain</strong> means it leaves the pool so a tech can check,
        reseat or swap parts.
      </p>

      <p className="scenario-label">Pick a group</p>
      <nav className="scenario-row" aria-label="Groups">
        {scenarioGroups.map((item) => {
          const done = item.scenarios.filter(({ id }) => picks[id]).length
          return (
            <button
              key={item.id}
              type="button"
              className={`scenario-group${item === group ? ' active' : ''}`}
              aria-current={item === group ? 'true' : undefined}
              aria-label={`${item.title}, ${done} of ${item.scenarios.length} answered`}
              onClick={() => setIndex(fieldScenarios.indexOf(item.scenarios[0]))}
            >
              {item.title}
              <span className="muted">
                {done}/{item.scenarios.length}
              </span>
            </button>
          )
        })}
      </nav>
      <p className="scenario-label">Pick a scenario</p>
      <nav className="scenario-row" aria-label={`Scenarios in ${group.title}`}>
        {group.scenarios.map((item) => {
          const result = picks[item.id]
          const right = result?.first === item.right
          return (
            <button
              key={item.id}
              type="button"
              className={`scenario-step${item === scenario ? ' active' : ''}`}
              aria-current={item === scenario ? 'step' : undefined}
              aria-label={result ? `${item.title}, ${right ? 'right first time' : 'answered'}` : undefined}
              onClick={() => open(fieldScenarios.indexOf(item))}
            >
              {item.title}
              {result ? <span aria-hidden="true">{right ? ' ✓' : ' ·'}</span> : null}
            </button>
          )
        })}
      </nav>
      <p className="muted" role="status">
        {answered.length === 0
          ? `${fieldScenarios.length} scenarios. Only your first pick counts.`
          : `Right first time: ${firstTime.length} of ${answered.length} answered.`}
      </p>

      <article className="card field-scenario">
        <p className="module-tag">
          {group.title}, {group.scenarios.indexOf(scenario) + 1} of {group.scenarios.length}
        </p>
        <h3 ref={heading} tabIndex={-1}>
          {scenario.title}
        </h3>
        <p>{scenario.setup}</p>
        {scenario.shown ? (
          <>
            <p className="viz-hint">Swipe sideways to see the full output.</p>
            <pre className="learn-log" tabIndex={0} aria-label="What the tools show">
              {scenario.shown}
            </pre>
          </>
        ) : null}

        <h4 id="scenario-question">{scenario.question}</h4>
        <div className="scenario-choices" role="group" aria-labelledby="scenario-question">
          {scenario.choices.map((choice, position) => {
            const shown = picked?.latest === position
            const tone = shown ? (position === scenario.right ? ' is-right' : ' is-wrong') : ''
            return (
              <button
                key={choice.text}
                type="button"
                className={`scenario-choice${tone}`}
                aria-pressed={shown}
                onClick={() => pick(position)}
              >
                {choice.text}
              </button>
            )
          })}
        </div>

        <div aria-live="polite">
          {picked ? (
            <div className="scenario-answer">
              <p>
                <strong>{picked.latest === scenario.right ? 'Right.' : 'That is the trap.'}</strong>{' '}
                {scenario.choices[picked.latest].reply}
              </p>
              {scenario.after ? <pre className="learn-log">{scenario.after}</pre> : null}
              <h4>The right call</h4>
              <p>{scenario.call}</p>
              {Figure ? <Figure /> : null}
              {scenario.steps ? (
                <>
                  <h4>{scenario.stepsTitle ?? 'After the drain'}</h4>
                  <ol className="list">
                    {scenario.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </>
              ) : null}
              <ul className="scenario-proof">
                {scenario.proof.map((item) => (
                  <li key={item.text}>
                    <span className={`evidence-label is-${item.label}`}>{item.label}</span> {item.text}{' '}
                    {item.url ? <a href={item.url}>{item.source}</a> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="toolbar">
          <button
            type="button"
            className="btn"
            disabled={index === 0}
            onClick={() => open(index - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={index === fieldScenarios.length - 1}
            onClick={() => open(index + 1)}
          >
            Next scenario
          </button>
        </div>
      </article>
      <p className="muted">
        <span className="evidence-label is-synthetic">synthetic</span> The servers and their output
        are made up. The output follows the format each tool prints.
      </p>
    </section>
  )
}
