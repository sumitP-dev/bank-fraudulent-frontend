import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'
import { analyst, done, fakeServer, refuse, summary } from './test/server.ts'

const nobody = refuse(401, 'Please log in')
const alerts = { total: 1, items: [summary] }

function logIn() {
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: ' asha ' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: ' secret ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

test('logs in and shows the open alerts', async () => {
  const sent = fakeServer({ 'GET /v1/session': nobody, 'POST /v1/session': analyst, 'GET /v1/alerts': alerts })
  render(<App />)
  await screen.findByLabelText('Username')
  logIn()
  const row = (await screen.findByText('₹12,34,56,789.01')).closest('tr')!
  expect(row.textContent).toContain('High')
  expect(row.textContent).toContain('Open')
  expect(row.textContent).toContain('Too many transfers')
  expect(sent[1]?.body).toEqual({ username: 'asha', password: ' secret ' })
  expect(sent.at(-1)?.path).toContain('status=OPEN')
  expect(sent.every((request) => request.init.credentials === 'include')).toBe(true)
})

test('shows why a login was refused', async () => {
  fakeServer({ 'GET /v1/session': nobody, 'POST /v1/session': refuse(401, 'Wrong username or password') })
  render(<App />)
  await screen.findByLabelText('Username')
  logIn()
  expect((await screen.findByRole('alert')).textContent).toBe('Wrong username or password.')
})

test('returns to the login page when the session ends', async () => {
  fakeServer({ 'GET /v1/session': analyst, 'GET /v1/alerts': nobody })
  render(<App />)
  expect(await screen.findByText(/session has ended/)).toBeDefined()
  expect(screen.queryByRole('heading', { name: 'Alerts' })).toBeNull()
})

test('says so when logging out did not work', async () => {
  const answers: Record<string, unknown> = {
    'GET /v1/session': analyst,
    'GET /v1/alerts': alerts,
    'DELETE /v1/session': refuse(503, 'Service unavailable'),
  }
  fakeServer(answers)
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))
  expect((await screen.findByRole('alert')).textContent).toContain('still logged in')
  answers['DELETE /v1/session'] = done
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
  expect(await screen.findByText('You are logged out.')).toBeDefined()
})

test('filters are sent to the server and kept in the address', async () => {
  const sent = fakeServer({ 'GET /v1/session': analyst, 'GET /v1/alerts': { total: 60, items: [summary] } })
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Older' }))
  await waitFor(() => expect(sent.at(-1)?.path).toContain('offset=25'))
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'BLOCKED' } })
  await waitFor(() => expect(sent.at(-1)?.path).toContain('status=BLOCKED'))
  expect(sent.at(-1)?.path).toContain('offset=0')
  expect(window.location.hash).toContain('status=BLOCKED')
})
