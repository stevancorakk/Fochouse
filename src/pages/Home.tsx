import { useMemo } from 'react'
import { useNow, useStore } from '../lib/store'
import { useFocus } from '../lib/focus'
import { useGame } from '../game/GameProvider'
import { quoteOfDay } from '../lib/quotes'
import { dayKey, formatMinutes, greeting, longDate } from '../lib/dates'
import { HOUSE, canAfford, daysLeftInSeason, type HouseLevel } from '../game/rules'
import { houseSvg } from '../game/iso'
import { Countdown } from '../components/Countdown'
import { StudyChart } from '../components/StudyChart'
import { TaskList } from '../components/TaskList'
import { IsoArt, RewardLine } from '../components/game'
import { Card, PageTitle, ProgressBar } from '../components/ui'
import type { Page } from '../App'

export function Home({ go }: { go: (p: Page) => void }) {
  const { data } = useStore()
  const focus = useFocus()
  const game = useGame()
  const now = useNow(60_000)
  const today = dayKey(now)
  const quote = quoteOfDay(now)
  const st = game.state!
  const { profile, sessions } = st
  const d = game.derived
  const goal = data.settings.dailyGoalMin
  const art = useMemo(() => houseSvg(profile.houseLevel, d.lit, 22, { decor: profile.decor, trophies: profile.trophies.map(t => t.kind) }), [profile.houseLevel, d.lit, profile.decor, profile.trophies])

  const nextLevel = profile.houseLevel < 4 ? ((profile.houseLevel + 1) as HouseLevel) : null
  const members = [...(game.group?.members ?? [])].sort((a, b) => b.seasonMin - a.seasonMin)
  const myRank = members.findIndex(m => m.id === profile.id)

  return (
    <div className="flex flex-col gap-4">
      <PageTitle kicker={longDate(now)} title={`${greeting(now)}, ${profile.username}`}>
        <button type="button" className="btn-primary min-h-[50px] text-base" onClick={() => go('fokus')}>
          {focus.active ? 'Nastavi fokus' : 'Započni fokus'}
        </button>
      </PageTitle>

      <section aria-label="Citat dana" className="flex flex-wrap items-baseline gap-x-5 gap-y-1 rounded-[22px] bg-accent-soft px-6 py-[18px]">
        <h2 className="text-[13px] font-extrabold text-accent-text">Citat dana</h2>
        <blockquote className="m-0 flex-[1_1_360px] text-xl font-semibold leading-snug">„{quote.text}”</blockquote>
        <p className="text-[15px] text-muted">— {quote.author}</p>
      </section>

      <div className="flex flex-wrap gap-4">
        <div className="min-w-0 flex-[1.35_1_460px]"><Countdown onAdd={() => go('fakultet')} /></div>

        <Card label="Moj posed" className="flex-[1_1_300px]" right={<span className={`text-[13px] font-bold ${d.lit ? 'text-ok-fg' : 'text-muted'}`}>{d.lit ? 'svetla upaljena' : 'svetla ugašena'}</span>}>
          <button type="button" onClick={() => go('posed')} className="mx-auto block w-full max-w-[280px]" aria-label="Otvori moj posed">
            <IsoArt svg={art} />
          </button>
          <div className="flex items-end gap-4">
            <div className="flex-1">
              <div className="text-[30px] font-extrabold leading-none">{formatMinutes(d.todayMin)}</div>
              <div className="mb-2 mt-0.5 text-[13px] text-muted">danas · cilj {formatMinutes(goal)}</div>
              <ProgressBar value={d.todayMin / goal} />
            </div>
            <div className="text-right text-sm">
              <div className="font-extrabold">{d.streak} {d.streak === 1 ? 'dan' : 'dana'} u nizu</div>
              <div className="text-muted">{HOUSE[profile.houseLevel].name}</div>
            </div>
          </div>
          {focus.result && focus.result.minutes > 0 && (
            <p className="text-sm">Poslednja sesija: <RewardLine reward={focus.result.reward} /></p>
          )}
          {nextLevel ? (
            <button type="button" onClick={() => go('posed')} className="text-left text-sm font-bold text-accent-text underline-offset-2 hover:underline">
              {canAfford(profile.wallet, HOUSE[nextLevel].cost) ? `Možeš da nadogradiš u: ${HOUSE[nextLevel].name}!` : `Sledeće: ${HOUSE[nextLevel].name}`}
            </button>
          ) : (
            <button type="button" onClick={() => go('posed')} className="text-left text-sm font-bold text-accent-text hover:underline">Proširi posed novim građevinama</button>
          )}
        </Card>
      </div>

      <StudyChart sessions={sessions} />

      <div className="flex flex-wrap gap-4">
        <Card label="Fakultet · danas" className="flex-[1.35_1_360px]">
          <TaskList area="fakultet" withTag day={today} showOverdue limit={6} />
        </Card>
        <Card
          label={game.group ? `Grupa · sezona` : 'Grupa'}
          className="flex-[1_1_280px]"
          right={<button type="button" onClick={() => go('grupa')} className="text-sm font-bold text-accent-text hover:underline">{game.group ? 'Mapa' : 'Otvori'}</button>}
        >
          {game.group ? (
            <>
              <ol className="flex flex-col gap-2.5">
                {members.slice(0, 3).map((m, i) => (
                  <li key={m.id} className="flex items-center gap-2.5 text-[15px]">
                    <span className="w-5 font-extrabold text-muted">{i + 1}</span>
                    <span className={`flex-1 ${m.id === profile.id ? 'font-extrabold' : 'font-semibold'}`}>{m.username}</span>
                    <span className="font-extrabold tabular-nums">{formatMinutes(m.seasonMin)}</span>
                  </li>
                ))}
              </ol>
              <p className="text-[13px] text-muted">
                {myRank >= 0 ? `Ti si ${myRank + 1}. od ${members.length}. ` : ''}Do kraja sezone: {daysLeftInSeason(now)} dana.
              </p>
            </>
          ) : (
            <p className="text-sm text-body">Napravi grupu ili uđi kodom prijatelja, pa se takmičite ko više uči.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
