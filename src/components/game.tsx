import { useMemo, type ReactNode } from 'react'
import { RESOURCE_LABEL, type Resource, type Wallet } from '../game/rules'

export function ResIcon({ r, size = 22 }: { r: Resource; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true as const }
  if (r === 'struja') return <svg {...p}><path d="M13.5 2 5 13.5h5.5L9.5 22 19 10h-5.5z" fill="#FFB020" stroke="#D98A00" strokeWidth="1.2" strokeLinejoin="round" /></svg>
  if (r === 'drvo') return <svg {...p}><rect x="3" y="8" width="16" height="8" rx="4" fill="#B97E4C" /><ellipse cx="19" cy="12" rx="3" ry="4" fill="#E2B27E" /><ellipse cx="19" cy="12" rx="1.3" ry="1.8" fill="#C98F5A" /></svg>
  if (r === 'cigle') return <svg {...p}><rect x="3" y="13" width="8" height="5" rx="1" fill="#D9876A" /><rect x="12" y="13" width="8" height="5" rx="1" fill="#C9735A" /><rect x="7" y="7" width="9" height="5" rx="1" fill="#E8A27C" /></svg>
  return <svg {...p}><path d="M12 3 20 10 12 21 4 10z" fill="#9FD3F2" stroke="#5FA8D6" strokeWidth="1.2" strokeLinejoin="round" /><path d="M12 3 9 10h6z" fill="#D2ECFA" /></svg>
}

const ORDER: Resource[] = ['struja', 'drvo', 'cigle', 'staklo']

export function WalletGrid({ wallet }: { wallet: Wallet }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {ORDER.map(r => (
        <div key={r} className="flex items-center gap-2.5 rounded-2xl bg-ground px-3 py-2.5">
          <ResIcon r={r} size={26} />
          <div>
            <div className="text-xl font-extrabold leading-none tabular-nums">{wallet[r].toLocaleString('sr-Latn')}</div>
            <div className="mt-1 text-xs text-muted">{RESOURCE_LABEL[r]}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Trake napretka za jednu cenu (npr. sledeći nivo) */
export function CostBars({ wallet, cost }: { wallet: Wallet; cost: Partial<Wallet> }) {
  const colors: Record<Resource, string> = { struja: '#FFB020', drvo: '#B97E4C', cigle: '#D9876A', staklo: '#7FC3EC' }
  const keys = ORDER.filter(k => (cost[k] ?? 0) > 0)
  if (!keys.length) return null
  return (
    <div className="flex flex-col gap-2.5">
      {keys.map(k => {
        const need = cost[k] ?? 0, have = wallet[k], ok = have >= need
        return (
          <div key={k} className="flex items-center gap-2.5">
            <ResIcon r={k} />
            <div className="h-2.5 flex-1 rounded-full bg-line" role="progressbar" aria-label={RESOURCE_LABEL[k]} aria-valuenow={Math.min(have, need)} aria-valuemax={need}>
              <div className="h-2.5 rounded-full" style={{ width: `${Math.min(100, (have / need) * 100)}%`, background: colors[k] }} />
            </div>
            <span className={`w-24 text-right text-sm font-bold tabular-nums ${ok ? 'text-ok-fg' : ''}`}>{Math.min(have, need)}/{need}</span>
          </div>
        )
      })}
    </div>
  )
}

export function RewardLine({ reward }: { reward: Partial<Wallet> }) {
  const keys = ORDER.filter(k => (reward[k] ?? 0) > 0)
  if (!keys.length) return <span>ništa ovaj put</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {keys.map(k => <span key={k} className="inline-flex items-center gap-1 font-bold"><ResIcon r={k} size={18} />+{reward[k]} {RESOURCE_LABEL[k]}</span>)}
    </span>
  )
}

/** Prikaz SVG crteža koji pravimo sami (iso.ts), sa slojem za dugmad preko njega */
export function IsoArt({ svg, className = '', children }: { svg: string; className?: string; children?: ReactNode }) {
  const html = useMemo(() => ({ __html: svg }), [svg])
  return (
    <div className={`relative ${className}`}>
      <div dangerouslySetInnerHTML={html} />
      {children}
    </div>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[24px] bg-surface p-5 shadow-xl sm:p-6" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Zatvori" className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-ground">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
