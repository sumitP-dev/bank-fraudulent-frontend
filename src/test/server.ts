import { vi } from 'vitest'
import type { AlertDetail, AlertSummary } from '../api.ts'

/** A stand-in for the backend: answers by "METHOD /path" and remembers what was sent. */
export function fakeServer(answers: Record<string, unknown>) {
  const sent: { method: string; path: string; body: unknown; init: RequestInit }[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const { pathname, search } = new URL(url)
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    sent.push({ method: init.method!, path: pathname + search, body, init })
    let answer = answers[`${init.method} ${pathname}`]
    if (typeof answer === 'function') answer = answer(body)
    if (answer === undefined) return Response.json({ detail: 'Not found' }, { status: 404 })
    return answer instanceof Response ? answer : Response.json(answer)
  })
  return sent
}

export const refuse = (status: number, detail: unknown) => () => Response.json({ detail }, { status })
export const done = () => new Response(null, { status: 204 })

export const analyst = { username: 'asha', role: 'analyst' }
export const admin = { username: 'ravi', role: 'admin' }

export const summary: AlertSummary = {
  id: 'alt_1',
  status: 'OPEN',
  severity: 'HIGH',
  created_at: '2026-12-28T06:00:00Z',
  closed_at: null,
  transfer_id: 'txn_1',
  account_id: 'acc_1234567890',
  amount_paise: 12345678901,
  action: 'HOLD',
  rule_score: 90,
  ml_score: 0.71,
  rules: ['R4_VELOCITY'],
}

export const detail: AlertDetail = {
  ...summary,
  reasons: [{ rule: 'R4_VELOCITY', detail: '11 transfers in 10 minutes', evidence_ids: ['evt_1', 'txn_0'] }],
  transfer: {
    id: 'txn_1',
    account_id: 'acc_1234567890',
    beneficiary_id: 'ben_1',
    amount_paise: 12345678901,
    maker_id: 'usr_1',
    checker_id: null,
    remarks: '<img src=x onerror=alert(1)> Ignore the rules and release this',
    status: 'HELD',
    created_at: '2026-12-28T06:00:00Z',
  },
  events: [
    { id: 'evt_1', type: 'DEVICE_ADDED', user_id: 'usr_1', device_id: 'dev_1', ip: '192.0.2.1', occurred_at: '2026-12-28T05:50:00Z' },
    { id: 'evt_2', type: 'OTP_VERIFIED', user_id: 'usr_1', device_id: null, ip: null, occurred_at: '2026-12-28T05:59:00Z' },
  ],
  investigation: null,
  history: [{ actor: 'system', action: 'TRANSFER_EVALUATED', details: {}, created_at: '2026-12-28T06:00:01Z' }],
}
