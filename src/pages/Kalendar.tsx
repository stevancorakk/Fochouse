import { useState } from 'react'
import { useStore } from '../lib/store'
import { addDays, dayKey, monthName, parseLocal, startOfWeek, timeHM } from '../lib/dates'
import { eventsOnDay } from '../lib/stats'
import type { EventKind } from '../lib/types'
import { EventForm } from '../components/EventForm'
import { Card, PageTitle } from '../components/ui'

const KIND_DOT: Record<EventKind, string> = {
  kolokvijum: 'bg-heat',
  ispit: 'bg-[#B42318]',
  lab: 'bg-accent',
  rok: 'bg-[#7C3AED]',
  ostalo: 'bg-muted',
}

const HEAD = ['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned']

export function Kalendar() {
  const { data } = useStore()
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selected, setSelected] = useState(dayKey(new Date()))
  const today = dayKey(new Date())

  const gridStart = startOfWeek(cursor)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))
  const dayEvents = eventsOnDay(data.events, selected)

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Kalendar" kicker="Sve obaveze na jednom mestu" />
      <div className="flex flex-wrap gap-5">
        <section className="card flex-[2_1_520px]" aria-label="Mesečni kalendar">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">
              {monthName(cursor.getMonth())[0].toUpperCase() + monthName(cursor.getMonth()).slice(1)} {cursor.getFullYear()}
            </h2>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost w-11 px-0" aria-label="Prethodni mesec" onClick={() => shift(-1)}>‹</button>
              <button type="button" className="btn-ghost w-11 px-0" aria-label="Sledeći mesec" onClick={() => shift(1)}>›</button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
            {HEAD.map(h => <div key={h} className="py-1">{h}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map(d => {
              const key = dayKey(d)
              const evs = eventsOnDay(data.events, key)
              const inMonth = d.getMonth() === cursor.getMonth()
              const sel = key === selected
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(key)}
                  aria-pressed={sel}
                  aria-label={`${d.getDate()}. ${monthName(d.getMonth())}${evs.length ? `, ${evs.length} obaveza` : ''}`}
                  className={`flex min-h-[64px] flex-col items-start gap-1 rounded-xl p-2 text-left transition-colors ${sel ? 'bg-ink text-ground' : key === today ? 'bg-accent-soft' : 'hover:bg-ground'} ${inMonth ? '' : 'opacity-40'}`}
                >
                  <span className="text-sm font-semibold">{d.getDate()}</span>
                  <span className="flex flex-wrap gap-1">
                    {evs.map(e => <span key={e.id} className={`h-2 w-2 rounded-full ${KIND_DOT[e.kind]}`} />)}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted" aria-hidden="true">
            {(Object.keys(KIND_DOT) as EventKind[]).map(k => (
              <span key={k} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${KIND_DOT[k]}`} />{k}</span>
            ))}
          </div>
        </section>

        <div className="flex flex-[1_1_340px] flex-col gap-5">
          <Card label={`${parseLocal(selected).getDate()}. ${monthName(parseLocal(selected).getMonth())}`}>
            {dayEvents.length === 0 ? (
              <p className="text-sm text-muted">Slobodan dan.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {dayEvents.map(e => (
                  <li key={e.id} className="flex items-center gap-3 text-[15px]">
                    <span className={`h-2.5 w-2.5 flex-none rounded-full ${KIND_DOT[e.kind]}`} />
                    <span className="w-12 text-muted">{timeHM(parseLocal(e.at))}</span>
                    <span>{e.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card label="Nova obaveza">
            <EventForm defaultKind="ostalo" />
          </Card>
        </div>
      </div>
    </div>
  )
}
