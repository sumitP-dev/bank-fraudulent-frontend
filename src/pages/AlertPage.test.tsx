import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { AlertDetail } from '../api.ts'
import { detail, fakeServer, refuse } from '../test/server.ts'
import AlertPage from './AlertPage.tsx'

const RESOLVE = 'POST /v1/alerts/alt_1/resolve'
const blocked: AlertDetail = {
  ...detail,
  status: 'BLOCKED',
  history: [
    ...detail.history,
    { actor: 'asha', action: 'ALERT_BLOCKED', details: { note: 'Called them' }, created_at: '2026-12-28T06:10:00Z' },
  ],
}

function open(answers: Record<string, unknown> = {}) {
  const sent = fakeServer({ 'GET /v1/alerts/alt_1': detail, ...answers })
  render(<AlertPage id="alt_1" />)
  return sent
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const write = (value: string) => fireEvent.change(screen.getByLabelText(/Note/), { target: { value } })
const posts = (sent: { method: string; body: unknown }[]) =>
  sent.filter((request) => request.method === 'POST').map((request) => request.body)

test('explains the decision', async () => {
  open()
  const why = await screen.findByRole('region', { name: 'Why this was flagged' })
  for (const text of ['11 transfers in 10 minutes', 'Hold', '90', '0.710', 'evt_1']) {
    expect(why.textContent).toContain(text)
  }
  const rows = screen.getByRole('region', { name: 'Event timeline' }).querySelectorAll('tbody tr')
  expect([...rows].map((row) => row.children[1]?.textContent)).toEqual([
    'Device added',
    'Otp verified',
    'This transfer was sent for a decision',
  ])
  expect(rows[0]?.textContent).toContain('Yes')
  expect(rows[1]?.textContent).not.toContain('Yes')
})

test('shows text from attackers and from the AI as text only', async () => {
  const evil = '<img src=x onerror=alert(1)><script>alert(1)</script>'
  open({
    'GET /v1/alerts/alt_1': {
      ...detail,
      investigation: {
        status: 'COMPLETED',
        summary: evil,
        timeline: [{ at: '2026-12-28T05:50:00Z', evidence_id: 'evt_1', description: evil }],
        evidence_ids: ['evt_1'],
        recommendation: 'KEEP_HELD',
        model: 'some-model',
        failure: null,
        created_at: '2026-12-28T06:01:00Z',
      },
    },
  })
  const report = await screen.findByRole('region', { name: 'AI report' })
  expect(report.textContent).toContain(evil)
  expect(report.textContent).toContain('Advice only')
  expect(screen.getByText(detail.transfer.remarks)).toBeDefined()
  expect(document.querySelector('img, script')).toBeNull()
})

test('blocking needs a note and a confirmation', async () => {
  const answers: Record<string, unknown> = {}
  const sent = fakeServer(answers)
  answers['GET /v1/alerts/alt_1'] = detail
  answers[RESOLVE] = () => {
    answers['GET /v1/alerts/alt_1'] = blocked
    return {}
  }
  render(<AlertPage id="alt_1" />)
  await screen.findByRole('region', { name: 'Decide' })

  write('   ')
  click('Block…')
  expect(screen.getByRole('alert').textContent).toContain('Write a note')

  write(' Called them ')
  click('Block…')
  expect(screen.getByRole('alertdialog').textContent).toContain('Block this transfer of ₹12,34,56,789.01?')
  expect(document.activeElement?.textContent).toBe('Cancel')
  click('Cancel')
  expect(posts(sent)).toEqual([])

  click('Block…')
  click('Yes, block it')
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Decide' })).toBeNull())
  expect(posts(sent)).toEqual([{ action: 'BLOCK', note: 'Called them' }])
  const log = screen.getByRole('region', { name: 'Audit log' })
  expect(log.textContent).toMatch(/asha Alert blocked.*Called them/)
})

test('release sends release', async () => {
  const sent = open({ [RESOLVE]: {} })
  await screen.findByRole('region', { name: 'Decide' })
  write('Customer confirmed')
  click('Release…')
  expect(screen.getByRole('alertdialog').textContent).toContain('The money can then leave')
  click('Yes, release it')
  await waitFor(() => expect(posts(sent)).toEqual([{ action: 'RELEASE', note: 'Customer confirmed' }]))
})

test('shows the decision of a colleague who was faster', async () => {
  const answers: Record<string, unknown> = {}
  fakeServer(answers)
  answers['GET /v1/alerts/alt_1'] = detail
  answers[RESOLVE] = () => {
    answers['GET /v1/alerts/alt_1'] = blocked
    return refuse(409, 'Already resolved')()
  }
  render(<AlertPage id="alt_1" />)
  await screen.findByRole('region', { name: 'Decide' })
  write('Looks fine')
  click('Release…')
  click('Yes, release it')
  expect(await screen.findByText('Blocked')).toBeDefined()
  expect(screen.queryByRole('region', { name: 'Decide' })).toBeNull()
})

test('keeps the note when saving fails', async () => {
  open({ [RESOLVE]: refuse(503, 'Service unavailable') })
  await screen.findByRole('region', { name: 'Decide' })
  write('Fraud')
  click('Block…')
  click('Yes, block it')
  expect((await screen.findByRole('alert')).textContent).toBe('Service unavailable.')
  expect((screen.getByLabelText(/Note/) as HTMLTextAreaElement).value).toBe('Fraud')
})

test('an unknown alert is an error, not an empty page', async () => {
  open({ 'GET /v1/alerts/alt_1': refuse(404, 'Alert not found') })
  expect((await screen.findByRole('alert')).textContent).toBe('Alert not found.')
})
