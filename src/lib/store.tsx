import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppData, Area, CalEvent, Settings, Task } from './types'
import { addDays, dayKey, toLocalInput } from './dates'
import { backend } from '../game/backend'

/**
 * Lični podaci (zadaci, kolokvijumi, podešavanja): vidi ih samo vlasnik naloga.
 * Čuvaju se u pregledaču i, u pravom režimu, uz nalog na serveru.
 */

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

function emptyData(): AppData {
  return { version: 1, settings: { name: '', dailyGoalMin: 240, theme: 'system' }, events: [], tasks: [] }
}

/** Primer kolokvijuma i zadataka za demo režim */
function sampleData(): AppData {
  const now = new Date()
  const at = (days: number, h: number, m = 0) => {
    const d = addDays(now, days)
    d.setHours(h, m, 0, 0)
    return toLocalInput(d)
  }
  const today = dayKey(now)
  const iso = now.toISOString()
  return {
    ...emptyData(),
    events: [
      { id: uid(), title: 'Matematika 2 — I kolokvijum', kind: 'kolokvijum', at: at(18, 9), place: 'sala 56', topicsTotal: 10, topicsDone: 6 },
      { id: uid(), title: 'OE2 — kolokvijum', kind: 'kolokvijum', at: at(25, 12), topicsTotal: 8, topicsDone: 2 },
      { id: uid(), title: 'Programiranje 2 — ispit', kind: 'ispit', at: at(35, 10), topicsTotal: 12, topicsDone: 1 },
      { id: uid(), title: 'Lab vežba OE2', kind: 'lab', at: at(0, 14) },
      { id: uid(), title: 'Domaći iz Programiranja', kind: 'rok', at: at(2, 23, 59) },
    ],
    tasks: [
      { id: uid(), text: 'Uraditi 5 zadataka sa starih kolokvijuma', done: false, area: 'fakultet', tag: 'MAT2', date: today, createdAt: iso },
      { id: uid(), text: 'Pregledati predavanje 9', done: false, area: 'fakultet', tag: 'OE2', date: today, createdAt: iso },
    ],
  }
}

function normalize(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null
  const saved = raw as Partial<AppData>
  const base = emptyData()
  return { ...base, ...saved, settings: { ...base.settings, ...saved.settings }, tasks: saved.tasks ?? [], events: saved.events ?? [] }
}

const keyFor = (userId: string) => `fochouse-data-${userId}`

function loadLocal(userId: string): AppData | null {
  try {
    const raw = localStorage.getItem(keyFor(userId))
    return raw ? normalize(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

function useStoreValue(userId: string) {
  const [data, setData] = useState<AppData>(() => loadLocal(userId) ?? (backend.mode === 'demo' ? sampleData() : emptyData()))
  const loadedRemote = useRef(false)

  // Pri prijavi: podaci sa servera imaju prednost (npr. drugi uređaj)
  useEffect(() => {
    let alive = true
    backend.loadUserData().then(remote => {
      const r = normalize(remote)
      if (alive && r) setData(r)
      loadedRemote.current = true
    }).catch(() => { loadedRemote.current = true })
    return () => { alive = false }
  }, [userId])

  // Čuvanje: odmah lokalno, a na server posle kratke pauze
  useEffect(() => {
    try { localStorage.setItem(keyFor(userId), JSON.stringify(data)) } catch { /* ignore */ }
    if (!loadedRemote.current) return
    const t = setTimeout(() => { void backend.saveUserData(data).catch(() => {}) }, 1200)
    return () => clearTimeout(t)
  }, [data, userId])

  return useMemo(() => {
    const patch = (fn: (d: AppData) => AppData) => setData(fn)
    return {
      data,
      addTask: (text: string, area: Area, extra: Partial<Task> = {}) =>
        patch(d => ({ ...d, tasks: [...d.tasks, { id: uid(), text, area, done: false, createdAt: new Date().toISOString(), ...extra }] })),
      toggleTask: (id: string) =>
        patch(d => ({ ...d, tasks: d.tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t)) })),
      removeTask: (id: string) => patch(d => ({ ...d, tasks: d.tasks.filter(t => t.id !== id) })),
      clearDone: (area: Area) => patch(d => ({ ...d, tasks: d.tasks.filter(t => !(t.area === area && t.done)) })),
      addEvent: (e: Omit<CalEvent, 'id'>) => patch(d => ({ ...d, events: [...d.events, { ...e, id: uid() }] })),
      updateEvent: (id: string, p: Partial<CalEvent>) =>
        patch(d => ({ ...d, events: d.events.map(e => (e.id === id ? { ...e, ...p } : e)) })),
      removeEvent: (id: string) => patch(d => ({ ...d, events: d.events.filter(e => e.id !== id) })),
      updateSettings: (s: Partial<Settings>) => patch(d => ({ ...d, settings: { ...d.settings, ...s } })),
      resetAll: () => setData(emptyData()),
    }
  }, [data])
}

type Store = ReturnType<typeof useStoreValue>
const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const store = useStoreValue(userId)
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore(): Store {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore mora biti unutar StoreProvider')
  return s
}

/** Sat koji se osvežava na zadati interval (ms) */
// eslint-disable-next-line react-refresh/only-export-components
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}
