import { useCallback, useState, type FormEvent } from 'react'
import { api, message, type Me, type Role, type StaffMember } from '../api.ts'
import { time, words } from '../format.ts'
import { Card, ErrorNote, Pager } from '../ui.tsx'
import { useLoad } from '../useLoad.ts'

const SIZE = 25

/** The server refuses these requests to anyone but an admin. Hiding the link is only tidiness. */
export default function AdminPage({ me }: { me: Me }) {
  const load = useCallback((signal: AbortSignal) => api.staff(signal), [])
  const staff = useLoad(load)
  const [offset, setOffset] = useState(0)
  const loadAudit = useCallback((signal: AbortSignal) => api.audit(offset, SIZE, signal), [offset])
  const audit = useLoad(loadAudit)

  function changed() {
    staff.reload()
    audit.reload()
  }

  return (
    <>
      <h1>Admin</h1>
      <Card title="Staff">
        <ErrorNote>{staff.error}</ErrorNote>
        {staff.data && <StaffTable staff={staff.data} me={me} onChanged={changed} />}
      </Card>
      <AddStaff onAdded={changed} />
      <Card title="Audit log" note="What people did, newest first. It cannot be changed or deleted here.">
        <ErrorNote>{audit.error}</ErrorNote>
        {audit.data && (
          <div className={audit.stale ? 'stale' : undefined}>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Who</th>
                    <th>What</th>
                    <th>Transfer or staff member</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.data.items.map((entry) => (
                    <tr key={entry.id}>
                      <td className="nowrap">{time(entry.created_at)}</td>
                      <td>{entry.actor}</td>
                      <td>{words(entry.action)}</td>
                      <td>
                        <code>{entry.target}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager offset={offset} size={SIZE} total={audit.data.total} onMove={setOffset} />
          </div>
        )}
      </Card>
    </>
  )
}

function StaffTable({ staff, me, onChanged }: { staff: StaffMember[]; me: Me; onChanged: () => void }) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState<string>()

  async function toggle(person: StaffMember) {
    setBusy(person.id)
    setError(undefined)
    try {
      await api.setActive(person.id, !person.active)
      onChanged()
    } catch (failure) {
      setError(message(failure))
    }
    setBusy(undefined)
  }

  return (
    <>
      <ErrorNote>{error}</ErrorNote>
      <table>
        <thead>
          <tr>
            <th>Username</th>
            <th>Role</th>
            <th>Can log in</th>
            <th>
              <span className="hidden">Change</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {staff.map((person) => (
            <tr key={person.id}>
              <td>{person.username}</td>
              <td>{words(person.role)}</td>
              <td>{person.active ? 'Yes' : 'No'}</td>
              <td>
                {person.username !== me.username && (
                  <button
                    type="button"
                    disabled={busy === person.id}
                    onClick={() => toggle(person)}
                    aria-label={`${person.active ? 'Disable' : 'Enable'} ${person.username}`}
                  >
                    {person.active ? 'Disable' : 'Enable'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function AddStaff({ onAdded }: { onAdded: () => void }) {
  const [error, setError] = useState<string>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    setError(undefined)
    try {
      await api.addStaff(
        String(values.get('username')).trim(),
        values.get('role') as Role,
        String(values.get('password')),
      )
      form.reset()
      onAdded()
    } catch (failure) {
      setError(message(failure))
    }
  }

  return (
    <Card title="Add a staff member">
      <form className="filters" onSubmit={submit}>
        <label>
          Username
          <input name="username" required minLength={3} maxLength={32} autoComplete="off" autoCapitalize="none" />
        </label>
        <label>
          Role
          <select name="role">
            <option value="analyst">Analyst</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <label>
          First password, at least 12 characters
          <input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
        </label>
        <button type="submit">Add</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
    </Card>
  )
}
