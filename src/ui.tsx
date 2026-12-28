import type { ReactNode } from 'react'
import type { AlertStatus, Severity } from './api.ts'
import { words } from './format.ts'

// Always a symbol and a word: colour alone would be lost on some readers.
const SEVERITY_ICON = { HIGH: '▲', MEDIUM: '◆', LOW: '●' }
const STATUS_ICON = { OPEN: '○', RELEASED: '✓', BLOCKED: '✕' }

export function SeverityBadge({ value }: { value: Severity }) {
  return <Badge kind={value} icon={SEVERITY_ICON[value]} />
}

export function StatusBadge({ value }: { value: AlertStatus }) {
  return <Badge kind={value} icon={STATUS_ICON[value]} />
}

function Badge({ kind, icon }: { kind: string; icon: string }) {
  return (
    <span className={`badge badge-${kind.toLowerCase()}`}>
      <span aria-hidden="true" className="badge-icon">
        {icon}
      </span>
      {words(kind)}
    </span>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="error">
      {children}
    </p>
  ) : null
}

export function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="card" aria-label={title}>
      <h2>{title}</h2>
      {note && <p className="muted">{note}</p>}
      {children}
    </section>
  )
}

interface PagerProps {
  offset: number
  size: number
  total: number
  onMove: (offset: number) => void
}

export function Pager({ offset, size, total, onMove }: PagerProps) {
  const last = Math.min(offset + size, total)
  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" disabled={offset === 0} onClick={() => onMove(Math.max(0, offset - size))}>
        Newer
      </button>
      <span className="muted">{total && offset < total ? `${offset + 1}–${last} of ${total}` : `0 of ${total}`}</span>
      <button type="button" disabled={last >= total} onClick={() => onMove(offset + size)}>
        Older
      </button>
    </nav>
  )
}
