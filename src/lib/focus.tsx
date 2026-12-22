import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { backend } from '../game/backend'
import { useGame } from '../game/GameProvider'
import type { Wallet } from '../game/rules'

/** Koliko sekundi smeš da budeš van aplikacije u strogom režimu pre nego što sesija "pregori" */
export const GRACE_SECONDS = 10

const KEY = 'fochouse-active-session'

export interface ActiveSession {
  /** id sesije na serveru */
  id: string
  subject: string
  planned: number
  startedAt: number
  endsAt: number
  awaySince: number | null
  strict: boolean
}

export type FocusResult = { kind: 'done' | 'failed' | 'quit'; minutes: number; subject: string; reward: Wallet } | null

function loadActive(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as ActiveSession) : null
  } catch {
    return null
  }
}

let audio: AudioContext | null = null
function primeAudio() {
  try { audio ??= new AudioContext(); void audio.resume() } catch { /* nema zvuka */ }
}
function beep() {
  try {
    const ctx = audio ?? new AudioContext()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.2, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2)
    o.connect(g).connect(ctx.destination)
    o.start(); o.stop(ctx.currentTime + 1.2)
  } catch { /* nema zvuka */ }
}

function useFocusValue() {
  const game = useGame()
  const [active, setActive] = useState<ActiveSession | null>(loadActive)
  const [result, setResult] = useState<FocusResult>(null)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const activeRef = useRef(active)
  const finishing = useRef(false)
  useEffect(() => { activeRef.current = active }, [active])

  useEffect(() => {
    try {
      if (active) localStorage.setItem(KEY, JSON.stringify(active))
      else localStorage.removeItem(KEY)
    } catch { /* ignore */ }
  }, [active])

  const finish = useCallback(async (kind: 'done' | 'failed' | 'quit') => {
    const a = activeRef.current
    if (!a || finishing.current) return
    finishing.current = true
    try {
      const r = await backend.finishSession(a.id, kind === 'done')
      setActive(null)
      setResult({ kind: kind === 'done' && !r.completed ? 'quit' : kind, minutes: r.minutes, subject: a.subject, reward: r.reward })
      if (kind === 'done') beep()
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      await game.refresh()
    } catch (e) {
      game.setToast({ kind: 'error', text: e instanceof Error ? e.message : 'Sesija nije sačuvana.' })
      if (e instanceof Error && /ne postoji|završena/.test(e.message)) setActive(null)
    } finally {
      finishing.current = false
    }
  }, [game])

  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [active])

  // Kraj sesije (mala rezerva da server sigurno izbroji sve minute)
  useEffect(() => {
    if (active && now >= active.endsAt + 1500 && active.awaySince === null) void finish('done')
  }, [now, active, finish])

  // Strogi režim: napuštanje prozora
  useEffect(() => {
    const onVis = () => {
      const a = activeRef.current
      if (!a || !a.strict) return
      if (document.hidden) setActive({ ...a, awaySince: Date.now() })
      else if (a.awaySince !== null) {
        if ((Date.now() - a.awaySince) / 1000 > GRACE_SECONDS) void finish('failed')
        else setActive({ ...a, awaySince: null })
      }
    }
    document.addEventListener('visibilitychange', onVis)
    if (!document.hidden) onVis()
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [finish])

  // Preostalo vreme u naslovu kartice
  useEffect(() => {
    if (!active) { document.title = 'Fochouse'; return }
    const left = Math.max(0, active.endsAt - now)
    document.title = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')} · ${active.subject}`
  }, [active, now])

  const start = async (subject: string, planned: number, strict: boolean) => {
    primeAudio()
    setBusy(true)
    try {
      const subj = subject.trim() || 'Učenje'
      const r = await backend.startSession(planned, strict, subj)
      const t = Date.now()
      setResult(null)
      setActive({ id: r.id, subject: subj, planned, startedAt: t, endsAt: t + planned * 60000, awaySince: null, strict })
      return true
    } catch (e) {
      game.setToast({ kind: 'error', text: e instanceof Error ? e.message : 'Sesija nije pokrenuta.' })
      return false
    } finally {
      setBusy(false)
    }
  }

  return {
    active, result, now, busy,
    remainingMs: active ? Math.max(0, active.endsAt - now) : 0,
    start,
    quit: () => finish('quit'),
    dismissResult: () => setResult(null),
  }
}

type Focus = ReturnType<typeof useFocusValue>
const FocusContext = createContext<Focus | null>(null)

export function FocusProvider({ children }: { children: ReactNode }) {
  const v = useFocusValue()
  return <FocusContext.Provider value={v}>{children}</FocusContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFocus(): Focus {
  const f = useContext(FocusContext)
  if (!f) throw new Error('useFocus mora biti unutar FocusProvider')
  return f
}
