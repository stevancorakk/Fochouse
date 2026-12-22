import { useState } from 'react'
import { useNow, useStore } from '../lib/store'
import { upcomingExams } from '../lib/stats'
import { addDays, dayKey, longDate, parseLocal, plural, shortDateTime } from '../lib/dates'
import { KIND_LABEL } from '../lib/types'
import { EventForm } from '../components/EventForm'
import { TaskList } from '../components/TaskList'
import { Card, PageTitle, ProgressBar, XIcon } from '../components/ui'

export function Fakultet() {
  const { data, removeEvent, updateEvent } = useStore()
  const now = useNow(60_000)
  const exams = upcomingExams(data.events, now)
  const today = dayKey(now)
  const [day, setDay] = useState(today)
  const shiftDay = (n: number) => setDay(dayKey(addDays(parseLocal(day), n)))
  const dayLabel = day === today ? 'Danas' : day === dayKey(addDays(now, 1)) ? 'Sutra' : day === dayKey(addDays(now, -1)) ? 'Juče' : longDate(parseLocal(day))

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Fakultet" kicker="Kolokvijumi, ispiti i obaveze" />

      <div className="flex flex-wrap gap-5">
        <Card label="Predstojeći kolokvijumi i ispiti" className="flex-[2_1_480px]">
          {exams.length === 0 && <p className="text-sm text-muted">Ništa zakazano. Dodaj prvi kolokvijum desno.</p>}
          <ul className="flex flex-col gap-3">
            {exams.map(e => {
              const at = parseLocal(e.at)
              const days = Math.ceil((at.getTime() - now.getTime()) / 86_400_000)
              const total = e.topicsTotal ?? 0
              const done = e.topicsDone ?? 0
              return (
                <li key={e.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{e.title}</p>
                      <p className="text-sm text-muted">
                        {KIND_LABEL[e.kind]} · {shortDateTime(at)}
                        {e.place ? ` · ${e.place}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-sm font-semibold ${days <= 7 ? 'bg-warn-bg text-warn-fg' : 'bg-ground text-body'}`}>
                        još {days} {plural(days, 'dan', 'dana', 'dana')}
                      </span>
                      <button type="button" aria-label={`Obriši ${e.title}`} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-ground" onClick={() => removeEvent(e.id)}>
                        <XIcon />
                      </button>
                    </div>
                  </div>
                  {total > 0 && (
                    <div className="flex items-center gap-3">
                      <div className="flex-1"><ProgressBar value={done / total} /></div>
                      <span className="w-16 text-right text-sm text-body">{done}/{total}</span>
                      <button type="button" aria-label="Jedna oblast manje" className="btn-ghost h-9 min-h-0 w-9 px-0" onClick={() => updateEvent(e.id, { topicsDone: Math.max(0, done - 1) })}>−</button>
                      <button type="button" aria-label="Pređena još jedna oblast" className="btn-ghost h-9 min-h-0 w-9 px-0" onClick={() => updateEvent(e.id, { topicsDone: Math.min(total, done + 1) })}>+</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>

        <Card label="Dodaj kolokvijum ili obavezu" className="flex-[1_1_340px]">
          <EventForm />
        </Card>
      </div>

      <Card
        label="Zadaci po danima"
        right={
          <div className="flex items-center gap-2">
            <button type="button" className="btn-ghost h-10 min-h-0 w-10 px-0" aria-label="Prethodni dan" onClick={() => shiftDay(-1)}>‹</button>
            <label className="sr-only" htmlFor="task-day">Izaberi dan</label>
            <input id="task-day" type="date" className="field min-h-[40px]" value={day} onChange={e => e.target.value && setDay(e.target.value)} />
            <button type="button" className="btn-ghost h-10 min-h-0 w-10 px-0" aria-label="Sledeći dan" onClick={() => shiftDay(1)}>›</button>
            {day !== today && <button type="button" className="btn-ghost min-h-[40px] px-3 text-sm" onClick={() => setDay(today)}>Danas</button>}
          </div>
        }
      >
        <p className="font-display text-xl font-semibold">{dayLabel}</p>
        <TaskList key={day} area="fakultet" withTag day={day} showOverdue={day === today} />
      </Card>
    </div>
  )
}
