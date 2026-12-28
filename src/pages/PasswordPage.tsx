import { useState, type FormEvent } from 'react'
import { api, message } from '../api.ts'
import { ErrorNote } from '../ui.tsx'

export default function PasswordPage() {
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    setSaved(false)
    setError(undefined)
    if (values.get('new') !== values.get('again')) return setError('The new passwords are different.')
    try {
      await api.changePassword(String(values.get('current')), String(values.get('new')))
      form.reset()
      setSaved(true)
    } catch (failure) {
      setError(message(failure))
    }
  }

  return (
    <>
      <h1>Change password</h1>
      <form className="card stack narrow" onSubmit={submit}>
        <label>
          Current password
          <input name="current" type="password" autoComplete="current-password" required maxLength={128} />
        </label>
        <label>
          New password, at least 12 characters
          <input name="new" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
        </label>
        <label>
          New password again
          <input name="again" type="password" autoComplete="new-password" required maxLength={128} />
        </label>
        <ErrorNote>{error}</ErrorNote>
        {saved && <p role="status">Password changed. Your other sessions were logged out.</p>}
        <button type="submit" className="primary">
          Change password
        </button>
      </form>
    </>
  )
}
