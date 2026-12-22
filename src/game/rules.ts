/**
 * Pravila igre Fochouse — jedno mesto za sve brojeve.
 * Iste formule postoje i u supabase/schema.sql (server); ako menjaš ovde, promeni i tamo.
 */

export type Resource = 'struja' | 'drvo' | 'cigle' | 'staklo'
export type Wallet = Record<Resource, number>
export const EMPTY_WALLET: Wallet = { struja: 0, drvo: 0, cigle: 0, staklo: 0 }

export const RESOURCE_LABEL: Record<Resource, string> = { struja: 'struja', drvo: 'drvo', cigle: 'cigle', staklo: 'staklo' }

/** Najduža sesija i dnevni maksimum (minuti) */
export const MAX_SESSION_MIN = 240
export const DAILY_CAP_MIN = 16 * 60
/** Koliko minuta zavrsene sesije pali svetla i računa se za niz */
export const LIGHTS_MIN = 25
export const MAX_GROUP = 20

// ---------- Kuća ----------
export type HouseLevel = 1 | 2 | 3 | 4
export const HOUSE: Record<HouseLevel, { name: string; desc: string; cost: Partial<Wallet> }> = {
  1: { name: 'Šator', desc: 'Početak. Šator i logorska vatra.', cost: {} },
  2: { name: 'Drvena kućica', desc: 'Prvi pravi dom. Jedan prozor koji svetli.', cost: { struja: 300, drvo: 60 } },
  3: { name: 'Kuća od cigle', desc: 'Plavi krov, dimnjak, dva prozora i lampa.', cost: { struja: 800, drvo: 40, cigle: 30 } },
  4: { name: 'Vila', desc: 'Kula, solarni paneli i zastava na krovu.', cost: { struja: 1500, cigle: 60, staklo: 20 } },
}

// ---------- Parcele i građevine ----------
/** Cena parcele broj k (k ≥ 2): 20 + 10·k cigli i k/2 stakla (zaokruženo nadole) */
export function parcelCost(k: number): Partial<Wallet> {
  return { cigle: 20 + 10 * k, staklo: Math.floor(k / 2) }
}

export type BasicBuilding = 'garden' | 'solar' | 'library' | 'pool' | 'tennis'
export type CityBuilding = 'gardos' | 'immo' | 'blok45' | 'hotel' | 'genex'
export type BuildingKind = BasicBuilding | CityBuilding
export type LegendKind = 'pobednik' | 'golubac' | 'hram' | 'avala'
export type ParcelBuilding = 'house' | BuildingKind | LegendKind | null

export const BUILDINGS: Record<BuildingKind, { name: string; cost: Partial<Wallet>; effect: string; points: number; city?: boolean }> = {
  garden: { name: 'Bašta', cost: { drvo: 80 }, effect: '+1 drvo na svakih 10 min fokusa', points: 0 },
  solar: { name: 'Solarna farma', cost: { staklo: 20 }, effect: '+20% struje', points: 0 },
  library: { name: 'Biblioteka', cost: { staklo: 30 }, effect: '+1 staklo na 30 min, +20% materijala u strogom režimu', points: 0 },
  pool: { name: 'Bazen', cost: { cigle: 120 }, effect: '+5% struje, +2 poena poseda', points: 2 },
  tennis: { name: 'Teniski teren', cost: { cigle: 150 }, effect: '+5% struje, +2 poena poseda', points: 2 },
  gardos: { name: 'Gardoš kula', cost: { cigle: 120 }, effect: '+1 cigla na 20 min', points: 3, city: true },
  immo: { name: 'Immo centar', cost: { drvo: 150, cigle: 80 }, effect: '+10% drva i cigli', points: 3, city: true },
  blok45: { name: 'Blok 45', cost: { cigle: 200, staklo: 15 }, effect: '+15% struje', points: 3, city: true },
  hotel: { name: 'Hotel Jugoslavija', cost: { cigle: 180, staklo: 30 }, effect: '+1 staklo na 30 min', points: 3, city: true },
  genex: { name: 'Genex kula', cost: { cigle: 250, staklo: 50 }, effect: '+20% struje, osvajanje 20% jeftinije', points: 3, city: true },
}
/** Iste građevine sa bonusom računaju se najviše tri puta */
export const BONUS_STACK_MAX = 3

export const LEGENDS: Record<LegendKind, { name: string; condition: string; effect: string }> = {
  pobednik: { name: 'Pobednik', condition: '100 h ukupnog fokusa', effect: '+5% svih materijala' },
  golubac: { name: 'Golubačka tvrđava', condition: 'niz od 30 dana', effect: 'štit: jednom nedeljno propušten dan ne prekida niz' },
  hram: { name: 'Hram Svetog Save', condition: '250 h ukupnog fokusa', effect: '+15% stakla' },
  avala: { name: 'Avalski toranj', condition: '500 h ili 2× šampion sezone', effect: '+25% struje, najviša građevina na mapi' },
}
export const LEGEND_ORDER: LegendKind[] = ['pobednik', 'golubac', 'hram', 'avala']
export const LEGEND_POINTS = 5

