import { useCallback, useState, type FormEvent } from 'react'
import { api, ApiError, message, type AlertDetail, type Resolution } from '../api.ts'
import { money, ruleName, time, words } from '../format.ts'
import { Card, ErrorNote, SeverityBadge, StatusBadge } from '../ui.tsx'
import { useLoad } from '../useLoad.ts'

export default function AlertPage({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => api.alert(id, signal), [id])
  const { data: alert, error, stale, reload } = useLoad(load)

  return (
    <>
      <p>
        <button type="button" onClick={() => window.history.back()}>
          Back
        </button>
      </p>
      <ErrorNote>{error}</ErrorNote>
      {!alert && !error && <p role="status">Loading the alert…</p>}
      {alert && (
        <div aria-busy={stale}>
          <h1>
            {money(alert.amount_paise)} <SeverityBadge value={alert.severity} /> <StatusBadge value={alert.status} />
          </h1>
          <Reasons alert={alert} />
          <Report report={alert.investigation} />
          <Transfer alert={alert} />
          <Timeline alert={alert} />
          {alert.status === 'OPEN' && <Resolve alert={alert} onChanged={reload} />}
          <History alert={alert} />
        </div>
      )}
    </>
  )
}

function Reasons({ alert }: { alert: AlertDetail }) {
  return (
    <Card title="Why this was flagged">
      <ul className="plain">
        {alert.reasons.map((reason) => (
          <li key={reason.rule}>
            <strong>{ruleName(reason.rule)}</strong> <span className="muted">{reason.rule}</span>
            <div>{reason.detail}</div>
            {reason.evidence_ids.length > 0 && (
              <details>
                <summary>Evidence ({reason.evidence_ids.length})</summary>
                <Ids values={reason.evidence_ids} />
              </details>
            )}
          </li>
        ))}
      </ul>
      <dl>
        <dt>Decision</dt>
        <dd>{words(alert.action)}</dd>
        <dt>Rule score</dt>
        <dd>{alert.rule_score}</dd>
        <dt>ML score</dt>
        <dd>{alert.ml_score === null ? 'Not available' : alert.ml_score.toFixed(3)}</dd>
      </dl>
    </Card>
  )
}

/** Written by an AI that has read text an attacker may control. Shown as text and never acted on. */
function Report({ report }: { report: AlertDetail['investigation'] }) {
  if (report?.status !== 'COMPLETED') {
    let state = 'No AI report yet. The investigator may not be running.'
    if (report?.status === 'RUNNING') state = 'The AI investigator is working on this alert.'
    if (report?.status === 'FAILED') state = 'The AI investigation failed. Decide from the evidence on this page.'
    return (
      <Card title="AI report">
        <p>{state}</p>
        {report?.failure && <p className="muted">{report.failure}</p>}
      </Card>
    )
  }
  return (
    <Card title="AI report" note="Advice only. It can be wrong, so check it against the evidence.">
      <p className="text">{report.summary}</p>
      {report.recommendation && (
        <p>
          <strong>Suggested:</strong> {words(report.recommendation)}
        </p>
      )}
      {report.timeline.length > 0 && (
        <ol className="plain">
          {report.timeline.map((entry, index) => (
            <li key={index}>
              <span className="muted">{time(entry.at)}</span> {entry.description} <code>{entry.evidence_id}</code>
            </li>
          ))}
        </ol>
      )}
      {report.evidence_ids.length > 0 && (
        <details>
          <summary>Evidence the report used ({report.evidence_ids.length})</summary>
          <Ids values={report.evidence_ids} />
        </details>
      )}
      <p className="muted">
        {report.model}, {time(report.created_at)}
      </p>
    </Card>
  )
}

function Transfer({ alert }: { alert: AlertDetail }) {
  const { transfer } = alert
  return (
    <Card title="Transfer">
      <dl>
        <dt>Status</dt>
        <dd>{words(transfer.status)}</dd>
        <dt>Transfer</dt>
        <dd>
          <code>{transfer.id}</code>
        </dd>
        <dt>Account</dt>
        <dd>
          <code>{transfer.account_id}</code>{' '}
          <a href={`#/alerts?status=ALL&account=${encodeURIComponent(transfer.account_id)}`}>
            All alerts for this account
          </a>
        </dd>
        <dt>Beneficiary</dt>
        <dd>
          <code>{transfer.beneficiary_id}</code>
        </dd>
        <dt>Maker</dt>
        <dd>
          <code>{transfer.maker_id}</code>
        </dd>
        <dt>Checker</dt>
        <dd>{transfer.checker_id ? <code>{transfer.checker_id}</code> : 'None'}</dd>
        <dt>Remarks</dt>
        <dd>
          {transfer.remarks ? (
            <>
              <q className="text">{transfer.remarks}</q>
              <div className="muted">Written by whoever made the transfer. Do not trust it.</div>
            </>
          ) : (
            'None'
          )}
        </dd>
      </dl>
    </Card>
  )
}

