import { useState, type FormEvent } from 'react'
import { useGame } from '../game/GameProvider'
import { backend } from '../game/backend'
import { DEMO_CODE } from '../game/local'
import { BUILDINGS, HOUSE, LEGENDS, MAX_GROUP, TROPHY, canAfford, canConquer, conquerCost, daysLeftInSeason, formatCost, isLegend, refundOf, seasonOf, seasonRange, type ParcelBuilding } from '../game/rules'
import { CostBars, Modal } from '../components/game'
import { Card, PageTitle } from '../components/ui'
import { GroupMap, useGroupColors } from '../components/GroupMap'
import { GroupChat } from '../components/GroupChat'
import { Avatar } from '../components/Avatar'
import { useChatUnread } from '../lib/chatRead'
import { formatMinutes } from '../lib/dates'

function NoGroup() {
  const game = useGame()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const create = async (e: FormEvent) => { e.preventDefault(); await game.act(() => backend.createGroup(name), 'Grupa je napravljena. Podeli kod sa društvom!') }
  const join = async (e: FormEvent) => { e.preventDefault(); await game.act(() => backend.joinGroup(code), 'Ušao si u grupu!') }
  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Grupa" kicker="Takmičite se ko više uči i gradite zajedničko naselje" />
      <div className="flex flex-wrap gap-4">
        <Card label="Uđi u grupu prijatelja" className="flex-[1_1_320px]">
          <form onSubmit={join} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Kod za poziv
              <input className="field uppercase" value={code} onChange={e => setCode(e.target.value)} placeholder="FOCH-1234" required />
            </label>
            <button type="submit" className="btn-primary">Uđi u grupu</button>
            {game.mode === 'demo' && <p className="text-[13px] text-muted">Demo grupa sa izmišljenim prijateljima ima kod <strong>{DEMO_CODE}</strong>.</p>}
          </form>
        </Card>
        <Card label="Napravi novu grupu" className="flex-[1_1_320px]">
          <form onSubmit={create} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Ime grupe
              <input className="field" value={name} onChange={e => setName(e.target.value)} placeholder="npr. ETF ekipa" required minLength={2} maxLength={40} />
            </label>
            <button type="submit" className="btn-primary">Napravi grupu</button>
            <p className="text-[13px] text-muted">Dobićeš kod koji šalješ prijateljima. Najviše {MAX_GROUP} članova.</p>
          </form>
        </Card>
      </div>

    </div>
  )
}

