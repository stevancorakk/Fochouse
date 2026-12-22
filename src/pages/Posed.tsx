import { useMemo, useState } from 'react'
import { useGame } from '../game/GameProvider'
import { backend } from '../game/backend'
import {
  BUILDINGS, DECOR, HOUSE, LEGENDS, LEGEND_ORDER, canAfford, canBuyCell, formatCost, isLegend,
  type BuildingKind, type DecorKind, type HouseLevel, type LegendKind,
} from '../game/rules'
import { buildingSvg, houseSvg, legendSvg, worldSvg } from '../game/iso'
import type { Parcel } from '../game/types'
import { CostBars, IsoArt, Modal, ResIcon, WalletGrid } from '../components/game'
import { PanZoomMap } from '../components/PanZoomMap'
import { Card, PageTitle, ProgressBar } from '../components/ui'
import { formatMinutes } from '../lib/dates'

const LEGEND_ART: Record<LegendKind, string> = Object.fromEntries(LEGEND_ORDER.map(k => [k, legendSvg(k, 14).replace('width="100%"', 'height="100%"')])) as Record<LegendKind, string>
const BUILDING_ART: Record<BuildingKind, string> = Object.fromEntries((Object.keys(BUILDINGS) as BuildingKind[]).map(k => [k, buildingSvg(k, 9).replace('width="100%"', 'height="100%"')])) as Record<BuildingKind, string>
const LEVEL_ART = ([1, 2, 3, 4] as HouseLevel[]).map(l => houseSvg(l, true, 14))

