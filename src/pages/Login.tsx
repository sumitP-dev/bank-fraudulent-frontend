import { useState, type FormEvent } from 'react'
import { api, message, type Me } from '../api.ts'
import { ErrorNote } from '../ui.tsx'

export default function Login({ notice, onLogin }: { notice?: string; onLogin: (me: Me) => void }) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError(undefined)
    try {
      onLogin(await api.logIn(String(form.get('username')).trim(), String(form.get('password'))))
    } catch (failure) {
      setError(message(failure))
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <h1>Fraud detection</h1>
      {notice && <p role="status">{notice}</p>}
      <form onSubmit={submit} className="card stack">
        <label>
          Username
          <input name="username" autoComplete="username" autoCapitalize="none" required maxLength={128} />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required maxLength={128} />
        </label>
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </main>
  )
}
