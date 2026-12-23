import { useState } from 'react'
import { useStore } from '../lib/store'
import { useGame } from '../game/GameProvider'
import { backend } from '../game/backend'
import { LocalBackend } from '../game/local'
import type { Theme } from '../lib/types'
import { Card, PageTitle } from '../components/ui'
import { Avatar } from '../components/Avatar'
import { imageToAvatar } from '../lib/avatar'

export function Podesavanja() {
  const { data, updateSettings } = useStore()
  const game = useGame()
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const me = game.state!.profile
  const demo = backend instanceof LocalBackend ? backend : null

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Podešavanja" kicker={`Prijavljen si kao ${game.state?.profile.username}`} />
      <Card label="Profilna slika">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={me.username} src={me.avatar} size={72} />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <label className={`btn-primary cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}>
                {me.avatar ? 'Promeni sliku' : 'Dodaj sliku'}
                <input type="file" accept="image/*" className="sr-only" disabled={busy}
                  onChange={async e => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (!f) return
                    setBusy(true)
                    try {
                      const url = await imageToAvatar(f)
                      await game.act(() => backend.setAvatar(url), 'Profilna slika je sačuvana.')
                    } catch (x) {
                      game.setToast({ kind: 'error', text: x instanceof Error ? x.message : 'Slika nije sačuvana.' })
                    } finally { setBusy(false) }
                  }} />
              </label>
              {me.avatar && <button type="button" className="btn-ghost" disabled={busy} onClick={() => game.act(() => backend.setAvatar(null), 'Profilna slika je uklonjena.')}>Ukloni</button>}
            </div>
            <p className="text-[13px] text-muted">Vidi je tvoja grupa: na mapi, u rang listama i u četu. Slika se iseče na kvadrat i smanji.</p>
          </div>
        </div>
      </Card>
      <Card label="Izgled">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Tema</legend>
          <div className="inline-flex rounded-2xl bg-ground p-1">
            {([['system', 'Kao sistem'], ['light', 'Svetla'], ['dark', 'Tamna']] as [Theme, string][]).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={data.settings.theme === v} onClick={() => updateSettings({ theme: v })}
                className={`min-h-[40px] rounded-xl px-4 text-sm font-bold transition-colors ${data.settings.theme === v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
      </Card>
      <Card label="Učenje">
        <label className="flex max-w-sm flex-col gap-1 text-sm font-semibold">
          Dnevni cilj učenja (minuta)
          <input type="number" min={15} max={960} step={15} className="field" value={data.settings.dailyGoalMin}
            onChange={e => updateSettings({ dailyGoalMin: Math.max(15, Math.min(960, Number(e.target.value) || 15)) })} />
        </label>
      </Card>

      {demo && (
        <Card label="Demo alati">
          <p className="text-sm text-body">Samo u demo režimu: dodaj završenu sesiju da brzo isprobaš nadogradnje i parcele. U pravoj aplikaciji ovo ne postoji.</p>
          <div className="flex flex-wrap gap-2">
            {[50, 120, 240].map(m => (
              <button key={m} type="button" className="btn-ghost" onClick={() => game.act(() => demo.demoAddSession(m, true), `Dodata sesija od ${m} min.`)}>+ {m} min (strogi)</button>
            ))}
            <button type="button" className="btn-ghost" onClick={async () => { demo.resetWorld(); await game.signOut() }}>Obriši demo svet</button>
          </div>
        </Card>
      )}

      <Card label="Nalog">
        <p className="text-sm text-body">
          {game.mode === 'demo'
            ? 'Demo režim: nalog i podaci postoje samo u ovom pregledaču.'
            : 'Zadatke i kolokvijume vidiš samo ti. Grupa vidi tvoje ime, profilnu sliku, kuću, posed, svetla, sate u sezoni i poruke u četu.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={() => game.signOut()}>Odjavi se</button>
          {sure ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-danger">Briše se nalog, posed i sve sesije. Ne može da se vrati.</span>
              <button type="button" className="btn bg-danger text-white" onClick={async () => { await game.act(() => backend.deleteAccount()); await game.signOut() }}>Obriši nalog</button>
              <button type="button" className="btn-ghost" onClick={() => setSure(false)}>Otkaži</button>
            </span>
          ) : (
            <button type="button" className="btn border border-warn-line bg-surface text-danger hover:bg-warn-bg" onClick={() => setSure(true)}>Obriši nalog</button>
          )}
        </div>
      </Card>
    </div>
  )
}
