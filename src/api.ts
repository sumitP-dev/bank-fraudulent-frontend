/** Everything the dashboard asks the server. The types mirror the backend's response schemas. */

const BASE: string = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'

export type Role = 'analyst' | 'admin'
export type AlertStatus = 'OPEN' | 'RELEASED' | 'BLOCKED'
export type Severity = 'HIGH' | 'MEDIUM' | 'LOW'
export type Action = 'ALLOW' | 'STEP_UP' | 'HOLD'
export type Resolution = 'RELEASE' | 'BLOCK'

export interface Me {
  username: string
  role: Role
}

export interface AlertSummary {
  id: string
  status: AlertStatus
  severity: Severity
  created_at: string
  closed_at: string | null
  transfer_id: string
  account_id: string
  amount_paise: number
  action: Action
  rule_score: number
  ml_score: number | null
  rules: string[]
}

export interface AlertDetail extends AlertSummary {
  reasons: { rule: string; detail: string; evidence_ids: string[] }[]
  transfer: {
    id: string
    account_id: string
    beneficiary_id: string
    amount_paise: number
    maker_id: string
    checker_id: string | null
    remarks: string
    status: string
    created_at: string
  }
  events: {
    id: string
    type: string
    user_id: string | null
    device_id: string | null
    ip: string | null
    occurred_at: string
  }[]
  investigation: {
    status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'
    summary: string | null
    timeline: { at: string; evidence_id: string; description: string }[]
    evidence_ids: string[]
    recommendation: string | null
    model: string | null
    failure: string | null
    created_at: string
  } | null
  history: { actor: string; action: string; details: Record<string, unknown>; created_at: string }[]
}

export interface Metrics {
  decisions: Record<Action, number>
  alerts: Record<AlertStatus, number>
  rules_fired: Record<string, number>
  blocked_amount_paise: number
  alert_precision: number | null
}

export interface StaffMember extends Me {
  id: string
  active: boolean
  created_at: string
}

export interface AuditRecord {
  id: string
  actor: string
  action: string
  target: string
  created_at: string
}

export interface Page<T> {
  total: number
  items: T[]
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Called when the server says the session has ended, so the login page can be shown. */
let onLoggedOut = () => {}
export function whenLoggedOut(callback: () => void) {
  onLoggedOut = callback
}

async function call<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(BASE + path, {
      method,
      signal,
      // The login cookie. JavaScript cannot read it, which is the point.
      credentials: 'include',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'The server cannot be reached.')
  }
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T
  if (response.status === 401 && path !== '/v1/session') onLoggedOut()
  throw new ApiError(response.status, await errorMessage(response))
}

async function errorMessage(response: Response): Promise<string> {
  const detail = await response.json().then(
    (body) => body?.detail,
    () => undefined,
  )
  if (typeof detail === 'string') return `${detail.replace(/\.$/, '')}.`
  if (response.status === 422) return 'The server did not accept these values.'
  return `The server answered with error ${response.status}.`
}

const id = encodeURIComponent

export const api = {
  me: (signal?: AbortSignal) => call<Me>('GET', '/v1/session', undefined, signal),
  logIn: (username: string, password: string) => call<Me>('POST', '/v1/session', { username, password }),
  logOut: () => call<void>('DELETE', '/v1/session'),
  changePassword: (current_password: string, new_password: string) =>
    call<void>('POST', '/v1/session/password', { current_password, new_password }),

  alerts: (query: URLSearchParams, signal?: AbortSignal) =>
    call<Page<AlertSummary>>('GET', `/v1/alerts?${query}`, undefined, signal),
  alert: (alertId: string, signal?: AbortSignal) =>
    call<AlertDetail>('GET', `/v1/alerts/${id(alertId)}`, undefined, signal),
  resolve: (alertId: string, action: Resolution, note: string) =>
    call<unknown>('POST', `/v1/alerts/${id(alertId)}/resolve`, { action, note }),
  metrics: (signal?: AbortSignal) => call<Metrics>('GET', '/v1/metrics', undefined, signal),

  staff: (signal?: AbortSignal) => call<StaffMember[]>('GET', '/v1/staff', undefined, signal),
  addStaff: (username: string, role: Role, password: string) =>
    call<StaffMember>('POST', '/v1/staff', { username, role, password }),
  setActive: (staffId: string, active: boolean) =>
    call<StaffMember>('POST', `/v1/staff/${id(staffId)}`, { active }),
  audit: (offset: number, limit: number, signal?: AbortSignal) =>
    call<Page<AuditRecord>>('GET', `/v1/audit?limit=${limit}&offset=${offset}`, undefined, signal),
}

export const message = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')
