import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '../App.tsx'
import { admin, analyst, done, fakeServer, refuse } from '../test/server.ts'

const metrics = {
  decisions: { ALLOW: 900, STEP_UP: 60, HOLD: 40 },
  alerts: { OPEN: 97, RELEASED: 1, BLOCKED: 2 },
  rules_fired: { R1_NEW_DEVICE_PAYEE: 12, R4_VELOCITY: 40 },
  blocked_amount_paise: 250000000,
  alert_precision: 2 / 3,
}
const staff = [
  { id: 'stf_1', username: 'ravi', role: 'admin', active: true, created_at: '2026-12-28T06:00:00Z' },
  { id: 'stf_2', username: 'asha', role: 'analyst', active: true, created_at: '2026-12-28T06:00:00Z' },
]
const audit = {
  total: 1,
  items: [{ id: 'aud_1', actor: 'asha', action: 'ALERT_VIEWED', target: 'txn_9', created_at: '2026-12-28T06:00:00Z' }],
}

function open(page: string, answers: Record<string, unknown>) {
  window.location.hash = `/${page}`
  const sent = fakeServer(answers)
  render(<App />)
  return sent
}

test('metrics show every number as text', async () => {
  open('metrics', { 'GET /v1/session': analyst, 'GET /v1/metrics': metrics })
  const rules = await screen.findByRole('region', { name: 'Rules fired' })
  const rows = [...rules.querySelectorAll('tbody tr')].map((row) => row.textContent)
  expect(rows[0]).toContain('Too many transfers or new beneficiaries40')
  expect(rows[1]).toContain('1.2% of transfers')
  expect(screen.getByText('66.7%')).toBeDefined()
  expect(screen.getByText(/₹25,00,000.00 in 2 transfers/)).toBeDefined()
})

test('metrics without any reviews do not invent a percentage', async () => {
  const none = { ...metrics, alerts: { OPEN: 0, RELEASED: 0, BLOCKED: 0 }, rules_fired: {}, alert_precision: null }
  open('metrics', { 'GET /v1/session': analyst, 'GET /v1/metrics': none })
  expect(await screen.findByText('Nothing reviewed yet')).toBeDefined()
  expect(screen.getByText('No rule has fired yet.')).toBeDefined()
})

test('an analyst does not get the admin page', async () => {
  const sent = open('admin', { 'GET /v1/session': analyst })
  expect(await screen.findByText('Page not found')).toBeDefined()
  expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull()
  expect(sent.map((request) => request.path)).toEqual(['/v1/session'])
})

test('an admin can disable others but not themselves, and add people', async () => {
  const sent = open('admin', {
    'GET /v1/session': admin,
    'GET /v1/staff': staff,
    'GET /v1/audit': audit,
    'POST /v1/staff/stf_2': { ...staff[1], active: false },
    'POST /v1/staff': refuse(409, 'This username is taken'),
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Disable asha' }))
  expect(screen.queryByRole('button', { name: 'Disable ravi' })).toBeNull()
  expect(await screen.findByText('txn_9')).toBeDefined()
  await waitFor(() => expect(sent.find((request) => request.method === 'POST')?.body).toEqual({ active: false }))

  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'asha' } })
  fireEvent.change(screen.getByLabelText(/First password/), { target: { value: 'a long password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  expect((await screen.findByRole('alert')).textContent).toBe('This username is taken.')
})

test('changes the password only when both new ones match', async () => {
  const sent = open('password', { 'GET /v1/session': analyst, 'POST /v1/session/password': done })
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  await screen.findByLabelText('Current password')
  type('Current password', 'old')
  type('New password, at least 12 characters', 'a long password')
  type('New password again', 'another password')
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect((await screen.findByRole('alert')).textContent).toContain('different')
  type('New password again', 'a long password')
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByText(/Password changed/)).toBeDefined()
  expect(sent.at(-1)?.body).toEqual({ current_password: 'old', new_password: 'a long password' })
})