export function Grupa() {
  const game = useGame()
  const g = game.group
  const me = game.state!.profile
  const [focus, setFocus] = useState<{ id: string | null; n: number }>({ id: null, n: 0 })
  const [copied, setCopied] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [attack, setAttack] = useState<{ x: number; y: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const colors = useGroupColors(g, me.id)
  const unread = useChatUnread(me.id, g?.id, g?.lastMessageId)

  if (!g) return <NoGroup />

  const byHours = [...g.members].sort((a, b) => b.seasonMin - a.seasonMin)
  const byEstate = [...g.members].sort((a, b) => b.parcels - a.parcels || b.points - a.points)
  const season = seasonRange(seasonOf(Date.now()))
  const pick = (id: string) => setFocus(f => ({ id, n: f.n + 1 }))
  const sel = focus.id ? g.members.find(m => m.id === focus.id) : null

  // Osvajanje
  const mine = g.parcels.filter(p => p.ownerId === me.id)
  const shielded = new Set(g.members.filter(m => m.lit || m.studying).map(m => m.id))
  const hasGenex = mine.some(p => p.building === 'genex')
  const targets = g.parcels.filter(p => p.ownerId !== me.id && canConquer(p, shielded.has(p.ownerId), mine, me.houseLevel))
  const target = attack ? g.parcels.find(p => p.x === attack.x && p.y === attack.y) : null
  const targetOwner = target ? g.members.find(m => m.id === target.ownerId) : null
  const price = target ? conquerCost(!!target.building, mine.length, hasGenex) : 0
  const bName = (b: ParcelBuilding) => !b ? 'prazna parcela' : b === 'house' ? 'kuća' : isLegend(b) ? LEGENDS[b].name : BUILDINGS[b].name
  const ago = (iso: string) => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000)
    return m < 60 ? `pre ${Math.max(1, m)} min` : m < 1440 ? `pre ${Math.round(m / 60)} h` : `pre ${Math.round(m / 1440)} d`
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(g.code); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* nema clipboard-a */ }
  }

  const row = (m: (typeof g.members)[number], i: number, value: string) => (
    <li key={m.id}>
      <button type="button" onClick={() => pick(m.id)} className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-accent-soft">
        <span className="w-5 text-center font-extrabold text-muted">{i + 1}</span>
        <Avatar name={m.username} src={m.avatar} color={colors[m.id]} size={36} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{m.username}{m.id === me.id ? ' (ti)' : ''}</span>
          <span className="block text-xs text-muted">{HOUSE[m.houseLevel].name} · {m.studying ? 'upravo uči' : m.lit ? 'svetla upaljena' : 'svetla ugašena'}</span>
        </span>
        <span className="font-extrabold tabular-nums">{value}</span>
      </button>
    </li>
  )

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title={g.name} kicker="Mapa grupe">
        <div className="flex flex-wrap gap-2">
          <a href="#cet" onClick={e => { e.preventDefault(); document.getElementById('cet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
            className="btn-ghost relative no-underline lg:hidden">
            Čet{unread && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-[#D92D20]" aria-label="nove poruke" />}
          </a>
          <button type="button" onClick={copy} className="btn-primary">{copied ? 'Kod je kopiran' : `Kod za poziv: ${g.code}`}</button>
        </div>
      </PageTitle>

      <div className="flex flex-wrap gap-4">
        <GroupMap
          g={g} meId={me.id} myDecor={me.decor} colors={colors}
          className="h-[62vh] min-h-[380px] min-w-0 flex-[2_1_520px] self-start rounded-[28px] bg-[radial-gradient(ellipse_at_50%_55%,#FBFAF0_0%,#E3E2C6_80%)] dark:bg-[radial-gradient(ellipse_at_50%_55%,#2C3020_0%,#1A1C12_80%)] lg:h-[640px]"
          focusId={focus.id ? `${focus.id}:${focus.n}` : null}
          onPick={pick}
          onBackground={() => setFocus(f => ({ id: null, n: f.n }))}
          targets={targets}
          onTarget={setAttack}
        >
          <div className="pointer-events-none absolute left-3 top-3 rounded-2xl bg-white px-3.5 py-2 text-sm font-extrabold text-[#2B2E1C] shadow sm:left-4 sm:top-4 sm:px-4 sm:py-2.5 sm:text-[15px]">
            {g.members.length} {g.members.length === 1 ? 'član' : g.members.length < 5 ? 'člana' : 'članova'} u grupi
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-5rem)] rounded-2xl bg-white px-3.5 py-2 text-xs text-[#62664C] shadow sm:bottom-4 sm:left-4 sm:max-w-[300px] sm:px-4 sm:py-2.5 sm:text-[13px]">
            {sel ? (<><strong className="text-[#2B2E1C]">{sel.username} · {HOUSE[sel.houseLevel].name}</strong><br />{sel.parcels} {sel.parcels === 1 ? 'parcela' : 'parcele'} · {formatMinutes(sel.seasonMin)} u sezoni{sel.trophies.length ? ` · ${sel.trophies.map(t => TROPHY[t.kind]).join(', ')}` : ''}</>)
              : (<><strong className="text-[#2B2E1C]">Prevuci mapu ili zumiraj</strong><br />Klikni na ime da vidiš nečiji posed</>)}
          </div>
        </GroupMap>

        <aside className="flex flex-[1_1_320px] flex-col gap-4">
          <GroupChat g={g} meId={me.id} colors={colors} className="scroll-mt-20" />
          <Card label={`Sezona · ${season.label}`} right={<span className="text-[13px] font-bold text-accent-text">još {daysLeftInSeason(new Date())} dana</span>}>
            <ol className="flex flex-col">{byHours.map((m, i) => row(m, i, formatMinutes(m.seasonMin)))}</ol>
            <p className="text-[13px] text-muted">Prva tri na kraju sezone dobijaju statuu, fontanu i klupu za posed.</p>
          </Card>
          <Card label="Osvajanje" right={<span className="text-[13px] text-muted">{targets.length ? `${targets.length} ${targets.length === 1 ? 'meta' : 'mete'} u dometu` : 'nema meta'}</span>}>
            <p className="text-[13px] text-muted">
              {me.houseLevel < 4
                ? 'Osvajanje se otključava kad sagradiš Vilu.'
                : 'Crveni mačevi na mapi su tuđe parcele do 2 polja od tvog poseda. Ko je danas učio 25+ min ili upravo uči, zaštićen je. Kuća i legende ne mogu da se otmu.'}
            </p>
            {g.events.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px]">
                {g.events.slice(0, 5).map((e, i) => (
                  <li key={i} className={e.victim === me.username ? 'font-semibold text-danger' : ''}>
                    <strong>{e.attacker}</strong> je oteo parcelu ({bName(e.building)}) od <strong>{e.victim}</strong> · {ago(e.at)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card label="Najveći posed" right={<span className="text-[13px] text-muted">ne resetuje se</span>}>
            <ol className="flex flex-col">{byEstate.slice(0, 5).map((m, i) => row(m, i, `${m.parcels} ${m.parcels === 1 ? 'parcela' : 'parcele'}`))}</ol>
          </Card>
          <div className="text-right">
            {leaving ? (
              <span className="inline-flex flex-wrap items-center justify-end gap-2 text-sm">
                Napustiti grupu? Posed ostaje tvoj.
                <button type="button" className="btn bg-danger px-3 text-white" onClick={() => game.act(() => backend.leaveGroup(), 'Napustio si grupu.')}>Napusti</button>
                <button type="button" className="btn-ghost px-3" onClick={() => setLeaving(false)}>Otkaži</button>
              </span>
            ) : <button type="button" className="text-sm font-semibold text-muted hover:underline" onClick={() => setLeaving(true)}>Napusti grupu</button>}
          </div>
        </aside>
      </div>

      {target && targetOwner && (
        <Modal title={`Osvoji parcelu od: ${targetOwner.username}`} onClose={() => setAttack(null)}>
          <p className="mb-3 text-[15px] text-body">
            Na parceli je <strong>{bName(target.building)}</strong>. Ako je osvojiš, građevina se ruši
            {target.building ? <>, a {targetOwner.username} dobija nazad pola cene ({formatCost(refundOf(target.building))})</> : null}.
            Parcela postaje tvoja i možeš da gradiš na njoj.
          </p>
          <p className="mb-2 text-[15px]">Cena: <strong>{price} struje</strong>{hasGenex ? ' (Genex kula: −20%)' : ''}</p>
          <CostBars wallet={me.wallet} cost={{ struja: price }} />
          <div className="mt-5 flex gap-2">
            <button type="button" className="btn bg-[#D92D20] text-white hover:bg-[#B42318]" disabled={busy || !canAfford(me.wallet, { struja: price })}
              onClick={async () => {
                setBusy(true)
                const ok = await game.act(() => backend.conquer(target.x, target.y), 'Parcela je osvojena! Sagradi nešto na njoj u Posedu.')
                setBusy(false)
                if (ok) setAttack(null)
              }}>
              Osvoji za {price} struje
            </button>
            <button type="button" className="btn-ghost" onClick={() => setAttack(null)}>Otkaži</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
