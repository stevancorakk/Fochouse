import { belgradeDay } from '../game/rules'
import type { SessionRec } from '../game/types'
import { formatMinutes } from '../lib/dates'

/** Stubići: sati učenja po danu za poslednjih 30 dana */
export function StudyChart({ sessions }: { sessions: SessionRec[] }) {
  const now = Date.now()
  const days = Array.from({ length: 30 }, (_, i) => belgradeDay(now - (29 - i) * 86_400_000))
  const byDay = new Map<string, number>()
  for (const s of sessions) if (s.minutes > 0) { const k = belgradeDay(s.start); byDay.set(k, (byDay.get(k) ?? 0) + s.minutes) }
  const vals = days.map(d => byDay.get(d) ?? 0)
  const total = vals.reduce((a, b) => a + b, 0)
  const avg = total / 30
  const best = Math.max(...vals)
  const zero = vals.filter(v => v === 0).length
  const top = Math.max(240, best)
  const H = 160
  const avgY = H - (avg / top) * H

  return (
    <section className="card flex flex-col gap-4" aria-label="Učenje u poslednjih 30 dana">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="lbl">Učenje · poslednjih 30 dana</h2>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span><strong className="text-lg">{formatMinutes(total)}</strong> ukupno</span>
          <span><strong className="text-lg">{formatMinutes(avg)}</strong> prosek dnevno</span>
          <span><strong className="text-lg">{formatMinutes(best)}</strong> najbolji dan</span>
          <span><strong className="text-lg">{zero}</strong> dana bez učenja</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="relative flex min-w-[520px] items-end gap-1.5" style={{ height: H + 22 }} role="img" aria-label={`Ukupno ${formatMinutes(total)} za 30 dana, prosek ${formatMinutes(avg)} dnevno`}>
          {vals.map((v, i) => {
            const today = i === 29
            const h = Math.max(3, Math.round((v / top) * H))
            const bg = v === 0 ? 'bg-line' : today ? 'bg-lime ring-2 ring-inset ring-accent-dark' : v >= 120 ? 'bg-accent dark:bg-lime/80' : 'bg-sage'
            const d = Number(days[i].slice(8, 10))
            return (
              <div key={days[i]} className="flex flex-1 flex-col items-center justify-end gap-1.5" style={{ height: H + 22 }} title={`${d}.: ${v ? formatMinutes(v) : 'bez učenja'}`}>
                <div className={`w-full max-w-[22px] rounded-t-md rounded-b-sm ${bg}`} style={{ height: h }} />
                <span className={`text-[11px] ${today ? 'font-extrabold text-ink' : 'text-muted'}`}>{i % 3 === 2 || today ? `${d}.` : '\u00a0'}</span>
              </div>
            )
          })}
          {avg > 0 && (
            <>
              <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-accent-dark/40 dark:border-lime/40" style={{ top: avgY }} />
              <span className="absolute left-0 rounded bg-surface px-1 text-xs font-bold text-muted" style={{ top: avgY - 20 }}>prosek</span>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-[13px] text-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-accent dark:bg-lime/80" />2 h i više</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-sage" />manje od 2 h</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-lime ring-2 ring-inset ring-accent-dark" />danas</span>
      </div>
    </section>
  )
}
