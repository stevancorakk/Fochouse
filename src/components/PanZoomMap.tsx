import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export interface MapMarker {
  id: string
  /** položaj u % širine/visine crteža */
  left: number
  top: number
  render: () => ReactNode
  /** true = oznaka je centrirana na tačku (dugme na polju), inače stoji iznad nje (ime) */
  center?: boolean
}

interface View { z: number; tx: number; ty: number }

const MIN_Z = 1
const MAX_Z = 4

/**
 * Mapa koja se pomera prevlačenjem (miš ili prst), zumira točkićem, sa dva prsta
 * ili dugmićima. Oznake (imena) se ne uvećavaju, samo prate mapu.
 */
export function PanZoomMap({ svg, markers, focusId, startId, onBackground, children, className = '' }: {
  svg: string
  markers: MapMarker[]
  /** "id:broj" oznake na koju treba zumirati (broj se menja pri svakom kliku) */
  focusId?: string | null
  /** Na malom ekranu mapa kreće uvećana oko ove oznake (npr. tvoje kuće) */
  startId?: string
  onBackground?: () => void
  children?: ReactNode
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<View>({ z: 1, tx: 0, ty: 0 })
  const [animate, setAnimate] = useState(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ moved: boolean; startDist: number; startZ: number; last: { x: number; y: number } | null; start: { x: number; y: number } }>({ moved: false, startDist: 0, startZ: 1, last: null, start: { x: 0, y: 0 } })

  const aspect = useMemo(() => {
    const m = svg.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/)
    return m ? Number(m[2]) / Number(m[1]) : 0.6
  }, [svg])

  // Veličina crteža: staje u prozor mape
  const pad = size.w < 500 ? 12 : 32
  const W = Math.max(100, Math.min(size.w - pad * 2, (size.h - pad * 2) / aspect, 1100))
  const H = W * aspect

  const fit = useCallback((): View => ({ z: 1, tx: (size.w - W) / 2, ty: (size.h - H) / 2 }), [size, W, H])

  const clamp = useCallback((v: View): View => {
    const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z))
    const mw = W * z, mh = H * z, keep = 80
    const tx = Math.min(size.w - keep, Math.max(keep - mw, v.tx))
    const ty = Math.min(size.h - keep, Math.max(keep - mh, v.ty))
    return { z, tx, ty }
  }, [W, H, size])

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  // Kad se promeni veličina ili crtež, vrati celu mapu u kadar
  const fitKey = `${Math.round(size.w)}x${Math.round(size.h)}:${aspect.toFixed(3)}`
  useEffect(() => {
    if (!size.w) return
    const m = startId ? markers.find(x => x.id === startId) : null
    if (m && size.w < 640) {
      const z = 1.8
      setView(clamp({ z, tx: size.w / 2 - (m.left / 100) * W * z, ty: size.h / 2 - (m.top / 100) * H * z }))
    } else setView(fit())
  }, [fitKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = useCallback((factor: number, cx: number, cy: number, anim = false) => {
    setAnimate(anim)
    setView(v => {
      const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z * factor))
      const k = z / v.z
      return clamp({ z, tx: cx - (cx - v.tx) * k, ty: cy - (cy - v.ty) * k })
    })
  }, [clamp])

  // Zumiranje na oznaku
  useEffect(() => {
    if (!focusId || !size.w) return
    const id = focusId.split(':')[0]
    const m = markers.find(x => x.id === id)
    if (!m) return
    const z = 2.4
    setAnimate(true)
    setView(clamp({ z, tx: size.w / 2 - (m.left / 100) * W * z, ty: size.h / 2 - (m.top / 100) * H * z }))
  }, [focusId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Točkić miša: zumiranje oko kursora (pasivni slušalac ne može da spreči skrol)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const local = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    pointers.current.set(e.pointerId, local(e))
    // Ne hvataj pokazivač kad počinje na dugmetu (ime), da klik ostane na dugmetu
    if (!(e.target as HTMLElement).closest('button')) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    setAnimate(false)
    const g = gesture.current
    if (pointers.current.size === 1) { g.moved = false; g.last = local(e); g.start = local(e) }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      g.startDist = Math.hypot(a.x - b.x, a.y - b.y); g.startZ = view.z; g.last = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    }
  }

  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    const g = gesture.current
    if (pointers.current.size === 1 && g.last) {
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) < 5) return
      g.moved = true
      const dx = p.x - g.last.x, dy = p.y - g.last.y
      setView(v => clamp({ ...v, tx: v.tx + dx, ty: v.ty + dy }))
      g.last = p
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      g.moved = true
      setView(v => {
        const z = Math.min(MAX_Z, Math.max(MIN_Z, (g.startZ * dist) / Math.max(1, g.startDist)))
        const k = z / v.z
        const last = g.last ?? mid
        return clamp({ z, tx: mid.x - (last.x - v.tx) * k, ty: mid.y - (last.y - v.ty) * k })
      })
      g.last = mid
    }
  }

  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    if (pointers.current.size === 1) g.last = [...pointers.current.values()][0]
    if (pointers.current.size === 0 && !g.moved && e.target === e.currentTarget) onBackground?.()
  }

  // Klik na oznaku se ne računa ako je mapa upravo prevučena
  const onClickCapture = (e: React.MouseEvent) => {
    if (gesture.current.moved) { e.stopPropagation(); e.preventDefault(); gesture.current.moved = false }
  }

  const center = () => ({ x: size.w / 2, y: size.h / 2 })
  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-white text-xl font-bold text-[#2B2E1C] shadow active:scale-95'

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div
        ref={box}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={onClickCapture}
        role="application"
        aria-label="Mapa: prevuci da pomeraš, točkić ili dva prsta za zumiranje"
      >
        <div
          className={`pointer-events-none absolute left-0 top-0 origin-top-left ${animate ? 'transition-transform duration-500 ease-out motion-reduce:transition-none' : ''}`}
          style={{ width: W, height: H, transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.z})` }}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {markers.map(m => (
          <div
            key={m.id}
            className={`absolute -translate-x-1/2 ${m.center ? '-translate-y-1/2' : '-translate-y-[135%]'} ${animate ? 'transition-[left,top] duration-500 ease-out motion-reduce:transition-none' : ''}`}
            style={{ left: view.tx + (m.left / 100) * W * view.z, top: view.ty + (m.top / 100) * H * view.z }}
          >
            {m.render()}
          </div>
        ))}
      </div>
      {children}
      <div className="absolute bottom-3 right-3 flex flex-col gap-2 sm:bottom-4 sm:right-4">
        <button type="button" aria-label="Uvećaj mapu" className={btn} onClick={() => { const c = center(); zoomAt(1.5, c.x, c.y, true) }}>+</button>
        <button type="button" aria-label="Umanji mapu" className={btn} onClick={() => { const c = center(); zoomAt(1 / 1.5, c.x, c.y, true) }}>−</button>
        <button type="button" aria-label="Prikaži celu mapu" className={btn} onClick={() => { setAnimate(true); setView(fit()); onBackground?.() }}>⟲</button>
      </div>
    </div>
  )
}
