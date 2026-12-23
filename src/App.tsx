import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { FocusProvider, useFocus } from './lib/focus'
import { useApplyTheme } from './lib/theme'
import { GameProvider, useGame } from './game/GameProvider'
import { Logo, LogoMark } from './components/Logo'
import { Home } from './pages/Home'
import { Focus } from './pages/Focus'
import { Posed } from './pages/Posed'
import { Grupa } from './pages/Grupa'
import { Fakultet } from './pages/Fakultet'
import { Kalendar } from './pages/Kalendar'
import { Podesavanja } from './pages/Podesavanja'
import { Login } from './pages/Login'
import { HOUSE } from './game/rules'
import { Avatar } from './components/Avatar'
import { useChatUnread } from './lib/chatRead'

export type Page = 'pocetna' | 'fokus' | 'posed' | 'grupa' | 'fakultet' | 'kalendar' | 'podesavanja'

const ICON: Record<string, string> = {
  pocetna: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  fokus: 'M12 7v5l3 2M12 22a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 2h6',
  posed: 'M3 21h18M5 21V10l7-6 7 6v11M10 21v-5h4v5',
  grupa: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c.7-3.9 3.5-6 7-6s6.3 2.1 7 6M17 11a3 3 0 1 0 0-6M17.5 15c2.4.4 4 2.3 4.5 6',
  fakultet: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
  kalendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
}
function NavIcon({ id }: { id: string }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[id]} /></svg>
}