export function Posed() {
  const game = useGame()
  const st = game.state!
  const { profile, parcels } = st
  const d = game.derived
  /** gde se gradi: prazna parcela koju već imaš ili novo polje pored poseda */
  const [buildOn, setBuildOn] = useState<{ x: number; y: number; parcel: Parcel | null } | null>(null)
  const [busy, setBusy] = useState(false)

  const others = useMemo(() => (game.group?.parcels ?? []).filter(p => p.ownerId !== profile.id), [game.group, profile.id])
  const buyable = useMemo(() => {
    if (profile.houseLevel < 4) return []
    const seen = new Set<string>(), out: { x: number; y: number }[] = []
    for (const p of parcels) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = { x: p.x + dx, y: p.y + dy }, k = `${c.x},${c.y}`
      if (seen.has(k)) continue
      seen.add(k)
      if (canBuyCell(c, parcels, others)) out.push(c)
    }
    return out
  }, [parcels, others, profile.houseLevel])

  const showWorld = profile.houseLevel === 4 || parcels.length > 1
  const view = useMemo(() => {
    if (!showWorld) return { svg: houseSvg(profile.houseLevel, d.lit, 40, { decor: profile.decor, trophies: profile.trophies.map(t => t.kind) }), cells: [] }
    return worldSvg({
      label: 'Tvoj posed',
      parcels,
      owners: { [profile.id]: { level: profile.houseLevel, lit: d.lit, color: '#F5B425', decor: profile.decor, trophies: profile.trophies.map(t => t.kind) } },
      buyable, margin: 1, u: parcels.length > 6 ? 16 : 24,
    })
  }, [showWorld, profile, d.lit, parcels, buyable])

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true)
    const r = await game.act(fn, ok)
    setBusy(false)
    return r
  }

  const next = profile.houseLevel < 4 ? ((profile.houseLevel + 1) as HouseLevel) : null

  return (
    <div className="flex flex-col gap-4">
      <PageTitle kicker={`Nivo ${profile.houseLevel} · ${HOUSE[profile.houseLevel].name}`} title="Moj posed">
        <div className="flex flex-wrap gap-2">
          <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold">
            <span className={`h-3 w-3 rounded-full ${d.lit ? 'bg-[#FFC53D] shadow-[0_0_0_4px_#F3F5D6]' : 'bg-faint'}`} />
            {d.lit ? 'Svetla su upaljena' : 'Svetla su ugašena · uči 25 min'}
          </span>
          <span className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold">{parcels.length} {parcels.length === 1 ? 'parcela' : 'parcele'}</span>
        </div>
      </PageTitle>

      <div className="flex flex-wrap gap-4">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-4">
          <section className="relative flex min-h-[420px] flex-col items-center justify-center rounded-[28px] bg-[radial-gradient(ellipse_at_50%_60%,#FBFAF0_0%,#E7E6CC_75%)] p-4 dark:bg-[radial-gradient(ellipse_at_50%_60%,#2C3020_0%,#1A1C12_80%)]" aria-label="Pogled na posed">
            {showWorld && 'anchors' in view ? (
              <PanZoomMap
                svg={view.svg}
                startId={profile.id}
                className="h-[56vh] min-h-[360px] w-full rounded-[22px] lg:h-[560px]"
                markers={[
                  ...(view.anchors[profile.id] ? [{ id: profile.id, ...view.anchors[profile.id], render: () => null }] : []),
                  ...view.cells.flatMap(c => {
                    const p = parcels.find(x => x.x === c.x && x.y === c.y)
                    if (p && p.building !== null) return []
                    return [{
                      id: `c:${c.x},${c.y}`, left: c.left, top: c.top, center: true,
                      render: () => p ? (
                        <button type="button" onClick={() => setBuildOn({ x: c.x, y: c.y, parcel: p })} aria-label="Sagradi nešto na ovoj parceli"
                          className="rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-[#2B2E1C] shadow hover:bg-lime">Sagradi</button>
                      ) : (
                        <button type="button" onClick={() => setBuildOn({ x: c.x, y: c.y, parcel: null })} aria-label={`Sagradi na novom polju ${c.x}, ${c.y}`}
                          className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-[#636B2F] text-lg font-extrabold leading-none text-white shadow hover:scale-110">+</button>
                      ),
                    }]
                  }),
                ]}
              />
            ) : <IsoArt svg={view.svg} className="w-full max-w-[520px]" />}
            <p className="mt-2 text-center text-sm text-muted">
              {profile.houseLevel < 4 ? 'Širenje poseda se otključava kad sagradiš Vilu.' : buyable.length ? 'Klikni na + i izaberi šta gradiš. Parcela dolazi uz građevinu.' : 'Nema slobodnih polja pored poseda.'}
              {!d.lit && ' Ako danas ne učiš, svetla ostaju ugašena.'}
            </p>
          </section>

          <div className="flex flex-wrap gap-3">
            {[
              [`${d.streak} ${d.streak === 1 ? 'dan' : 'dana'}`, 'niz bez prekida'],
              [formatMinutes(profile.totalMin), 'fokusa ukupno'],
              [`${d.best} ${d.best === 1 ? 'dan' : 'dana'}`, 'najduži niz'],
              [`+${Math.min(d.streak, 10) * 2}%`, 'bonus za niz'],
            ].map(([a, b]) => (
              <div key={b} className="flex-[1_1_140px] rounded-[18px] border border-line bg-surface px-4 py-3">
                <div className="text-[22px] font-extrabold">{a}</div>
                <div className="text-[13px] text-muted">{b}</div>
              </div>
            ))}
          </div>
        </div>

        <aside className="flex flex-[1_1_320px] flex-col gap-4">
          <Card label="Materijali"><WalletGrid wallet={profile.wallet} /></Card>

          {next ? (
            <Card label="Sledeći nivo">
              <div className="flex items-center gap-3">
                <div className="w-24 flex-none"><IsoArt svg={LEVEL_ART[next - 1]} /></div>
                <div>
                  <div className="text-xl font-extrabold">{HOUSE[next].name}</div>
                  <div className="text-[13px] leading-snug text-muted">{HOUSE[next].desc}</div>
                </div>
              </div>
              <CostBars wallet={profile.wallet} cost={HOUSE[next].cost} />
              <button type="button" className="btn-primary min-h-[48px]" disabled={busy || !canAfford(profile.wallet, HOUSE[next].cost)}
                onClick={() => run(() => backend.upgradeHouse(), `Čestitamo! Sada imaš: ${HOUSE[next].name}.`)}>
                {canAfford(profile.wallet, HOUSE[next].cost) ? `Nadogradi u ${HOUSE[next].name}` : 'Nadogradi · skupljaj još'}
              </button>
            </Card>
          ) : (
            <Card label="Širenje poseda">
              <p className="text-sm text-body">Klikni na <strong>+</strong> pored poseda i izaberi građevinu. Parcela dolazi besplatno uz nju, a plaćaš samo građevinu.</p>
            </Card>
          )}

          <Card label="Ukrasi za dvorište">
            <ul className="flex flex-col">
              {(Object.keys(DECOR) as DecorKind[]).map(k => {
                const have = profile.decor.includes(k)
                return (
                  <li key={k} className="flex min-h-[48px] items-center gap-3">
                    <span className="flex-1 text-[15px] font-semibold">{DECOR[k].name}<span className="block text-[13px] font-normal text-muted">{DECOR[k].effect}</span></span>
                    <span className="text-sm text-muted">{formatCost(DECOR[k].cost)}</span>
                    {have ? <span className="w-20 text-right text-[13px] font-bold text-ok-fg">postavljeno</span> : (
                      <button type="button" className="btn-primary min-h-[40px] w-20 px-0 text-sm" disabled={busy || !canAfford(profile.wallet, DECOR[k].cost)}
                        onClick={() => run(() => backend.buyDecor(k), `${DECOR[k].name} je postavljena.`)}>Kupi</button>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>
        </aside>
      </div>

      <section className="card flex flex-col gap-4" aria-label="Sve građevine">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="lbl">Sve građevine</h2>
          <p className="text-[13px] text-muted">{profile.houseLevel < 4 ? 'Gradiš ih kad sagradiš Vilu: klikneš + pored poseda.' : 'Klikni + pored poseda i izaberi. Parcela dolazi uz građevinu.'}</p>
        </div>
        {([['Osnovne', false], ['Beogradske građevine', true]] as const).map(([title, city]) => (
          <div key={title} className="flex flex-col gap-2">
            <h3 className="text-sm font-extrabold text-muted">{title}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
              {(Object.keys(BUILDINGS) as BuildingKind[]).filter(k => !!BUILDINGS[k].city === city).map(k => {
                const n = parcels.filter(p => p.building === k).length
                return (
                  <div key={k} className="flex flex-col gap-1.5 rounded-[18px] border border-line p-3">
                    <div className="flex h-32 justify-center rounded-xl bg-ground py-1.5"><IsoArt svg={BUILDING_ART[k]} className="h-full [&>div]:h-full" /></div>
                    <div className="font-extrabold leading-tight">{BUILDINGS[k].name}{n ? <span className="ml-1 text-[13px] font-bold text-ok-fg">· imaš {n}</span> : null}</div>
                    <div className="text-[13px] text-muted">{BUILDINGS[k].effect}</div>
                    <div className={`mt-auto text-[13px] font-bold ${canAfford(profile.wallet, BUILDINGS[k].cost) ? 'text-ok-fg' : ''}`}>{formatCost(BUILDINGS[k].cost)}</div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="card flex flex-col gap-4" aria-label="Legendarne građevine">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="lbl">Legendarne građevine</h2>
          <p className="text-[13px] text-muted">Postavljaju se na + pored poseda. Prvi u grupi dobija zlatnu verziju.</p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
          {d.legends.map(l => {
            const placed = parcels.find(p => p.building === l.kind)
            return (
              <div key={l.kind} className={`flex flex-col gap-2 rounded-[18px] border border-line p-3 ${l.unlocked ? '' : 'opacity-90'}`}>
                <div className={`flex h-40 justify-center overflow-hidden rounded-xl bg-ground py-2 ${l.unlocked ? '' : 'grayscale'}`}><IsoArt svg={LEGEND_ART[l.kind]} className="h-full [&>div]:h-full" /></div>
                <div className="font-extrabold">{LEGENDS[l.kind].name}{placed?.golden ? ' · zlatna' : ''}</div>
                <div className="text-[13px] text-muted">{LEGENDS[l.kind].condition}</div>
                <div className="text-[13px] font-bold text-ok-fg">{LEGENDS[l.kind].effect}</div>
                {placed ? <span className="text-sm font-bold text-ok-fg">Postavljena na posedu</span>
                  : l.unlocked ? <span className="text-sm font-bold text-accent-text">Otključana: klikni + pored poseda</span>
                    : <div className="flex items-center gap-2"><div className="flex-1"><ProgressBar value={l.progress} /></div><span className="text-xs font-bold text-muted">{l.label}</span></div>}
              </div>
            )
          })}
        </div>
      </section>

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-bold text-muted">
          Kako se gradi posed
          <span className="text-sm group-open:hidden">prikaži</span><span className="hidden text-sm group-open:inline">sakrij</span>
        </summary>
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
          {([1, 2, 3, 4] as HouseLevel[]).map(l => (
            <div key={l} className="flex flex-col items-center gap-1 text-center">
              <div className="w-36"><IsoArt svg={LEVEL_ART[l - 1]} /></div>
              <div className="text-xs font-bold text-muted">Nivo {l}</div>
              <div className="font-extrabold">{HOUSE[l].name}</div>
              <div className="rounded-full border border-line px-3 py-1 text-xs font-bold">{formatCost(HOUSE[l].cost)}</div>
            </div>
          ))}
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-body sm:grid-cols-2">
          <li className="flex items-center gap-2"><ResIcon r="struja" />1 minut fokusa = 1 struja</li>
          <li className="flex items-center gap-2"><ResIcon r="drvo" />25 min završene sesije = 5 drva</li>
          <li className="flex items-center gap-2"><ResIcon r="cigle" />50 min = 10 drva + 5 cigli</li>
          <li className="flex items-center gap-2"><ResIcon r="staklo" />90 min i više = 15 drva + 10 cigli + 2 stakla</li>
          <li>Građevine i ukrasi proizvode po minutu, i kad prekineš (iste se računaju najviše 3 puta)</li>
          <li>Strogi režim ×1.5 · niz dana do +20%</li>
          <li>Osvajanje: tuđa parcela do 2 polja od tvog poseda, za struju. Ko je danas učio, ne može da bude napadnut</li>
        </ul>
      </details>

      {buildOn && (
        <Modal title={buildOn.parcel ? 'Šta da sagradiš?' : 'Nova građevina'} onClose={() => setBuildOn(null)}>
          {!buildOn.parcel && <p className="mb-2 text-[13px] text-muted">Parcela dolazi besplatno uz građevinu.</p>}
          <ul className="flex flex-col gap-2">
            {([['Osnovne', false], ['Beogradske građevine', true]] as const).map(([title, city]) => (
              <li key={title} className="flex flex-col gap-2">
                <h3 className="lbl mt-2">{title}</h3>
                {(Object.keys(BUILDINGS) as BuildingKind[]).filter(k => !!BUILDINGS[k].city === city).map(k => (
                  <div key={k} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3">
                    <IsoArt svg={BUILDING_ART[k]} className="h-16 w-14 flex-none [&>div]:h-full [&_svg]:mx-auto" />
                    <div className="min-w-[140px] flex-1">
                      <div className="font-extrabold">{BUILDINGS[k].name}</div>
                      <div className="text-[13px] text-muted">{BUILDINGS[k].effect}</div>
                      <div className="mt-0.5 text-[13px] font-bold">{formatCost(BUILDINGS[k].cost)}</div>
                    </div>
                    <button type="button" className="btn-primary min-h-[40px] px-4 text-sm" disabled={busy || !canAfford(profile.wallet, BUILDINGS[k].cost)}
                      onClick={async () => { if (await run(() => buildOn.parcel ? backend.build(buildOn.parcel.id, k) : backend.buildAt(buildOn.x, buildOn.y, k), `${BUILDINGS[k].name} je sagrađena.`)) setBuildOn(null) }}>Sagradi</button>
                  </div>
                ))}
              </li>
            ))}
            {d.legends.filter(l => l.unlocked && !parcels.some(p => p.building === l.kind)).map(l => (
              <li key={l.kind} className="flex items-center gap-3 rounded-2xl border-2 border-lime bg-accent-soft p-3">
                <div className="flex-1">
                  <div className="font-extrabold">{LEGENDS[l.kind].name} · legenda</div>
                  <div className="text-[13px] text-muted">{LEGENDS[l.kind].effect}</div>
                </div>
                <button type="button" className="btn-primary min-h-[40px] px-4 text-sm" disabled={busy}
                  onClick={async () => { if (await run(() => buildOn.parcel ? backend.placeLegend(buildOn.parcel.id, l.kind) : backend.buildAt(buildOn.x, buildOn.y, l.kind), `${LEGENDS[l.kind].name} stoji na tvom posedu!`)) setBuildOn(null) }}>Postavi</button>
              </li>
            ))}
          </ul>
          {parcels.filter(p => isLegend(p.building)).length === 0 && d.legends.every(l => !l.unlocked) && (
            <p className="mt-3 text-[13px] text-muted">Legende se otključavaju posle 100 h fokusa ili niza od 30 dana.</p>
          )}
        </Modal>
      )}
    </div>
  )
}
