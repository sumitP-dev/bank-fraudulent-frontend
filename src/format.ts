const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const compactRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 2,
})
const times = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'short',
})

/** The server sends whole paise. They become rupees only here, for display. */
export const money = (paise: number) => rupees.format(paise / 100)
export const shortMoney = (paise: number) => compactRupees.format(paise / 100)
/** The server sends UTC. This shows the reader's own time zone and names it. */
export const time = (iso: string) => times.format(new Date(iso))
export const count = (value: number) => value.toLocaleString('en-IN')

const RULES: Record<string, string> = {
  R1_NEW_DEVICE_PAYEE: 'New device and new beneficiary',
  R2_MAKER_CHECKER: 'Maker and checker not separate',
  R3_MISSING_AUTH: 'Missing OTP or approval',
  R4_VELOCITY: 'Too many transfers or new beneficiaries',
  R5_FAILED_AUTH: 'Repeated failed logins or OTPs',
  ML_UNUSUAL: 'Unusual for this account (ML)',
  CHECK_UNAVAILABLE: 'A check was unavailable',
}
/** "1 transfer", "2 transfers" */
export const plural = (value: number, noun: string) => `${count(value)} ${noun}${value === 1 ? '' : 's'}`

export const ruleName = (rule: string) => RULES[rule] ?? words(rule)

/** STEP_UP becomes "Step up". */
export function words(code: string) {
  const text = code.replaceAll('_', ' ').toLowerCase()
  return (text.charAt(0).toUpperCase() + text.slice(1)).replace(/\botp\b/i, 'OTP')
}
