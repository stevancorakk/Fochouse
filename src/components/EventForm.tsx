import { useState, type FormEvent } from 'react'
import { useStore } from '../lib/store'
import { EXAM_KINDS, KIND_LABEL, type EventKind } from '../lib/types'
import { addDays, toLocalInput } from '../lib/dates'

export function EventForm({ defaultKind = 'kolokvijum', onDone }: { defaultKind?: EventKind; onDone?: () => void }) {
  const { addEvent } = useStore()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<EventKind>(defaultKind)
  const [at, setAt] = useState(() => {
    const d = addDays(new Date(), 7)
    d.setHours(9, 0, 0, 0)
    return toLocalInput(d)
  })
  const [place, setPlace] = useState('')
  const [topics, setTopics] = useState('10')

  const isExam = EXAM_KINDS.includes(kind)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !at) return
    const n = parseInt(topics, 10)
    addEvent({
      title: title.trim(),
      kind,
      at,
      place: place.trim() || undefined,
      ...(isExam && n > 0 ? { topicsTotal: n, topicsDone: 0 } : {}),
    })
    setTitle('')
    setPlace('')
    onDone?.()
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
        Naziv
        <input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder="npr. Matematika 2 — I kolokvijum" required />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Vrsta
        <select className="field" value={kind} onChange={e => setKind(e.target.value as EventKind)}>
          {(Object.keys(KIND_LABEL) as EventKind[]).map(k => (
            <option key={k} value={k}>{KIND_LABEL[k]}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Datum i vreme
        <input type="datetime-local" className="field" value={at} onChange={e => setAt(e.target.value)} required />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Mesto (opciono)
        <input className="field" value={place} onChange={e => setPlace(e.target.value)} placeholder="sala 56" />
      </label>
      {isExam && (
        <label className="flex flex-col gap-1 text-sm font-medium">
          Broj oblasti u gradivu
          <input type="number" min={0} max={50} className="field" value={topics} onChange={e => setTopics(e.target.value)} />
        </label>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn-primary">Sačuvaj</button>
        {onDone && <button type="button" className="btn-ghost" onClick={onDone}>Otkaži</button>}
      </div>
    </form>
  )
}