export function isLegend(b: ParcelBuilding): b is LegendKind {
  return b === 'pobednik' || b === 'golubac' || b === 'hram' || b === 'avala'
}

export interface LegendProgress { kind: LegendKind; unlocked: boolean; progress: number; label: string }
export function legendProgress(totalMin: number, bestStreak: number, championCount: number): LegendProgress[] {
  const h = totalMin / 60
  return [
    { kind: 'pobednik', unlocked: h >= 100, progress: Math.min(1, h / 100), label: `${Math.floor(h)}/100 h` },
    { kind: 'golubac', unlocked: bestStreak >= 30, progress: Math.min(1, bestStreak / 30), label: `${bestStreak}/30 dana` },
    { kind: 'hram', unlocked: h >= 250, progress: Math.min(1, h / 250), label: `${Math.floor(h)}/250 h` },
    {
      kind: 'avala', unlocked: h >= 500 || championCount >= 2,
      progress: Math.max(Math.min(1, h / 500), Math.min(1, championCount / 2)),
      label: `${Math.floor(h)}/500 h · ${championCount}/2 šampion`,
    },
  ]
}

// ---------- Ukrasi i trofeji ----------
export type DecorKind = 'lampa' | 'bunar' | 'klupa' | 'cvece'
export const DECOR: Record<DecorKind, { name: string; cost: Partial<Wallet>; effect: string }> = {
  lampa: { name: 'Ulična lampa', cost: { struja: 80 }, effect: '+5% struje' },
  bunar: { name: 'Bunar', cost: { cigle: 25 }, effect: '+1 cigla na 30 min' },
  klupa: { name: 'Klupa za učenje', cost: { drvo: 30 }, effect: '+1 drvo na 20 min' },
  cvece: { name: 'Bašta sa cvećem', cost: { drvo: 15 }, effect: '+1 poen poseda' },
}
export type TrophyKind = 'zlato' | 'srebro' | 'bronza'
export const TROPHY: Record<TrophyKind, string> = { zlato: 'Zlatna statua', srebro: 'Srebrna fontana', bronza: 'Bronzana klupa' }

// ---------- Zarada ----------
export interface Bonuses {
  /** koliko kojih građevina imaš */
  counts: Partial<Record<BuildingKind, number>>
  decor: DecorKind[]
  legends: LegendKind[]
}
export const NO_BONUSES: Bonuses = { counts: {}, decor: [], legends: [] }

export function bonusesOf(parcels: { building: ParcelBuilding }[], decor: string[]): Bonuses {
  const counts: Partial<Record<BuildingKind, number>> = {}
  const legends: LegendKind[] = []
  for (const p of parcels) {
    if (!p.building || p.building === 'house') continue
    if (isLegend(p.building)) legends.push(p.building)
    else counts[p.building] = (counts[p.building] ?? 0) + 1
  }
  return { counts, decor: decor as DecorKind[], legends }
}

/**
 * Šta donosi jedna sesija.
 * minutes — odrađeni minuti (već ograničeni na plan, 240 i dnevni maksimum)
 * completed — sesija završena do kraja (samo tada stiže nagrada za trajanje)
 * Građevine proizvode po minutu, i kad prekineš.
 */
export function sessionReward(minutes: number, completed: boolean, strict: boolean, streak: number, b: Bonuses = NO_BONUSES): Wallet {
  const m = Math.max(0, Math.floor(minutes))
  const c = (k: BuildingKind) => Math.min(b.counts[k] ?? 0, BONUS_STACK_MAX)
  const has = (d: DecorKind) => (b.decor.includes(d) ? 1 : 0)
  let drvo = 0, cigle = 0, staklo = 0
  if (completed) {
    if (m >= 90) { drvo = 15; cigle = 10; staklo = 2 }
    else if (m >= 50) { drvo = 10; cigle = 5 }
    else if (m >= 25) { drvo = 5 }
  }
  // proizvodnja po minutu
  drvo += c('garden') * Math.floor(m / 10) + has('klupa') * Math.floor(m / 20)
  cigle += c('gardos') * Math.floor(m / 20) + has('bunar') * Math.floor(m / 30)
  staklo += (c('library') + c('hotel')) * Math.floor(m / 30)

  let all = 1 + Math.min(Math.max(streak, 0), 10) * 0.02
  if (strict) all *= 1.5
  let mat = all
  if (strict) mat *= 1 + 0.2 * c('library')
  if (b.legends.includes('pobednik')) mat *= 1.05
  const wb = mat * (1 + 0.1 * c('immo'))
  let str = all * (1 + 0.2 * c('solar') + 0.05 * has('lampa') + 0.05 * (c('pool') + c('tennis')) + 0.15 * c('blok45') + 0.2 * c('genex'))
  if (b.legends.includes('avala')) str *= 1.25
  const glass = b.legends.includes('hram') ? 1.15 : 1
  return { struja: Math.round(m * str), drvo: Math.round(drvo * wb), cigle: Math.round(cigle * wb), staklo: Math.round(staklo * mat * glass) }
}

