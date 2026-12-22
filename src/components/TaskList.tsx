import { useState, type FormEvent } from 'react'
import { useStore } from '../lib/store'
import type { Area } from '../lib/types'
import { taskDay } from '../lib/stats'
import { XIcon } from './ui'

interface Props {
  area: Area
  /**
   * Za fakultet: dan (YYYY-MM-DD) za koji se prikazuju i dodaju zadaci.
   * Bez njega lista nije vezana za datum (posao).
   */
  day?: string
  /** Prikaži i nezavršene zadatke iz prethodnih dana, označene sa "kasni" */
  showOverdue?: boolean
  withTag?: boolean
  limit?: number
}

export function TaskList({ area, day, showOverdue = false, withTag = false, limit }: Props) {
  const { data, addTask, toggleTask, removeTask } = useStore()
  const [text, setText] = useState('')
  const [tag, setTag] = useState('')

  const mine = data.tasks.filter(t => t.area === area)
  const forDay = day ? mine.filter(t => taskDay(t) === day) : mine
  const overdue = day && showOverdue ? mine.filter(t => !t.done && taskDay(t) < day) : []
  // Zakasneli prvo, pa nezavršeni, pa završeni na kraju
  const sorted = [...overdue, ...forDay.filter(t => !t.done), ...forDay.filter(t => t.done)]
  const shown = limit ? sorted.slice(0, limit) : sorted
  const hidden = sorted.length - shown.length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    addTask(text.trim(), area, { tag: tag.trim().toUpperCase() || undefined, date: day })
    setText('')
  }

  const id = `${area}-${day ?? 'all'}`

  return (
    <div className="flex flex-col gap-1">
      {shown.length === 0 && <p className="py-2 text-sm text-muted">Nema zadataka{day ? ' za ovaj dan' : ''}. Dodaj prvi ispod.</p>}
      <ul className="flex flex-col">
        {shown.map(t => {
          const late = day !== undefined && !t.done && taskDay(t) < day
          return (
            <li key={t.id} className="group flex min-h-[44px] items-center gap-3 py-1">
              <label className="flex flex-1 cursor-pointer items-center gap-3 text-[15px]">
                <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} className="h-5 w-5 flex-none accent-accent" />
                <span className={t.done ? 'text-faint line-through' : ''}>{t.text}</span>
              </label>
              {late && <span className="rounded-md bg-warn-bg px-2 py-1 text-xs font-semibold text-warn-fg">kasni</span>}
              {t.tag && <span className="rounded-md bg-accent-soft px-2 py-1 text-xs font-semibold text-accent-text">{t.tag}</span>}
              <button
                type="button"
                onClick={() => removeTask(t.id)}
                aria-label={`Obriši: ${t.text}`}
                className="grid h-9 w-9 flex-none place-items-center rounded-lg text-muted opacity-0 hover:bg-ground focus:opacity-100 group-hover:opacity-100"
              >
                <XIcon />
              </button>
            </li>
          )
        })}
      </ul>
      {hidden > 0 && <p className="text-sm text-muted">+ još {hidden}</p>}
      <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`new-${id}`}>Novi zadatak</label>
        <input
          id={`new-${id}`}
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Novi zadatak…"
          className="field min-w-0 flex-[1_1_100px]"
        />
        {withTag && (
          <>
            <label className="sr-only" htmlFor={`tag-${id}`}>Oznaka predmeta (opciono)</label>
            <input id={`tag-${id}`} value={tag} onChange={e => setTag(e.target.value)} placeholder="Predmet" className="field w-[84px]" maxLength={8} />
          </>
        )}
        <button type="submit" className="btn-primary px-4" disabled={!text.trim()}>
          Dodaj
        </button>
      </form>
    </div>
  )
}