const NAV: { id: Page; label: string; short: string }[] = [
  { id: 'pocetna', label: 'Početna', short: 'Početna' },
  { id: 'fokus', label: 'Fokus', short: 'Fokus' },
  { id: 'posed', label: 'Moj posed', short: 'Posed' },
  { id: 'grupa', label: 'Grupa', short: 'Grupa' },
  { id: 'fakultet', label: 'Fakultet', short: 'Fakultet' },
  { id: 'kalendar', label: 'Kalendar', short: 'Kalendar' },
]
const ALL = [...NAV.map(n => n.id), 'podesavanja'] as string[]
const pageFromHash = (): Page => {
  const h = window.location.hash.replace(/^#\/?/, '')
  return ALL.includes(h) ? (h as Page) : 'pocetna'
}

function Toaster() {
  const { toast, setToast } = useGame()
  if (!toast) return null
  return (
    <div role="status" className={`fixed bottom-5 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl px-5 py-3 text-[15px] font-bold shadow-lg ${toast.kind === 'ok' ? 'bg-night text-white' : 'bg-warn-bg text-warn-fg'}`}>
      {toast.text}
      <button type="button" onClick={() => setToast(null)} aria-label="Zatvori poruku" className="text-lg opacity-70 hover:opacity-100">×</button>
    </div>
  )
}

function Shell() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const focus = useFocus()
  const game = useGame()
  const { data } = useStore()
  useApplyTheme(data.settings.theme)

  useEffect(() => {
    const onHash = () => setPage(pageFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (p: Page) => { window.location.hash = p; setPage(p); window.scrollTo(0, 0) }
  const current: Page = focus.active ? 'fokus' : page
  const inSession = !!focus.active
  const me = game.state!.profile
  const unread = useChatUnread(me.id, game.group?.id, game.group?.lastMessageId)
  const dot = (id: Page) => id === 'grupa' && unread && current !== 'grupa'

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {!inSession && (
        <>
          {/* Računar: meni sa strane */}
          <nav aria-label="Glavni meni" className="sticky top-0 hidden h-screen w-[232px] flex-none flex-col gap-1 border-r border-line bg-surface px-4 py-7 lg:flex">
            <div className="px-2.5 pb-6"><Logo /></div>
            {NAV.map(n => (
              <a key={n.id} href={`#${n.id}`} aria-current={current === n.id ? 'page' : undefined}
                onClick={e => { e.preventDefault(); go(n.id) }}
                className={`flex items-center gap-3 rounded-[14px] px-3.5 py-2.5 font-semibold no-underline transition-colors ${current === n.id ? 'bg-accent font-bold text-white dark:bg-lime dark:text-[#2B2E1C]' : 'text-ink hover:bg-ground'}`}>
                <NavIcon id={n.id} />{n.label}
                {dot(n.id) && <span className="ml-auto h-2.5 w-2.5 rounded-full bg-[#D92D20]" aria-label="nove poruke u četu" />}
              </a>
            ))}
            <div className="mt-auto">
              <a href="#podesavanja" onClick={e => { e.preventDefault(); go('podesavanja') }} aria-current={current === 'podesavanja' ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded-[14px] p-2.5 no-underline ${current === 'podesavanja' ? 'bg-accent-soft' : 'bg-ground hover:bg-accent-soft'}`}>
                <Avatar name={me.username} src={me.avatar} size={36} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{me.username}</span>
                  <span className="block truncate text-xs text-muted">{HOUSE[me.houseLevel].name}{game.group ? ` · ${game.group.name}` : ''}</span>
                </span>
              </a>
            </div>
          </nav>

          {/* Telefon i tablet: zaglavlje gore i meni dole */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden" style={{ paddingTop: 'max(0.625rem, env(safe-area-inset-top))' }}>
            <Logo />
            <a href="#podesavanja" onClick={e => { e.preventDefault(); go('podesavanja') }} aria-label="Podešavanja i nalog"
              className="rounded-full"><Avatar name={me.username} src={me.avatar} size={40} /></a>
          </header>
          <nav aria-label="Glavni meni" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-surface/95 backdrop-blur lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
            {NAV.map(n => (
              <a key={n.id} href={`#${n.id}`} aria-current={current === n.id ? 'page' : undefined}
                onClick={e => { e.preventDefault(); go(n.id) }}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold no-underline ${current === n.id ? 'text-accent-text' : 'text-muted'}`}>
                <span className={`relative grid h-7 w-12 place-items-center rounded-full ${current === n.id ? 'bg-accent-soft' : ''}`}>
                  <NavIcon id={n.id} />
                  {dot(n.id) && <span className="absolute right-2 top-0 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[#D92D20]" aria-label="nove poruke u četu" />}
                </span>
                {n.short}
              </a>
            ))}
          </nav>
        </>
      )}
      <main className={`min-w-0 flex-1 px-4 pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8 ${inSession ? 'mx-auto max-w-5xl pb-8' : 'pb-28'}`}>
        {game.mode === 'demo' && !inSession && (
          <p className="mx-auto mb-4 max-w-[1240px] rounded-xl bg-accent-soft px-4 py-2 text-[13px] text-accent-text">
            Demo režim: sve se čuva samo u ovom pregledaču, a prijatelji u grupi su izmišljeni.
          </p>
        )}
        <div className="mx-auto max-w-[1240px]">
          {current === 'pocetna' && <Home go={go} />}
          {current === 'fokus' && <Focus />}
          {current === 'posed' && <Posed />}
          {current === 'grupa' && <Grupa />}
          {current === 'fakultet' && <Fakultet />}
          {current === 'kalendar' && <Kalendar />}
          {current === 'podesavanja' && <Podesavanja />}
        </div>
      </main>
    </div>
  )
}

function Gate() {
  const game = useGame()
  if (game.status === 'loading') {
    return <div className="grid min-h-screen place-items-center"><div className="flex items-center gap-3 text-lg font-bold text-muted"><LogoMark size={36} />Učitavanje…</div></div>
  }
  if (game.status === 'signedOut' || !game.state || !game.user) return <><Login /><Toaster /></>
  return (
    <StoreProvider key={game.user.id} userId={game.user.id}>
      <FocusProvider>
        <Shell />
        <Toaster />
      </FocusProvider>
    </StoreProvider>
  )
}

export default function App() {
  return (
    <GameProvider>
      <Gate />
    </GameProvider>
  )
}