// ---------- Osvajanje ----------
/** Koliko struje košta otimanje tuđe parcele */
export function conquerCost(targetHasBuilding: boolean, myParcels: number, hasGenex: boolean): number {
  const base = 600 + 50 * myParcels + (targetHasBuilding ? 300 : 0)
  return Math.round(base * (hasGenex ? 0.8 : 1))
}
/** Domet napada: najviše 2 polja od tvog poseda */
export const CONQUER_RANGE = 2
/**
 * Može li se parcela oteti: tvoja kuća je Vila, parcela je tuđa, nije kuća ni legenda,
 * blizu je tvog poseda, a vlasnik danas nije učio (upaljena svetla su štit).
 */
export function canConquer(target: { x: number; y: number; building: ParcelBuilding }, ownerProtected: boolean, mine: Cell[], myLevel: number): boolean {
  if (myLevel < 4 || ownerProtected) return false
  if (target.building === 'house' || isLegend(target.building)) return false
  return mine.some(m => Math.max(Math.abs(m.x - target.x), Math.abs(m.y - target.y)) <= CONQUER_RANGE)
}
/** Pola cene građevine se vraća vlasniku kad mu je otmu */
export function refundOf(b: ParcelBuilding): Partial<Wallet> {
  if (!b || b === 'house' || isLegend(b)) return {}
  const r: Partial<Wallet> = {}
  for (const [k, v] of Object.entries(BUILDINGS[b].cost) as [Resource, number][]) r[k] = Math.floor(v / 2)
  return r
}

// ---------- Novčanik ----------
export function canAfford(w: Wallet, cost: Partial<Wallet>): boolean {
  return (Object.keys(cost) as Resource[]).every(k => (w[k] ?? 0) >= (cost[k] ?? 0))
}
export function subtract(w: Wallet, cost: Partial<Wallet>): Wallet {
  const r = { ...w }
  for (const k of Object.keys(cost) as Resource[]) r[k] -= cost[k] ?? 0
  return r
}
export function add(w: Wallet, g: Partial<Wallet>): Wallet {
  const r = { ...w }
  for (const k of Object.keys(g) as Resource[]) r[k] += g[k] ?? 0
  return r
}
export function missing(w: Wallet, cost: Partial<Wallet>): Partial<Wallet> {
  const r: Partial<Wallet> = {}
  for (const k of Object.keys(cost) as Resource[]) {
    const d = (cost[k] ?? 0) - (w[k] ?? 0)
    if (d > 0) r[k] = d
  }
  return r
}
export function formatCost(cost: Partial<Wallet>): string {
  const names: Record<Resource, [string, string]> = { struja: ['struje', 'struje'], drvo: ['drva', 'drva'], cigle: ['cigli', 'cigli'], staklo: ['stakla', 'stakla'] }
  const parts = (Object.keys(cost) as Resource[]).filter(k => (cost[k] ?? 0) > 0).map(k => `${cost[k]} ${names[k][0]}`)
  return parts.length ? parts.join(' · ') : 'besplatno'
}

