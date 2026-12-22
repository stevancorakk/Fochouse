import { useMemo, useState, type ReactNode } from 'react'
import { GRACE_SECONDS, useFocus } from '../lib/focus'
import { useGame } from '../game/GameProvider'
import { belgradeDay, sessionReward } from '../game/rules'
import { RewardLine } from '../components/game'
import { formatMinutes } from '../lib/dates'
import { PageTitle } from '../components/ui'
import { GroupMap, useGroupColors } from '../components/GroupMap'
import { MAX_SESSION_MIN } from '../game/rules'

const PRESETS = [25, 50, 90, 120, 180]

function Ring({ progress, children }: { progress: number; children: ReactNode }) {
  const r = 140
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid h-[320px] w-[320px] place-items-center">
      <svg width="320" height="320" viewBox="0 0 320 320" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="160" cy="160" r={r} fill="none" stroke="rgb(var(--panel-track))" strokeWidth="14" />
        {progress > 0.005 && <circle
          cx="160" cy="160" r={r} fill="none" stroke="#D4DE95" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - progress)}
        />}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}

export function Focus() {
  const game = useGame()
  const f = useFocus()
  const [subject, setSubject] = useState('')
  const [minutes, setMinutes] = useState(50)
  const [custom, setCustom] = useState('')
  const me = game.state!.profile
  const colors = useGroupColors(game.group, me.id)
  // dok traje tvoja sesija, i ti se na mapi vidiš kao da učiš (bez čekanja osvežavanja)
  const isActive = !!f.active
  const liveGroup = useMemo(() => game.group && isActive
    ? { ...game.group, members: game.group.members.map(m => m.id === me.id ? { ...m, studying: true } : m) }
    : game.group, [game.group, isActive, me.id])
  const [fullscreen, setFullscreen] = useState(false)
  const [strict, setStrict] = useState(false)
  const [confirmQuit, setConfirmQuit] = useState(false)

  const begin = async () => {
    if (fullscreen) document.documentElement.requestFullscreen?.().catch(() => {})
    const ok = await f.start(subject, minutes, strict)
    if (!ok && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }

  const today = belgradeDay(Date.now())
  const todays = (game.state?.sessions ?? []).filter(s => belgradeDay(s.start) === today).sort((a, b) => b.start.localeCompare(a.start))
  const preview = sessionReward(minutes, true, strict, game.derived.streak, game.derived.bonuses)

  if (f.active) {
    const total = f.active.planned * 60_000
    const left = f.remainingMs
    const mm = Math.floor(left / 60_000)
    const ss = Math.floor((left % 60_000) / 1000)
    const hh = Math.floor(mm / 60)
    const time = hh > 0 ? `${hh}:${String(mm % 60).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    const g = liveGroup
    const studyingNow = g ? g.members.filter(m => m.studying && m.id !== me.id) : []
    return (
      <div className="flex flex-col gap-4">
      <div className={`flex flex-col items-center justify-center gap-8 rounded-[28px] bg-night p-8 text-white ${g ? 'min-h-[60vh]' : 'min-h-[80vh]'}`}>
        <p className="text-[13px] font-extrabold text-lime">Fokus sesija u toku</p>
        <h1 className="text-center text-3xl font-extrabold">{f.active.subject}</h1>
        <Ring progress={1 - left / total}>
          <div className="text-6xl font-extrabold tabular-nums" role="timer" aria-label={`Preostalo ${mm} minuta`}>{time}</div>
          <div className="mt-2 text-side">od {formatMinutes(f.active.planned)}</div>
        </Ring>
        <p className="max-w-md text-center text-[15px] text-side">
          {f.active.strict === false
            ? 'Slobodan režim: možeš da gledaš predavanje ili radiš u drugim aplikacijama. Tajmer radi i kad nisi ovde, a preostalo vreme vidiš u naslovu kartice.'
            : `Strogi režim: ostani ovde. Ako napustiš ovaj prozor duže od ${GRACE_SECONDS} sekundi, sesija pregoreva i ne računa se u tvoj niz.`}
        </p>
        {confirmQuit ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="text-side">Sigurno? Sesija se neće računati.</span>
            <button type="button" className="btn bg-[#B42318] text-white hover:bg-[#912018]" onClick={() => { setConfirmQuit(false); f.quit() }}>Da, odustajem</button>
            <button type="button" className="btn bg-white text-[#14161A] hover:bg-side" onClick={() => setConfirmQuit(false)}>Nastavljam</button>
          </div>
        ) : (
          <button type="button" className="btn border border-panel-track text-side hover:bg-panel" onClick={() => setConfirmQuit(true)}>
            Odustani
          </button>
        )}
      </div>
      {g && (
        <section className="card flex flex-col gap-3" aria-label="Grupa uživo">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="lbl">{g.name} · uživo</h2>
            <span className="text-[13px] text-muted">
              {studyingNow.length === 0 ? 'Niko drugi trenutno ne uči' : `Sada uči: ${studyingNow.map(m => m.username).join(', ')}`}
            </span>
          </div>
          <GroupMap
            g={g} meId={me.id} myDecor={me.decor} colors={colors}
            className="h-[48vh] min-h-[320px] rounded-[22px] bg-[radial-gradient(ellipse_at_50%_55%,#FBFAF0_0%,#E3E2C6_80%)] dark:bg-[radial-gradient(ellipse_at_50%_55%,#2C3020_0%,#1A1C12_80%)]"
          />
          <ul className="flex flex-wrap gap-2 text-[13px]">
            {[...g.members].sort((a, b) => Number(b.studying) - Number(a.studying) || Number(b.lit) - Number(a.lit)).map(m => (
              <li key={m.id} className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1">
                <span className={`h-2.5 w-2.5 rounded-full ${m.studying || m.lit ? 'bg-[#F5B425]' : 'bg-[#9A9C8A]'}`} />
                <span className="font-bold">{m.username}{m.id === me.id ? ' (ti)' : ''}</span>
                <span className="text-muted">{m.studying ? 'uči sada' : m.lit ? 'svetla upaljena' : 'ugašeno'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Fokus mod" kicker="Jedna stvar. Bez telefona. Do kraja." />

      {f.result && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-6 py-5 ${f.result.kind === 'done' ? 'bg-ok-bg text-ok-fg' : 'bg-warn-bg text-warn-fg'}`}
        >
          <div className="flex flex-col gap-1.5 text-[15px] font-medium">
            <p>
              {f.result.kind === 'done' && `Bravo! ${formatMinutes(f.result.minutes)} punog fokusa na „${f.result.subject}”. Napravi pauzu.`}
              {f.result.kind === 'failed' && `Sesija je pregorela: napustio si aplikaciju posle ${formatMinutes(f.result.minutes)}. Probaj ponovo, ovaj put do kraja.`}
              {f.result.kind === 'quit' && `Prekinuto posle ${formatMinutes(f.result.minutes)}. Za materijale sesija mora do kraja.`}
            </p>
            <p>Zarada: <RewardLine reward={f.result.reward} /></p>
          </div>
          <button type="button" className="btn-ghost" onClick={f.dismissResult}>U redu</button>
        </div>
      )}

      <section className="card flex flex-col gap-6" aria-label="Nova sesija">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Šta tačno učiš?
          <input className="field text-base" value={subject} onChange={e => setSubject(e.target.value)} placeholder="npr. MAT2 — integrali, zadaci sa kolokvijuma 2024" />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Trajanje</legend>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(p => (
              <button
                key={p}
                type="button"
                aria-pressed={minutes === p}
                onClick={() => { setMinutes(p); setCustom('') }}
                className={`btn ${minutes === p ? 'bg-ink text-ground' : 'border border-line bg-surface hover:bg-ground'}`}
              >
                {formatMinutes(p)}
              </button>
            ))}
            <label className="flex items-center gap-2 text-sm font-medium">
              Svoje:
              <input
                type="text" inputMode="numeric" placeholder="npr. 70" aria-label="Svoje trajanje u minutima"
                value={custom}
                onChange={e => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 3)
                  setCustom(v)
                  const n = Number(v)
                  if (n >= 5) setMinutes(Math.min(MAX_SESSION_MIN, n))
                }}
                onBlur={() => { if (custom) setCustom(String(minutes)) }}
                className={`field w-24 ${custom ? 'border-ink' : ''}`}
              />
              min
            </label>
          </div>
          <p className="text-[13px] text-muted">Upiši bilo koje vreme od 5 do {MAX_SESSION_MIN} minuta. Od 25 min dobijaš drvo, od 50 min i cigle, od 90 min i staklo, a struju za svaki minut.</p>
        </fieldset>
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" checked={fullscreen} onChange={e => setFullscreen(e.target.checked)} className="h-5 w-5 accent-accent" />
          Ceo ekran tokom sesije
        </label>
        <label className="flex items-start gap-3 text-[15px]">
          <input type="checkbox" checked={strict} onChange={e => setStrict(e.target.checked)} className="mt-0.5 h-5 w-5 flex-none accent-accent" />
          <span>
            Strogi režim
            <span className="block text-sm text-muted">
              Sesija pregoreva ako izađeš iz aplikacije duže od {GRACE_SECONDS} sekundi. Isključi kad učiš uz predavanja na laptopu.
            </span>
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className="btn-primary min-h-[52px] px-8 text-base" onClick={() => void begin()} disabled={f.busy}>
            Započni {formatMinutes(minutes)}
          </button>
          <p className="text-sm text-muted">Ako izdržiš do kraja: <RewardLine reward={preview} /></p>
        </div>
      </section>

      <section className="card flex flex-col gap-3" aria-label="Današnje sesije">
        <h2 className="lbl">Današnje sesije</h2>
        {todays.length === 0 ? (
          <p className="text-sm text-muted">Još nijedna. Prva je uvek najteža.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {todays.map(s => (
              <li key={s.id} className="flex items-center justify-between py-3 text-[15px]">
                <span>{s.subject || 'Učenje'}</span>
                <span className={s.completed ? 'font-medium' : 'text-danger'}>
                  {formatMinutes(s.minutes)} {s.completed ? '' : '· prekinuto'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
