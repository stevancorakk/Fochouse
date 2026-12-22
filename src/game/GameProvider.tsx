import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { backend } from './backend'
import {
  LIGHTS_MIN, belgradeDay, bestStreak, currentStreak, isLegend, legendProgress,
  type Bonuses, type LegendKind, type LegendProgress,
} from './rules'
import { GameError, type GroupInfo, type MyState } from './types'

export interface Toast { kind: 'ok' | 'error'; text: string }

function useGameValue() {
  const [status, setStatus] = useState<'loading' | 'signedOut' | 'ready'>('loading')
  const [user, setUser] = useState<{ id: string; username: string } | null>(null)
  const [state, setState] = useState<MyState | null>(null)
  const [group, setGroup] = useState<GroupInfo | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

  const refreshGroup = useCallback(async () => {
    try { setGroup(await backend.group()) } catch { /* grupa nije presudna */ }
  }, [])

  const refresh = useCallback(async () => {
    const s = await backend.load()
    setState(s)
    if (s.profile.groupId) await refreshGroup()
    else setGroup(null)
  }, [refreshGroup])

  const boot = useCallback(async () => {
    try {
      const u = await backend.currentUser()
      setUser(u)
      if (!u) { setStatus('signedOut'); return }
      await backend.claimSeasonRewards().catch(() => {})
      await refresh()
      setStatus('ready')
    } catch (e) {
      setToast({ kind: 'error', text: e instanceof Error ? e.message : 'Greška pri učitavanju.' })
      setStatus('signedOut')
    }
  }, [refresh])

  useEffect(() => { void boot() }, [boot])

  // Grupa se osvežava svakog minuta (svetla i sati drugih)
  useEffect(() => {
    if (status !== 'ready' || !state?.profile.groupId) return
    const t = setInterval(() => void refreshGroup(), 60_000)
    return () => clearInterval(t)
  }, [status, state?.profile.groupId, refreshGroup])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])

  /** Pokreni akciju, prikaži poruku i osveži stanje. Vraća true ako je uspelo. */
  const act = useCallback(async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      if (ok) setToast({ kind: 'ok', text: ok })
      await refresh()
      return true
    } catch (e) {
      setToast({ kind: 'error', text: e instanceof GameError || e instanceof Error ? e.message : 'Nešto nije u redu.' })
      return false
    }
  }, [refresh])

  const signIn = async (u: string, p: string) => { await backend.signIn(u, p); await boot() }
  const signUp = async (u: string, p: string) => { await backend.signUp(u, p); await boot() }
  const signOut = async () => { await backend.signOut(); setState(null); setGroup(null); setUser(null); setStatus('signedOut') }

  const derived = useMemo(() => {
    const sessions = state?.sessions ?? []
    const today = belgradeDay(Date.now())
    const litDays = new Set(sessions.filter(s => s.completed && s.minutes >= LIGHTS_MIN).map(s => belgradeDay(s.start)))
    const placed = (state?.parcels ?? []).map(p => p.building).filter(isLegend) as LegendKind[]
    const bonuses: Bonuses = {
      gardens: (state?.parcels ?? []).filter(p => p.building === 'garden').length,
      solars: (state?.parcels ?? []).filter(p => p.building === 'solar').length,
      libraries: (state?.parcels ?? []).filter(p => p.building === 'library').length,
      legends: placed,
    }
    const best = bestStreak(litDays)
    const legends: LegendProgress[] = state ? legendProgress(state.profile.totalMin, best, state.profile.championCount) : []
    const todayMin = sessions.filter(s => belgradeDay(s.start) === today).reduce((a, s) => a + s.minutes, 0)
    return {
      today, litDays, placed, bonuses, legends, best, todayMin,
      lit: litDays.has(today),
      streak: currentStreak(litDays, today, placed.includes('golubac')),
    }
  }, [state])

  return { status, user, state, group, toast, setToast, refresh, refreshGroup, act, signIn, signUp, signOut, derived, mode: backend.mode }
}

type Game = ReturnType<typeof useGameValue>
const Ctx = createContext<Game | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const v = useGameValue()
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGame(): Game {
  const g = useContext(Ctx)
  if (!g) throw new Error('useGame mora biti unutar GameProvider')
  return g
}