// ---------- Dani, niz, sezone ----------
/** Datum (YYYY-MM-DD) po beogradskom vremenu */
export function belgradeDay(d: Date | string | number): string {
  const date = new Date(d)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
function shiftDay(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}
/** ISO nedelja (godina-nedelja) za ključ dana */
function isoWeek(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  const day = (t.getUTCDay() + 6) % 7
  t.setUTCDate(t.getUTCDate() - day + 3)
  const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4))
  const week = 1 + Math.round(((t.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7)
  return `${t.getUTCFullYear()}-${week}`
}

/**
 * Trenutni niz: dani zaredom (do danas ili juče) u kojima postoji završena sesija od 25+ min.
 * Sa štitom (Golubačka tvrđava) jedan propušten dan nedeljno se preskače.
 */
export function currentStreak(litDays: Set<string>, today: string, shield = false): number {
  let day = litDays.has(today) ? today : shiftDay(today, -1)
  let n = 0
  const usedWeeks = new Set<string>()
  for (let guard = 0; guard < 3660; guard++) {
    if (litDays.has(day)) { n++; day = shiftDay(day, -1); continue }
    const wk = isoWeek(day)
    if (shield && n > 0 && !usedWeeks.has(wk) && litDays.has(shiftDay(day, -1))) {
      usedWeeks.add(wk); day = shiftDay(day, -1); continue
    }
    break
  }
  return n
}

export function bestStreak(litDays: Set<string>): number {
  const days = [...litDays].sort()
  let best = 0, run = 0, prev = ''
  for (const d of days) {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Sezona od 3 meseca: "2026-S4" = oktobar–decembar 2026 */
export function seasonOf(d: Date | string | number): string {
  const key = belgradeDay(d)
  const [y, m] = key.split('-').map(Number)
  return `${y}-S${Math.floor((m - 1) / 3) + 1}`
}
export function seasonRange(season: string): { start: string; end: string; label: string } {
  const [y, s] = season.split('-S').map(Number)
  const m0 = (s - 1) * 3 + 1
  const start = `${y}-${String(m0).padStart(2, '0')}-01`
  const endM = m0 + 3
  const end = endM > 12 ? `${y + 1}-01-01` : `${y}-${String(endM).padStart(2, '0')}-01`
  const names = ['januar–mart', 'april–jun', 'jul–septembar', 'oktobar–decembar']
  return { start, end, label: `${names[s - 1]} ${y}` }
}
export function prevSeason(season: string): string {
  const [y, s] = season.split('-S').map(Number)
  return s === 1 ? `${y - 1}-S4` : `${y}-S${s - 1}`
}
export function daysLeftInSeason(now: Date): number {
  const { end } = seasonRange(seasonOf(now))
  const today = belgradeDay(now)
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))
  const b = Date.UTC(+end.slice(0, 4), +end.slice(5, 7) - 1, +end.slice(8, 10))
  return Math.round((b - a) / 86400000)
}

// ---------- Poeni poseda ----------
export function estatePoints(parcels: { building: ParcelBuilding }[], decor: string[], trophies: number): number {
  let p = 0
  for (const x of parcels) {
    if (!x.building || x.building === 'house') continue
    if (isLegend(x.building)) p += LEGEND_POINTS
    else p += BUILDINGS[x.building]?.points ?? 0
  }
  return p + decor.length + trophies
}

// ---------- Mapa ----------
export interface Cell { x: number; y: number }
const key = (c: Cell) => `${c.x},${c.y}`

/** Može li igrač da kupi ovu parcelu: dodiruje njegovu, nije zauzeta i nije uz tuđi posed */
export function canBuyCell(cell: Cell, mine: Cell[], others: Cell[]): boolean {
  const own = new Set(mine.map(key))
  if (own.has(key(cell))) return false
  if (others.some(o => Math.abs(o.x - cell.x) <= 1 && Math.abs(o.y - cell.y) <= 1)) return false
  return mine.some(m => Math.abs(m.x - cell.x) + Math.abs(m.y - cell.y) === 1)
}

/** Mesto za kuću novog člana: najbliže centru, bar 3 polja od svih tuđih parcela */
export function spawnCell(taken: Cell[]): Cell {
  if (taken.length === 0) return { x: 0, y: 0 }
  const cands: Cell[] = []
  for (let r = 0; r < 40; r++) {
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
      if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue
      cands.push({ x, y })
    }
    const ok = cands.filter(c => taken.every(t => Math.max(Math.abs(t.x - c.x), Math.abs(t.y - c.y)) >= 4))
    if (ok.length) {
      ok.sort((a, b) => (a.x * a.x + a.y * a.y) - (b.x * b.x + b.y * b.y) || a.y - b.y || a.x - b.x)
      return ok[0]
    }
    cands.length = 0
  }
  return { x: 50, y: 50 }
}

/**
 * Pomeraj za ceo posed igrača koji ulazi u grupu: kuća što bliže centru,
 * a sve njegove parcele bar 2 polja od tuđih (jedan slobodan red između).
 */
export function placeEstate(mine: Cell[], others: Cell[]): { dx: number; dy: number } {
  if (mine.length === 0) return { dx: 0, dy: 0 }
  const home = mine[0]
  const cands: Cell[] = []
  for (let x = -60; x <= 60; x++) for (let y = -60; y <= 60; y++) cands.push({ x, y })
  cands.sort((a, b) => (a.x * a.x + a.y * a.y) - (b.x * b.x + b.y * b.y) || a.y - b.y || a.x - b.x)
  for (const c of cands) {
    const dx = c.x - home.x, dy = c.y - home.y
    if (mine.every(m => others.every(o => Math.max(Math.abs(o.x - (m.x + dx)), Math.abs(o.y - (m.y + dy))) >= 4))) return { dx, dy }
  }
  return { dx: 100 - home.x, dy: 100 - home.y }
}
