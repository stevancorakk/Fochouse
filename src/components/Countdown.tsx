import { useNow, useStore } from '../lib/store'
import { upcomingExams } from '../lib/stats'
import { parseLocal, plural, shortDateTime } from '../lib/dates'
import { KIND_LABEL } from '../lib/types'
import { ProgressBar } from './ui'

const pad = (n: number) => String(n).padStart(2, '0')

export function Countdown({ onAdd }: { onAdd: () => void }) {
  const { data, updateEvent } = useStore()
  const now = useNow(15_000)
  const [next, ...rest] = upcomingExams(data.events, now)

  if (!next) {
    return (
      <section aria-label="Odbrojavanje" className="flex flex-col items-start justify-center gap-4 rounded-[24px] bg-night p-7 text-white">
        <h2 className="text-[13px] font-extrabold text-lime">Sledeći kolokvijum</h2>
        <p className="text-2xl font-extrabold">Nema zakazanih kolokvijuma ni ispita.</p>
        <button type="button" onClick={onAdd} className="btn bg-lime text-[#2B2E1C] hover:bg-sage">Dodaj kolokvijum</button>
      </section>
    )
  }

  const at = parseLocal(next.at)
  const diff = at.getTime() - now.getTime()
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor(diff / 3_600_000) % 24
  const mins = Math.floor(diff / 60_000) % 60
  const total = next.topicsTotal ?? 0
  const done = Math.min(next.topicsDone ?? 0, total)
  const left = total - done
  const daysLeft = Math.max(1, days)

  let advice = 'Svaki dan po malo je bolje od svega u poslednjoj nedelji.'
  if (total > 0 && left === 0) advice = 'Sve oblasti su pređene. Sada ponavljaj i radi stare kolokvijume.'
  else if (total > 0) {
    const perDay = left / daysLeft
    advice = perDay >= 1
      ? `Ostalo ti je ${left} ${plural(left, 'oblast', 'oblasti', 'oblasti')} za ${daysLeft} ${plural(daysLeft, 'dan', 'dana', 'dana')}, oko ${Math.ceil(perDay)} dnevno. Ne odlaži.`
      : `Ostalo ti je ${left} ${plural(left, 'oblast', 'oblasti', 'oblasti')} za ${daysLeft} ${plural(daysLeft, 'dan', 'dana', 'dana')}, jedna na svakih ${Math.floor(daysLeft / left)} ${plural(Math.floor(daysLeft / left), 'dan', 'dana', 'dana')}. Ne odlaži.`
  }
  const box = (value: string | number, label: string, hot = false) => (
    <div className="min-w-0 flex-[1_1_70px] rounded-[18px] bg-panel px-3 py-3 sm:px-4 sm:py-3.5">
      <div className={`text-[38px] font-extrabold leading-none tabular-nums sm:text-[52px] ${hot ? 'text-lime' : ''}`}>{value}</div>
      <div className="mt-1 text-[13px] text-side">{label}</div>
    </div>
  )
  const step = (delta: number) => updateEvent(next.id, { topicsDone: Math.max(0, Math.min(total, done + delta)) })

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <section aria-label="Odbrojavanje do sledećeg kolokvijuma" className="flex flex-col gap-4 rounded-[24px] bg-night p-5 text-white sm:p-6">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="text-[13px] font-extrabold text-lime">Sledeći {KIND_LABEL[next.kind].toLowerCase()}</h2>
          <p className="text-sm text-side">{shortDateTime(at)}{next.place ? ` · ${next.place}` : ''}</p>
        </div>
        <p className="text-[22px] font-extrabold leading-tight sm:text-[26px]">{next.title}</p>
        <div className="flex gap-2 sm:gap-3" aria-live="polite">
          {box(days, plural(days, 'dan', 'dana', 'dana'), true)}
          {box(pad(hours), plural(hours, 'sat', 'sata', 'sati'))}
          {box(pad(mins), plural(mins, 'minut', 'minuta', 'minuta'))}
        </div>
        {total > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-3 text-sm text-side">
              <span>Spremnost {done}/{total} oblasti</span>
              <span className="flex items-center gap-1">
                <button type="button" onClick={() => step(-1)} aria-label="Jedna oblast manje" className="grid h-8 w-8 place-items-center rounded-lg bg-panel text-white hover:bg-panel-track">−</button>
                <button type="button" onClick={() => step(1)} aria-label="Pređena još jedna oblast" className="grid h-8 w-8 place-items-center rounded-lg bg-panel text-white hover:bg-panel-track">+</button>
                <span className="ml-1 w-10 text-right">{Math.round((done / total) * 100)}%</span>
              </span>
            </div>
            <ProgressBar value={done / total} color="bg-lime" track="bg-panel-track" />
          </div>
        )}
        <p className="text-[15px]">{advice}</p>
      </section>
      {rest.slice(0, 2).map(e => {
        const d = parseLocal(e.at)
        const dl = Math.ceil((d.getTime() - now.getTime()) / 86_400_000)
        const t = e.topicsTotal ?? 0
        return (
          <div key={e.id} className="flex items-center gap-3.5 rounded-[18px] border border-line bg-surface px-[18px] py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-bold">{e.title}</div>
              <div className="truncate text-[13px] text-muted">{shortDateTime(d)}{t ? ` · spremnost ${e.topicsDone ?? 0}/${t}` : ''}</div>
            </div>
            {t > 0 && <div className="hidden w-28 sm:block"><ProgressBar value={(e.topicsDone ?? 0) / t} color="bg-sage" /></div>}
            <div className="w-24 text-right text-lg font-extrabold text-accent-text">{dl} {plural(dl, 'dan', 'dana', 'dana')}</div>
          </div>
        )
      })}
    </div>
  )
}
