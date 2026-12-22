export type Area = 'fakultet' | 'posao'

export interface Task {
  id: string
  text: string
  done: boolean
  area: Area
  /** Kratka oznaka predmeta, npr. "MAT2" */
  tag?: string
  /** Datum u formatu YYYY-MM-DD (opciono) */
  date?: string
  createdAt: string
}

export type EventKind = 'kolokvijum' | 'ispit' | 'lab' | 'rok' | 'ostalo'

export interface CalEvent {
  id: string
  title: string
  kind: EventKind
  /** Lokalni datum i vreme, ISO bez zone: YYYY-MM-DDTHH:mm */
  at: string
  place?: string
  /** Za kolokvijume i ispite: koliko oblasti ima gradivo i koliko je pređeno */
  topicsTotal?: number
  topicsDone?: number
}

export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  name: string
  dailyGoalMin: number
  theme: Theme
}

export interface AppData {
  version: 1
  tasks: Task[]
  events: CalEvent[]
  settings: Settings
}

export const EXAM_KINDS: EventKind[] = ['kolokvijum', 'ispit']

export const KIND_LABEL: Record<EventKind, string> = {
  kolokvijum: 'Kolokvijum',
  ispit: 'Ispit',
  lab: 'Lab vežba',
  rok: 'Rok',
  ostalo: 'Ostalo',
}
