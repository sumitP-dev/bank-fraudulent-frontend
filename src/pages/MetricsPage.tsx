import { useCallback } from 'react'
import { api } from '../api.ts'
import { count, money, plural, ruleName, shortMoney } from '../format.ts'
import { Card, ErrorNote } from '../ui.tsx'
import { useLoad } from '../useLoad.ts'

const percent = (part: number, whole: number) => (whole ? `${((100 * part) / whole).toFixed(1)}%` : '–')

export default function MetricsPage() {
  const load = useCallback((signal: AbortSignal) => api.metrics(signal), [])
  const { data, error, stale, reload } = useLoad(load)
  const title = (
    <div className="title">
      <h1>Metrics</h1>
      <button type="button" onClick={reload}>
        Refresh
      </button>
    </div>
  )
  if (!data) {
    return (
      <>
        {title}
        {error ? <ErrorNote>{error}</ErrorNote> : <p role="status">Loading metrics…</p>}
      </>
    )
  }

  const { decisions, alerts } = data
  const transfers = decisions.ALLOW + decisions.STEP_UP + decisions.HOLD
  const reviewed = alerts.BLOCKED + alerts.RELEASED
  const rules = Object.entries(data.rules_fired).sort((a, b) => b[1] - a[1])
  return (
    <div className={stale ? 'stale' : undefined} aria-busy={stale}>
      {title}
      <ErrorNote>{error}</ErrorNote>
      <p className="muted">All transfers since the system was started.</p>
      <div className="tiles">
        <Tile label="Open alerts" value={count(alerts.OPEN)} note={`${count(reviewed)} reviewed`} />
        <Tile
          label="Money blocked"
          value={shortMoney(data.blocked_amount_paise)}
          note={`${money(data.blocked_amount_paise)} in ${plural(alerts.BLOCKED, 'transfer')}`}
        />
        <Tile
          label="Reviewed alerts that were blocked"
          value={data.alert_precision === null ? '–' : `${(100 * data.alert_precision).toFixed(1)}%`}
          note={
            reviewed ? `${count(alerts.BLOCKED)} blocked, ${count(alerts.RELEASED)} released` : 'Nothing reviewed yet'
          }
        />
      </div>
      <Card title="Decisions" note={`${plural(transfers, 'transfer')} checked.`}>
        <Bars
          heading="Decision"
          rows={[
            ['Allowed', decisions.ALLOW],
            ['Verification asked', decisions.STEP_UP],
            ['Held', decisions.HOLD],
          ]}
          detail={(value) => `${percent(value, transfers)} of transfers`}
        />
      </Card>
      <Card title="Rules fired" note="One transfer can fire several rules.">
        {rules.length ? (
          <Bars
            heading="Rule"
            rows={rules.map(([rule, value]) => [ruleName(rule), value])}
            detail={(value) => `on ${percent(value, transfers)} of transfers`}
          />
        ) : (
          <p>No rule has fired yet.</p>
        )}
      </Card>
      <p className="muted">
        Missed fraud cannot be counted here, because nobody reports it to this system. The backend&apos;s offline report
        measures it on simulated data.
      </p>
    </div>
  )
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="card tile">
      <div className="muted">{label}</div>
      <div className="tile-value">{value}</div>
      <div className="muted">{note}</div>
    </div>
  )
}

interface BarsProps {
  heading: string
  rows: [name: string, value: number][]
  detail: (value: number) => string
}

/** A bar chart that is also a table, so every number can be read without seeing the bars. */
function Bars({ heading, rows, detail }: BarsProps) {
  const highest = Math.max(1, ...rows.map(([, value]) => value))
  return (
    <table className="bars">
      <thead className="hidden">
        <tr>
          <th>{heading}</th>
          <th>Transfers</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name} tabIndex={0}>
            <th scope="row">{name}</th>
            <td>
              <div className="bar-line">
                {value > 0 && <span className="bar" style={{ width: `${(85 * value) / highest}%` }} />}
                <span>{count(value)}</span>
                <span className="tooltip">
                  <strong>{count(value)}</strong> {detail(value)}
                </span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
