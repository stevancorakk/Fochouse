import type { ReactNode } from 'react'

export function Card({ label, right, children, className = '' }: { label?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card flex min-w-0 flex-col gap-4 ${className}`} aria-label={label}>
      {(label || right) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {label && <h2 className="lbl">{label}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function ProgressBar({ value, color = 'bg-accent', track = 'bg-line' }: { value: number; color?: string; track?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100))
  return (
    <div className={`h-2 rounded-full ${track}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-2 rounded-full ${color} transition-[width]`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="flex-1 rounded-xl bg-ground px-4 py-3">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-[13px] text-muted">{label}</div>
    </div>
  )
}

export function PageTitle({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker && <p className="mb-1 text-[15px] text-muted">{kicker}</p>}
        <h1 className="font-display text-4xl font-bold tracking-tight">{title}</h1>
      </div>
      {children}
    </header>
  )
}

export function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}
