import type { CalEvent, Task } from './types'

interface SessionLike { start: string; minutes: number; completed: boolean }
import { EXAM_KINDS } from './types'
import { addDays, dayKey, parseLocal, startOfWeek } from './dates'

/** Minuti učenja po danu (samo završene sesije) */
export function minutesByDay(sessions: SessionLike[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const s of sessions) {
    if (s.minutes <= 0) continue
    const k = dayKey(new Date(s.start))
    m.set(k, (m.get(k) ?? 0) + s.minutes)
  }
  return m
}

/** Uzastopni dani sa učenjem; danas se računa ako je bilo učenja, inače se kreće od juče */
export function currentStreak(byDay: Map<string, number>, today: Date): number {
  let d = byDay.has(dayKey(today)) ? today : addDays(today, -1)
  let n = 0
  while (byDay.has(dayKey(d))) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function longestStreak(byDay: Map<string, number>): number {
  const keys = [...byDay.keys()].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const k of keys) {
    run = prev && dayKey(addDays(new Date(`${prev}T12:00`), 1)) === k ? run + 1 : 1
    best = Math.max(best, run)
    prev = k
  }
  return best
}

export interface HeatCell {
  key: string
  minutes: number
  level: 0 | 1 | 2 | 3 | 4
  future: boolean
}

/** Mreža za poslednjih N nedelja: kolone su nedelje (pon–ned) */
export function heatmap(byDay: Map<string, number>, today: Date, weeks = 20): HeatCell[] {
  const start = addDays(startOfWeek(today), -(weeks - 1) * 7)
  const cells: HeatCell[] = []
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i)
    const key = dayKey(d)
    const minutes = byDay.get(key) ?? 0
    const level = minutes === 0 ? 0 : minutes < 60 ? 1 : minutes < 120 ? 2 : minutes < 180 ? 3 : 4
    cells.push({ key, minutes, level, future: d > today })
  }
  return cells
}

/** Sledeći kolokvijum ili ispit u budućnosti */
export function upcomingExams(events: CalEvent[], now: Date): CalEvent[] {
  return events
    .filter(e => EXAM_KINDS.includes(e.kind) && parseLocal(e.at) > now)
    .sort((a, b) => a.at.localeCompare(b.at))
}

export function eventsOnDay(events: CalEvent[], key: string): CalEvent[] {
  return events.filter(e => e.at.startsWith(key)).sort((a, b) => a.at.localeCompare(b.at))
}

/** Dan zadatka; stari zadaci bez datuma pripadaju danu kad su napravljeni */
export const taskDay = (t: Task): string => t.date ?? dayKey(new Date(t.createdAt))