function Timeline({ alert }: { alert: AlertDetail }) {
  const evidence = new Set(alert.reasons.flatMap((reason) => reason.evidence_ids))
  const rows = [
    ...alert.events.map((event) => ({
      id: event.id,
      at: event.occurred_at,
      what: words(event.type),
      who: event.user_id,
      device: event.device_id,
      ip: event.ip,
    })),
    {
      id: alert.transfer.id,
      at: alert.transfer.created_at,
      what: 'This transfer was sent for a decision',
      who: alert.transfer.maker_id,
      device: null,
      ip: null,
    },
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  return (
    <Card title="Event timeline" note="Steps of this transfer, evidence for the rules, and other account activity in the 24 hours before it (at most 100 events).">
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Event</th>
              <th>User</th>
              <th>Device</th>
              <th>IP address</th>
              <th>Rule evidence</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="nowrap">{time(row.at)}</td>
                <td>{row.what}</td>
                <td>{row.who && <code>{row.who}</code>}</td>
                <td>{row.device && <code>{row.device}</code>}</td>
                <td>{row.ip}</td>
                <td>{evidence.has(row.id) && 'Yes'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

const VERBS = { BLOCK: 'Block', RELEASE: 'Release' }

function Resolve({ alert, onChanged }: { alert: AlertDetail; onChanged: () => void }) {
  const [note, setNote] = useState('')
  const [chosen, setChosen] = useState<Resolution>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  function choose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
    setError(note.trim() ? undefined : 'Write a note first. It is kept in the audit log.')
    if (note.trim()) setChosen(button.value as Resolution)
  }

  async function confirm(action: Resolution) {
    setBusy(true)
    setError(undefined)
    try {
      await api.resolve(alert.id, action, note.trim())
      onChanged()
    } catch (failure) {
      setChosen(undefined)
      setBusy(false)
      setError(message(failure))
      // Someone else was faster: show what they decided.
      if (failure instanceof ApiError && failure.status === 409) onChanged()
    }
  }

  return (
    <Card title="Decide">
      <form className="stack" onSubmit={choose}>
        <label>
          Note (required)
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={chosen !== undefined}
            rows={3}
            maxLength={1000}
            placeholder="What did you check, and why do you decide this?"
          />
        </label>
        <ErrorNote>{error}</ErrorNote>
        {!chosen && (
          <div className="buttons">
            <button type="submit" value="BLOCK" className="danger">
              Block…
            </button>
            <button type="submit" value="RELEASE">
              Release…
            </button>
          </div>
        )}
      </form>
      {chosen && (
        <div role="alertdialog" aria-labelledby="question" className="confirm">
          <p id="question">
            <strong>
              {VERBS[chosen]} this transfer of {money(alert.amount_paise)}?
            </strong>{' '}
            {chosen === 'RELEASE' && 'The money can then leave the account. '}
            This cannot be undone.
          </p>
          <div className="buttons">
            {/* The safe choice has the focus, so a stray Enter changes nothing. */}
            <button type="button" autoFocus disabled={busy} onClick={() => setChosen(undefined)}>
              Cancel
            </button>
            <button
              type="button"
              className={chosen === 'BLOCK' ? 'danger' : 'primary'}
              disabled={busy}
              onClick={() => confirm(chosen)}
            >
              {busy ? 'Saving…' : `Yes, ${VERBS[chosen].toLowerCase()} it`}
            </button>
          </div>
        </div>
      )}
    </Card>
  )
}

function History({ alert }: { alert: AlertDetail }) {
  return (
    <Card title="Audit log">
      <ol className="plain">
        {alert.history.map((entry, index) => (
          <li key={index}>
            <span className="muted">{time(entry.created_at)}</span> <strong>{entry.actor}</strong>{' '}
            {words(entry.action)}
            {typeof entry.details.note === 'string' && <div className="text">{entry.details.note}</div>}
          </li>
        ))}
      </ol>
    </Card>
  )
}

function Ids({ values }: { values: string[] }) {
  return (
    <ul className="plain">
      {values.map((value) => (
        <li key={value}>
          <code>{value}</code>
        </li>
      ))}
    </ul>
  )
}
