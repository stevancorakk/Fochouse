import { useState, type FormEvent } from 'react'
import { useGame } from '../game/GameProvider'
import { LogoMark } from '../components/Logo'
import { houseSvg } from '../game/iso'
import { IsoArt } from '../components/game'

const hero = houseSvg(3, true, 26, { decor: ['lampa', 'cvece'] })

export function Login() {
  const game = useGame()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      if (mode === 'in') await game.signIn(username, password)
      else await game.signUp(username, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nešto nije u redu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-ground p-4">
      <div className="flex w-full max-w-4xl flex-wrap overflow-hidden rounded-[28px] border border-line bg-surface">
        <div className="flex flex-[1_1_320px] flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_50%_60%,#FBFAF0_0%,#E7E6CC_80%)] p-8 dark:bg-[radial-gradient(ellipse_at_50%_60%,#2A2E1C_0%,#1A1C12_80%)]">
          <IsoArt svg={hero} className="w-full max-w-[320px]" />
          <p className="max-w-xs text-center text-[15px] text-body">Uči, skupljaj materijale i gradi svoj posed zajedno sa društvom.</p>
        </div>
        <form onSubmit={submit} className="flex flex-[1_1_320px] flex-col gap-4 p-8">
          <div className="flex items-center gap-3"><LogoMark size={40} /><span className="text-3xl font-extrabold tracking-tight">Fochouse</span></div>
          <div className="inline-flex self-start rounded-2xl bg-ground p-1" role="tablist" aria-label="Prijava ili novi nalog">
            {(['in', 'up'] as const).map(m => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError('') }}
                className={`min-h-[40px] rounded-xl px-4 text-sm font-bold ${mode === m ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>
                {m === 'in' ? 'Prijava' : 'Novi nalog'}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Korisničko ime
            <input className="field" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="npr. marko_etf" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Lozinka
            <input className="field" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'up' ? 8 : undefined} />
          </label>
          {mode === 'up' && <p className="text-sm text-muted">3–20 znakova (slova, brojevi, _), lozinka bar 8 znakova. Mejl nije potreban.</p>}
          {error && <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-sm font-semibold text-warn-fg">{error}</p>}
          <button type="submit" className="btn-primary min-h-[50px] text-base" disabled={busy}>{busy ? 'Sačekaj…' : mode === 'in' ? 'Prijavi se' : 'Napravi nalog'}</button>
          {game.mode === 'demo' && (
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-text">
              <strong>Demo režim:</strong> nalozi i podaci se čuvaju samo u ovom pregledaču, a grupa ima izmišljene prijatelje. Napravi bilo koji nalog da probaš.
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
