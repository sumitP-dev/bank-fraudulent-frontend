import { useEffect, useState } from 'react'
import { api, ApiError, message, whenLoggedOut, type Me } from './api.ts'
import AdminPage from './pages/AdminPage.tsx'
import AlertList from './pages/AlertList.tsx'
import AlertPage from './pages/AlertPage.tsx'
import Login from './pages/Login.tsx'
import MetricsPage from './pages/MetricsPage.tsx'
import PasswordPage from './pages/PasswordPage.tsx'
import { parseRoute, useHash } from './route.ts'
import { ErrorNote } from './ui.tsx'

export default function App() {
  // undefined: not known yet. null: nobody is logged in.
  const [me, setMe] = useState<Me | null>()
  const [notice, setNotice] = useState<string>()
  const [error, setError] = useState<string>()
  const route = parseRoute(useHash())

  useEffect(() => {
    whenLoggedOut(() => {
      setMe(null)
      setNotice('Your session has ended. Please log in again.')
    })
    const controller = new AbortController()
    api.me(controller.signal).then(setMe, (failure) => {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) setMe(null)
      else setError(message(failure))
    })
    return () => controller.abort()
  }, [])

  async function logOut() {
    try {
      await api.logOut()
      setNotice('You are logged out.')
      setError(undefined)
      setMe(null)
    } catch (failure) {
      // The session may still be alive, so the page must not claim otherwise.
      setError(`You are still logged in. ${message(failure)}`)
    }
  }

  if (me === undefined) {
    return <main className="login">{error ? <ErrorNote>{error}</ErrorNote> : <p role="status">Loading…</p>}</main>
  }
  if (me === null) return <Login notice={notice} onLogin={setMe} />

  const link = (page: string, name: string) => (
    <a href={`#/${page}`} aria-current={route.page === page ? 'page' : undefined}>
      {name}
    </a>
  )
  return (
    <>
      <header>
        <strong>Fraud detection</strong>
        <nav aria-label="Main">
          {link('alerts', 'Alerts')}
          {link('metrics', 'Metrics')}
          {me.role === 'admin' && link('admin', 'Admin')}
        </nav>
        <span className="muted">
          {me.username} ({me.role})
        </span>
        <a href="#/password">Change password</a>
        <button type="button" onClick={logOut}>
          Log out
        </button>
      </header>
      <main>
        <ErrorNote>{error}</ErrorNote>
        {page(me)}
      </main>
    </>
  )

  function page(me: Me) {
    if (route.page === 'metrics') return <MetricsPage />
    if (route.page === 'password') return <PasswordPage />
    if (route.page === 'admin' && me.role === 'admin') return <AdminPage me={me} />
    if (route.page !== 'alerts') return <h1>Page not found</h1>
    // A new key means a new page: nothing of one alert may stay visible on another.
    if (route.id) return <AlertPage key={route.id} id={route.id} />
    return <AlertList query={route.query} />
  }
}
