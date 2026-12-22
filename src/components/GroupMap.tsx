import { useMemo, type ReactNode } from 'react'
import type { GroupInfo } from '../game/types'
import type { DecorKind } from '../game/rules'
import { PLAYER_COLORS, worldSvg } from '../game/iso'
import { PanZoomMap } from './PanZoomMap'

/** Stalne boje igrača (ti si uvek žut) */
export function useGroupColors(g: GroupInfo | null, meId: string) {
  return useMemo(() => {
    const m: Record<string, string> = {}
    ;[...(g?.members ?? [])].sort((a, b) => a.id.localeCompare(b.id)).forEach((x, i) => { m[x.id] = x.id === meId ? '#F5B425' : PLAYER_COLORS[(i % (PLAYER_COLORS.length - 1)) + 1] })
    return m
  }, [g, meId])
}

/** Mapa grupe: svetla gore kod onih koji su danas učili ili upravo uče */
export function GroupMap({ g, meId, myDecor, colors, focusId, onPick, onBackground, className, children, targets = [], onTarget }: {
  g: GroupInfo
  meId: string
  myDecor: DecorKind[]
  colors: Record<string, string>
  focusId?: string | null
  onPick?: (id: string) => void
  onBackground?: () => void
  className: string
  children?: ReactNode
  /** tuđe parcele koje možeš da osvojiš */
  targets?: { x: number; y: number }[]
  onTarget?: (c: { x: number; y: number }) => void
}) {
  const map = useMemo(() => worldSvg({
    label: `Mapa grupe ${g.name}`,
    parcels: g.parcels,
    owners: Object.fromEntries(g.members.map(m => [m.id, { level: m.houseLevel, lit: m.lit || m.studying, color: colors[m.id], trophies: m.trophies.map(t => t.kind), decor: m.id === meId ? myDecor : [] }])),
    margin: 1, u: 13,
  }), [g, colors, meId, myDecor])

  return (
    <PanZoomMap
      svg={map.svg}
      className={className}
      focusId={focusId}
      startId={meId}
      onBackground={onBackground}
      markers={[...targets.map(c => {
        const cell = map.cells.find(h => h.x === c.x && h.y === c.y)
        return cell && {
          id: `t:${c.x},${c.y}`, left: cell.left, top: cell.top,
          render: () => (
            <button type="button" onClick={() => onTarget?.(c)} aria-label="Osvoji ovu parcelu"
              className="grid h-8 w-8 -translate-y-1 place-items-center rounded-full border-2 border-white bg-[#D92D20] text-white shadow-lg hover:scale-110">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" /></svg>
            </button>
          ),
        }
      }).filter(x => !!x), ...g.members.filter(m => map.anchors[m.id]).map(m => ({
        id: m.id, left: map.anchors[m.id].left, top: map.anchors[m.id].top,
        render: () => (
          <button type="button" onClick={() => onPick?.(m.id)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white py-1 pl-1 pr-2.5 text-xs font-extrabold text-[#2B2E1C] shadow sm:text-[13px]"
            style={{ borderColor: colors[m.id] }}>
            <span className="grid h-5 w-5 place-items-center rounded-full text-[11px] text-white" style={{ background: colors[m.id] }}>{m.username[0]?.toUpperCase()}</span>
            {m.username}
            {m.studying && <span className="ml-0.5 inline-flex items-center gap-1 rounded-full bg-[#FFE27A] px-1.5 text-[10px] text-[#5A4500]"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E8A300]" />uči</span>}
          </button>
        ),
      }))]}
    >
      {children}
    </PanZoomMap>
  )
}
