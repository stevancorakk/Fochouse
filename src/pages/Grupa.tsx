import { useMemo, useState, type FormEvent } from 'react'
import { useGame } from '../game/GameProvider'
import { backend } from '../game/backend'
import { DEMO_CODE } from '../game/local'
import { HOUSE, MAX_GROUP, TROPHY, daysLeftInSeason, seasonOf, seasonRange } from '../game/rules'
import { PLAYER_COLORS, worldSvg } from '../game/iso'
import { Card, PageTitle } from '../components/ui'
import { PanZoomMap } from '../components/PanZoomMap'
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

  const colors = useMemo(() => {
    const m: Record<string, string> = {}
    ;[...(g?.members ?? [])].sort((a, b) => a.id.localeCompare(b.id)).forEach((x, i) => { m[x.id] = x.id === me.id ? '#F5B425' : PLAYER_COLORS[(i % (PLAYER_COLORS.length - 1)) + 1] })
    return m
  }, [g, me.id])

  const map = useMemo(() => {
    if (!g) return null
    return worldSvg({
      label: `Mapa grupe ${g.name}`,
      parcels: g.parcels,
      owners: Object.fromEntries(g.members.map(m => [m.id, { level: m.houseLevel, lit: m.lit, color: colors[m.id], trophies: m.trophies.map(t => t.kind), decor: m.id === me.id ? me.decor : [] }])),
      margin: 1, u: 13,
    })
  }, [g, colors, me])

  if (!g || !map) return <NoGroup />

  const byHours = [...g.members].sort((a, b) => b.seasonMin - a.seasonMin)
  const byEstate = [...g.members].sort((a, b) => b.parcels - a.parcels || b.points - a.points)
  const season = seasonRange(seasonOf(Date.now()))
  const pick = (id: string) => setFocus(f => ({ id, n: f.n + 1 }))
  const sel = focus.id ? g.members.find(m => m.id === focus.id) : null
  const copy = async () => {
    try { await navigator.clipboard.writeText(g.code); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* nema clipboard-a */ }
  }

  const row = (m: (typeof g.members)[number], i: number, value: string) => (
    <li key={m.id}>
      <button type="button" onClick={() => pick(m.id)} className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-accent-soft">
        <span className="w-5 text-center font-extrabold text-muted">{i + 1}</span>
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full font-extrabold text-white" style={{ background: colors[m.id] }}>{m.username[0]?.toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{m.username}{m.id === me.id ? ' (ti)' : ''}</span>
          <span className="block text-xs text-muted">{HOUSE[m.houseLevel].name} · {m.lit ? 'svetla upaljena' : 'svetla ugašena'}</span>
        </span>
        <span className="font-extrabold tabular-nums">{value}</span>
      </button>
    </li>
  )

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title={g.name} kicker="Mapa grupe">
        <button type="button" onClick={copy} className="btn-primary">{copied ? 'Kod je kopiran' : `Kod za poziv: ${g.code}`}</button>
      </PageTitle>

      <div className="flex flex-wrap gap-4">
        <PanZoomMap
          svg={map.svg}
          className="h-[62vh] min-h-[380px] min-w-0 flex-[2_1_520px] self-start rounded-[28px] bg-[radial-gradient(ellipse_at_50%_55%,#FBFAF0_0%,#E3E2C6_80%)] dark:bg-[radial-gradient(ellipse_at_50%_55%,#2C3020_0%,#1A1C12_80%)] lg:h-[640px]"
          focusId={focus.id ? `${focus.id}:${focus.n}` : null}
          startId={me.id}
          onBackground={() => setFocus(f => ({ id: null, n: f.n }))}
          markers={g.members.filter(m => map.anchors[m.id]).map(m => ({
            id: m.id, left: map.anchors[m.id].left, top: map.anchors[m.id].top,
            render: () => (
              <button type="button" onClick={() => pick(m.id)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white py-1 pl-1 pr-2.5 text-xs font-extrabold text-[#2B2E1C] shadow sm:text-[13px]"
                style={{ borderColor: colors[m.id] }}>
                <span className="grid h-5 w-5 place-items-center rounded-full text-[11px] text-white" style={{ background: colors[m.id] }}>{m.username[0]?.toUpperCase()}</span>
                {m.username}
              </button>
            ),
          }))}
        >
          <div className="pointer-events-none absolute left-3 top-3 rounded-2xl bg-white px-3.5 py-2 text-sm font-extrabold text-[#2B2E1C] shadow sm:left-4 sm:top-4 sm:px-4 sm:py-2.5 sm:text-[15px]">
            {g.members.length} {g.members.length === 1 ? 'član' : g.members.length < 5 ? 'člana' : 'članova'} u grupi
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-5rem)] rounded-2xl bg-white px-3.5 py-2 text-xs text-[#62664C] shadow sm:bottom-4 sm:left-4 sm:max-w-[300px] sm:px-4 sm:py-2.5 sm:text-[13px]">
            {sel ? (<><strong className="text-[#2B2E1C]">{sel.username} · {HOUSE[sel.houseLevel].name}</strong><br />{sel.parcels} {sel.parcels === 1 ? 'parcela' : 'parcele'} · {formatMinutes(sel.seasonMin)} u sezoni{sel.trophies.length ? ` · ${sel.trophies.map(t => TROPHY[t.kind]).join(', ')}` : ''}</>)
              : (<><strong className="text-[#2B2E1C]">Prevuci mapu ili zumiraj</strong><br />Klikni na ime da vidiš nečiji posed</>)}
          </div>
        </PanZoomMap>

        <aside className="flex flex-[1_1_320px] flex-col gap-4">
          <Card label={`Sezona · ${season.label}`} right={<span className="text-[13px] font-bold text-accent-text">još {daysLeftInSeason(new Date())} dana</span>}>
            <ol className="flex flex-col">{byHours.map((m, i) => row(m, i, formatMinutes(m.seasonMin)))}</ol>
            <p className="text-[13px] text-muted">Prva tri na kraju sezone dobijaju statuu, fontanu i klupu za posed.</p>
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
    </div>
  )
}
