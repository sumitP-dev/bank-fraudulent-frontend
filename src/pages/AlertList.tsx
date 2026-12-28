import { useCallback } from 'react'
import { api } from '../api.ts'
import { money, ruleName, time } from '../format.ts'
import { go } from '../route.ts'
import { ErrorNote, Pager, SeverityBadge, StatusBadge } from '../ui.tsx'
import { useLoad } from '../useLoad.ts'

const SIZE = 25
const STATUSES = { OPEN: 'Open', BLOCKED: 'Blocked', RELEASED: 'Released', ALL: 'All' }
const ACTIONS = { ALL: 'All', HOLD: 'Held', STEP_UP: 'Verification asked' }

/** The filters are in the address, so going back from an alert keeps them. */
export default function AlertList({ query }: { query: URLSearchParams }) {
  const status = pick(query.get('status'), STATUSES, 'OPEN')
  const action = pick(query.get('action'), ACTIONS, 'ALL')
  const account = query.get('account') ?? ''
  const offset = Math.max(0, Math.trunc(Number(query.get('offset'))) || 0)

  const load = useCallback(
    (signal: AbortSignal) => {
      const search = new URLSearchParams({ limit: String(SIZE), offset: String(offset) })
      if (status !== 'ALL') search.set('status', status)
      if (action !== 'ALL') search.set('action', action)
      if (account) search.set('account_id', account)
      return api.alerts(search, signal)
    },
    [status, action, account, offset],
  )
  const { data, error, stale, reload } = useLoad(load)

  function show(changes: Record<string, string>) {
    go(`/alerts?${new URLSearchParams({ status, action, account, offset: '0', ...changes })}`)
  }

  return (
    <>
      <h1>Alerts</h1>
      <div className="filters">
        <Choice label="Status" value={status} options={STATUSES} onChange={(value) => show({ status: value })} />
        <Choice label="Decision" value={action} options={ACTIONS} onChange={(value) => show({ action: value })} />
        <form
          key={account}
          onSubmit={(event) => {
            event.preventDefault()
            show({ account: String(new FormData(event.currentTarget).get('account')).trim() })
          }}
        >
          <label>
            Account
            <input name="account" type="search" defaultValue={account} placeholder="Full account ID" maxLength={64} />
          </label>
        </form>
        <button type="button" onClick={reload}>
          Refresh
        </button>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <p role="status">Loading alerts…</p>}
      {data && (
        <div className={stale ? 'stale' : undefined} aria-busy={stale}>
          {data.items.length === 0 ? (
            <p className="card">No alerts match these filters.</p>
          ) : (
            <div className="card scroll">
              <table>
                <thead>
                  <tr>
                    <th>Severity</th>
                    <th>Status</th>
                    <th className="number">Amount</th>
                    <th>Why</th>
                    <th>Account</th>
                    <th>Created</th>
                    <th>
                      <span className="hidden">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((alert) => (
                    <tr key={alert.id}>
                      <td>
                        <SeverityBadge value={alert.severity} />
                      </td>
                      <td>
                        <StatusBadge value={alert.status} />
                      </td>
                      <td className="number">{money(alert.amount_paise)}</td>
                      <td>{alert.rules.map(ruleName).join(', ')}</td>
                      <td>
                        <code title={alert.account_id}>{alert.account_id.slice(0, 12)}</code>
                      </td>
                      <td className="nowrap">{time(alert.created_at)}</td>
                      <td>
                        <a
                          href={`#/alerts/${encodeURIComponent(alert.id)}`}
                          aria-label={`Open alert ${alert.id}`}
                        >
                          Open
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager offset={offset} size={SIZE} total={data.total} onMove={(value) => show({ offset: String(value) })} />
        </div>
      )}
    </>
  )
}

function pick<T extends object>(value: string | null, options: T, otherwise: keyof T) {
  return (value && Object.hasOwn(options, value) ? value : otherwise) as keyof T & string
}

interface ChoiceProps {
  label: string
  value: string
  options: Record<string, string>
  onChange: (value: string) => void
}

function Choice({ label, value, options, onChange }: ChoiceProps) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
