/**
 * Demo režim: cela "baza" živi u ovom pregledaču (localStorage).
 * Pravila su ista kao na serveru (supabase/schema.sql), a grupa ima izmišljene prijatelje
 * da odmah vidiš mapu i rang listu.
 */
import {
  BUILDINGS, DAILY_CAP_MIN, DECOR, HOUSE, LIGHTS_MIN, MAX_GROUP, MAX_SESSION_MIN,
  add, belgradeDay, bestStreak, canAfford, canBuyCell, currentStreak, estatePoints, legendProgress,
  canConquer, conquerCost, refundOf, parcelCost, placeEstate, prevSeason, seasonOf, seasonRange, sessionReward, subtract,
  bonusesOf, type BuildingKind, type Bonuses, type DecorKind, type HouseLevel, type LegendKind, type TrophyKind,
} from './rules'
import { GameError, type Backend, type FinishResult, type ChatMessage, type ConquestEvent, type GroupInfo, type MyState, type Parcel, type Profile, type SessionRec } from './types'

interface UserRow extends Profile { passHash: string }
interface SessionRow extends SessionRec { userId: string; endedAt?: string }
interface GroupRow { id: string; name: string; code: string }
interface World {
  v: 1
  users: Record<string, UserRow>
  parcels: Parcel[]
  sessions: SessionRow[]
  groups: GroupRow[]
  awards: string[]
  userData: Record<string, unknown>
  current: string | null
  events?: (ConquestEvent & { groupId: string })[]
  messages?: (ChatMessage & { groupId: string })[]
}

const KEY = 'fochouse-demo-world-v1'
export const DEMO_CODE = 'FOCH-DEMO'
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

function hash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}

function seedWorld(): World {
  const w: World = { v: 1, users: {}, parcels: [], sessions: [], groups: [], awards: [], userData: {}, current: null }
  const g: GroupRow = { id: 'g-demo', name: 'ETF ekipa', code: DEMO_CODE }
  w.groups.push(g)
  // Izmišljeni prijatelji (samo u demo režimu)
  const bots: { name: string; level: HouseLevel; perDay: number; lit: boolean; at: [number, number]; extra: [number, number, Parcel['building']][]; decor: DecorKind[] }[] = [
    { name: 'Ana', level: 4, perDay: 150, lit: true, at: [0, 0], extra: [[1, 0, 'pool'], [0, 1, 'garden'], [1, 1, 'solar']], decor: ['lampa', 'bunar'] },
    { name: 'Luka', level: 4, perDay: 120, lit: true, at: [4, -1], extra: [[5, -1, 'tennis']], decor: ['lampa'] },
    { name: 'Jovana', level: 4, perDay: 55, lit: false, at: [-4, 2], extra: [[-3, 2, 'garden'], [-4, 3, 'blok45']], decor: [] },
    { name: 'Stefan', level: 1, perDay: 25, lit: false, at: [1, 5], extra: [], decor: [] },
  ]
  const now = Date.now()
  bots.forEach((b, bi) => {
    const id = `bot-${b.name.toLowerCase()}`
    w.users[id] = {
      id, username: b.name, houseLevel: b.level, wallet: { struja: 200, drvo: 40, cigle: 20, staklo: 4 }, totalMin: 0,
      decor: b.decor, trophies: [], championCount: bi === 0 ? 1 : 0, groupId: g.id, passHash: '',
    }
    w.parcels.push({ id: uid(), ownerId: id, x: b.at[0], y: b.at[1], building: 'house' })
    for (const [x, y, building] of b.extra) w.parcels.push({ id: uid(), ownerId: id, x, y, building })
    for (let d = 1; d <= 75; d++) {
      if ((d * (bi + 3)) % 7 === 0) continue
      const minutes = Math.round(b.perDay * (0.6 + ((d * 37 + bi * 11) % 9) / 10))
      const start = new Date(now - d * 86400000 - 3 * 3600000)
      w.sessions.push({ id: uid(), userId: id, start: start.toISOString(), planned: minutes, minutes, completed: true, strict: false })
      w.users[id].totalMin += minutes
    }
    if (b.lit) {
      w.sessions.push({ id: uid(), userId: id, start: new Date(now - 2 * 3600000).toISOString(), planned: 50, minutes: 50, completed: true, strict: false })
      w.users[id].totalMin += 50
    }
  })
  const chat: [string, string, number][] = [
    ['Ana', 'Ko uči danas za kolokvijum iz OE?', 190],
    ['Luka', 'Ja, krećem sa sesijom od 90 min 💪', 175],
    ['Jovana', 'Ja ću posle predavanja, ostavite mi svetla upaljena 😅', 120],
    ['Ana', 'Luka, ne diraj mi bazen 😂', 30],
  ]
  w.messages = chat.map(([who, body, minAgo], i) => ({
    id: i + 1, groupId: g.id, userId: `bot-${who.toLowerCase()}`, username: who, body, at: new Date(now - minAgo * 60000).toISOString(),
  }))
  return w
}

export class LocalBackend implements Backend {
  readonly mode = 'demo' as const
  private w: World

  constructor() {
    let w: World | null = null
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) w = JSON.parse(raw) as World
    } catch { /* nema storage-a */ }
    this.w = w ?? seedWorld()
  }

  private save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.w)) } catch { /* ignore */ }
  }
  private me(): UserRow {
    const u = this.w.current ? this.w.users[this.w.current] : null
    if (!u) throw new GameError('Nisi prijavljen.')
    return u
  }
  private mine(userId: string) { return this.w.parcels.filter(p => p.ownerId === userId) }
  private litDays(userId: string): Set<string> {
    return new Set(this.w.sessions.filter(s => s.userId === userId && s.completed && s.minutes >= LIGHTS_MIN).map(s => belgradeDay(s.start)))
  }
  private bonuses(userId: string): Bonuses {
    return bonusesOf(this.mine(userId), this.w.users[userId]?.decor ?? [])
  }
  private others(u: UserRow) {
    if (!u.groupId) return []
    const ids = new Set(Object.values(this.w.users).filter(x => x.groupId === u.groupId && x.id !== u.id).map(x => x.id))
    return this.w.parcels.filter(p => ids.has(p.ownerId))
  }
  private pay(u: UserRow, cost: Parameters<typeof canAfford>[1]) {
    if (!canAfford(u.wallet, cost)) throw new GameError('Nemaš dovoljno materijala.')
    u.wallet = subtract(u.wallet, cost)
  }

  async currentUser() {
    const u = this.w.current ? this.w.users[this.w.current] : null
    return u ? { id: u.id, username: u.username } : null
  }

  async signUp(username: string, password: string) {
    const name = username.trim()
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) throw new GameError('Korisničko ime: 3–20 znakova, slova, brojevi i _.')
    if (password.length < 8) throw new GameError('Lozinka mora imati bar 8 znakova.')
    if (Object.values(this.w.users).some(u => u.username.toLowerCase() === name.toLowerCase())) throw new GameError('To korisničko ime je zauzeto.')
    const id = uid()
    this.w.users[id] = {
      id, username: name, houseLevel: 1, wallet: { struja: 0, drvo: 0, cigle: 0, staklo: 0 }, totalMin: 0,
      decor: [], trophies: [], championCount: 0, groupId: null, passHash: hash(password),
    }
    this.w.parcels.push({ id: uid(), ownerId: id, x: 0, y: 0, building: 'house' })
    this.w.current = id
    // U demo režimu odmah ulaziš u grupu sa izmišljenim prijateljima
    const demo = this.w.groups.find(g => g.code === DEMO_CODE)
    if (demo) this.moveInto(this.w.users[id], demo.id)
    this.save()
  }

  async signIn(username: string, password: string) {
    const u = Object.values(this.w.users).find(x => x.username.toLowerCase() === username.trim().toLowerCase() && x.passHash)
    if (!u || u.passHash !== hash(password)) throw new GameError('Pogrešno korisničko ime ili lozinka.')
    this.w.current = u.id
    this.save()
  }

  async signOut() { this.w.current = null; this.save() }

  async load(): Promise<MyState> {
    const u = this.me()
    const { passHash: _p, ...profile } = u
    void _p
    return {
      profile: structuredClone(profile),
      parcels: structuredClone(this.mine(u.id)),
      sessions: this.w.sessions.filter(s => s.userId === u.id).map(({ userId: _u, endedAt: _e, ...s }) => { void _u; void _e; return s }),
    }
  }

  async startSession(planned: number, strict: boolean, subject: string) {
    const u = this.me()
    // Stara nezavršena sesija (npr. zatvoren prozor) se zatvara kao prekinuta
    for (const old of this.w.sessions.filter(x => x.userId === u.id && !x.endedAt)) await this.finishSession(old.id, false)
    const p = Math.max(5, Math.min(MAX_SESSION_MIN, Math.round(planned)))
    const s: SessionRow = { id: uid(), userId: u.id, start: new Date().toISOString(), planned: p, minutes: -1, completed: false, strict, subject }
    this.w.sessions.push(s)
    this.save()
    return { id: s.id, startedAt: Date.parse(s.start) }
  }

  async finishSession(id: string, completed: boolean): Promise<FinishResult> {
    const u = this.me()
    const s = this.w.sessions.find(x => x.id === id && x.userId === u.id)
    if (!s || s.endedAt) throw new GameError('Sesija ne postoji ili je već završena.')
    const now = Date.now()
    const elapsedSec = Math.floor((now - Date.parse(s.start)) / 1000)
    const today = belgradeDay(now)
    const sDay = belgradeDay(s.start)
    const usedToday = this.w.sessions.filter(x => x.userId === u.id && x.endedAt && belgradeDay(x.start) === sDay).reduce((a, x) => a + x.minutes, 0)
    // 90 s tolerancije za kašnjenje (isto kao na serveru)
    const done = completed && elapsedSec >= s.planned * 60 - 90
    const minutes = Math.max(0, Math.min(s.planned, done ? s.planned : Math.floor(elapsedSec / 60), MAX_SESSION_MIN, DAILY_CAP_MIN - usedToday))
    const b = this.bonuses(u.id)
    const streak = currentStreak(this.litDays(u.id), today, b.legends.includes('golubac'))
    const reward = sessionReward(minutes, done, s.strict, streak, b)
    s.minutes = minutes; s.completed = done; s.endedAt = new Date(now).toISOString()
    u.wallet = add(u.wallet, reward)
    u.totalMin += minutes
    this.save()
    return { minutes, reward, completed: done }
  }

  /** Samo demo: simulira završenu sesiju u prošlosti, da brzo isprobaš napredak */
  async demoAddSession(minutes: number, strict = false) {
    const u = this.me()
    // svaka simulirana sesija ide jedan dan unazad, da ne udari u dnevni maksimum
    const back = this.w.sessions.filter(x => x.userId === u.id && x.subject === 'Demo sesija').length
    const start = new Date(Date.now() - minutes * 60000 - 1000 - back * 86400000)
    const s: SessionRow = { id: uid(), userId: u.id, start: start.toISOString(), planned: minutes, minutes: -1, completed: false, strict, subject: 'Demo sesija' }
    this.w.sessions.push(s)
    return this.finishSession(s.id, true)
  }

  async upgradeHouse() {
    const u = this.me()
    if (u.houseLevel >= 4) throw new GameError('Već imaš Vilu.')
    const next = (u.houseLevel + 1) as HouseLevel
    this.pay(u, HOUSE[next].cost)
    u.houseLevel = next
    this.save()
  }

  async buyParcel(x: number, y: number) {
    const u = this.me()
    if (u.houseLevel < 4) throw new GameError('Parcele se otključavaju kad sagradiš Vilu.')
    const mine = this.mine(u.id)
    if (!canBuyCell({ x, y }, mine, this.others(u))) throw new GameError('Ovu parcelu ne možeš da kupiš.')
    this.pay(u, parcelCost(mine.length + 1))
    this.w.parcels.push({ id: uid(), ownerId: u.id, x, y, building: null })
    this.save()
  }

  async build(parcelId: string, kind: BuildingKind) {
    const u = this.me()
    const p = this.w.parcels.find(x => x.id === parcelId && x.ownerId === u.id)
    if (!p || p.building) throw new GameError('Parcela nije slobodna.')
    this.pay(u, BUILDINGS[kind].cost)
    p.building = kind
    this.save()
  }

  async buildAt(x: number, y: number, kind: BuildingKind | LegendKind) {
    const u = this.me()
    if (u.houseLevel < 4) throw new GameError('Širenje se otključava kad sagradiš Vilu.')
    if (!canBuyCell({ x, y }, this.mine(u.id), this.others(u))) throw new GameError('Ovde ne možeš da gradiš.')
    const p: Parcel = { id: uid(), ownerId: u.id, x, y, building: null }
    this.w.parcels.push(p)
    try {
      if (kind in BUILDINGS) await this.build(p.id, kind as BuildingKind)
      else await this.placeLegend(p.id, kind as LegendKind)
    } catch (e) {
      this.w.parcels = this.w.parcels.filter(x => x.id !== p.id)
      throw e
    }
  }

  async placeLegend(parcelId: string, kind: LegendKind) {
    const u = this.me()
    const p = this.w.parcels.find(x => x.id === parcelId && x.ownerId === u.id)
    if (!p || p.building) throw new GameError('Parcela nije slobodna.')
    if (this.mine(u.id).some(x => x.building === kind)) throw new GameError('Ovu legendu već imaš.')
    const lp = legendProgress(u.totalMin, bestStreak(this.litDays(u.id)), u.championCount).find(l => l.kind === kind)
    if (!lp?.unlocked) throw new GameError('Legenda još nije otključana.')
    p.building = kind
    p.golden = !this.others(u).some(o => o.building === kind)
    this.save()
  }

  async buyDecor(kind: DecorKind) {
    const u = this.me()
    if (u.decor.includes(kind)) throw new GameError('Ovaj ukras već imaš.')
    this.pay(u, DECOR[kind].cost)
    u.decor = [...u.decor, kind]
    this.save()
  }

  private protectedToday(userId: string): boolean {
    const today = belgradeDay(Date.now())
    return this.w.sessions.some(s => s.userId === userId && (
      (s.completed && s.minutes >= LIGHTS_MIN && belgradeDay(s.start) === today) ||
      (!s.endedAt && s.minutes < 0 && Date.now() - Date.parse(s.start) < (s.planned + 5) * 60000)))
  }

  async setAvatar(data: string | null) {
    this.me().avatar = data
    this.save()
  }

  async messages(afterId: number): Promise<ChatMessage[]> {
    const u = this.me()
    if (!u.groupId) return []
    return (this.w.messages ?? []).filter(m => m.groupId === u.groupId && m.id > afterId).slice(-100)
      .map(({ groupId: _g, ...m }) => ({ ...m, username: this.w.users[m.userId]?.username ?? m.username }))
  }

  async sendMessage(body: string) {
    const u = this.me()
    if (!u.groupId) throw new GameError('Čet radi samo u grupi.')
    const b = body.trim()
    if (!b) throw new GameError('Poruka je prazna.')
    if (b.length > 500) throw new GameError('Poruka može da ima najviše 500 znakova.')
    const list = (this.w.messages ??= [])
    list.push({ id: (list.at(-1)?.id ?? 0) + 1, groupId: u.groupId, userId: u.id, username: u.username, body: b, at: new Date().toISOString() })
    this.save()
  }

  async deleteMessage(id: number) {
    const u = this.me()
    this.w.messages = (this.w.messages ?? []).filter(m => !(m.id === id && m.userId === u.id))
    this.save()
  }

  async conquer(x: number, y: number) {
    const u = this.me()
    const target = this.others(u).find(p => p.x === x && p.y === y)
    if (!target) throw new GameError('Tu nema tuđe parcele.')
    const mine = this.mine(u.id)
    if (u.houseLevel < 4) throw new GameError('Osvajanje se otključava kad sagradiš Vilu.')
    if (this.protectedToday(target.ownerId)) throw new GameError('Vlasnik je danas učio, svetla ga štite.')
    if (!canConquer(target, false, mine, u.houseLevel)) throw new GameError('Ovu parcelu ne možeš da osvojiš.')
    const price = conquerCost(!!target.building, mine.length, mine.some(p => p.building === 'genex'))
    this.pay(u, { struja: price })
    const victim = this.w.users[target.ownerId]
    victim.wallet = add(victim.wallet, refundOf(target.building))
    ;(this.w.events ??= []).unshift({ groupId: u.groupId!, attacker: u.username, victim: victim.username, building: target.building, at: new Date().toISOString() })
    this.w.events = this.w.events.slice(0, 50)
    target.ownerId = u.id
    target.building = null
    target.golden = false
    this.save()
  }

  private moveInto(u: UserRow, groupId: string) {
    const others = Object.values(this.w.users).filter(x => x.groupId === groupId && x.id !== u.id).map(x => x.id)
    const otherCells = this.w.parcels.filter(p => others.includes(p.ownerId))
    const mine = this.mine(u.id).sort((a, b) => (a.building === 'house' ? -1 : 0) - (b.building === 'house' ? -1 : 0))
    const { dx, dy } = placeEstate(mine, otherCells)
    for (const p of mine) { p.x += dx; p.y += dy }
    u.groupId = groupId
  }

  async createGroup(name: string) {
    const u = this.me()
    if (u.groupId) throw new GameError('Već si u grupi.')
    const n = name.trim()
    if (n.length < 2 || n.length > 40) throw new GameError('Ime grupe: 2–40 znakova.')
    const g: GroupRow = { id: uid(), name: n, code: `FOCH-${Math.floor(1000 + Math.random() * 9000)}` }
    this.w.groups.push(g)
    this.moveInto(u, g.id)
    this.save()
  }

  async joinGroup(code: string) {
    const u = this.me()
    if (u.groupId) throw new GameError('Već si u grupi.')
    const g = this.w.groups.find(x => x.code.toUpperCase() === code.trim().toUpperCase())
    if (!g) throw new GameError('Ne postoji grupa sa tim kodom.')
    if (Object.values(this.w.users).filter(x => x.groupId === g.id).length >= MAX_GROUP) throw new GameError(`Grupa je puna (najviše ${MAX_GROUP}).`)
    this.moveInto(u, g.id)
    this.save()
  }

  async leaveGroup() {
    const u = this.me()
    u.groupId = null
    this.save()
  }

  async group(): Promise<GroupInfo | null> {
    const u = this.me()
    if (!u.groupId) return null
    const g = this.w.groups.find(x => x.id === u.groupId)
    if (!g) return null
    const members = Object.values(this.w.users).filter(x => x.groupId === g.id)
    const { start, end } = seasonRange(seasonOf(Date.now()))
    const today = belgradeDay(Date.now())
    const ids = new Set(members.map(m => m.id))
    return {
      id: g.id, name: g.name, code: g.code,
      lastMessageId: Math.max(0, ...(this.w.messages ?? []).filter(m => m.groupId === g.id).map(m => m.id)),
      events: (this.w.events ?? []).filter(e => e.groupId === g.id).slice(0, 10).map(({ groupId: _g, ...e }) => e),
      parcels: structuredClone(this.w.parcels.filter(p => ids.has(p.ownerId))),
      members: members.map(m => {
        const ss = this.w.sessions.filter(s => s.userId === m.id && s.minutes > 0)
        const ps = this.mine(m.id)
        return {
          id: m.id, username: m.username, houseLevel: m.houseLevel,
          seasonMin: ss.filter(s => { const d = belgradeDay(s.start); return d >= start && d < end }).reduce((a, s) => a + s.minutes, 0),
          lit: ss.some(s => s.completed && s.minutes >= LIGHTS_MIN && belgradeDay(s.start) === today),
          // u demou Luka "uči" da bi se videlo kako izgleda
          studying: m.id === 'bot-luka' || this.w.sessions.some(s => s.userId === m.id && !s.endedAt && Date.now() - Date.parse(s.start) < (s.planned + 5) * 60000),
          parcels: ps.length,
          points: estatePoints(ps, m.decor, m.trophies.length),
          avatar: m.avatar ?? null,
          trophies: m.trophies,
        }
      }),
    }
  }

  async claimSeasonRewards() {
    const u = this.w.current ? this.w.users[this.w.current] : null
    if (!u?.groupId) return
    const season = prevSeason(seasonOf(Date.now()))
    const key = `${u.groupId}:${season}`
    if (this.w.awards.includes(key)) return
    const { start, end } = seasonRange(season)
    const members = Object.values(this.w.users).filter(x => x.groupId === u.groupId)
    const totals = members.map(m => ({
      m, t: this.w.sessions.filter(s => s.userId === m.id && s.minutes > 0 && belgradeDay(s.start) >= start && belgradeDay(s.start) < end).reduce((a, s) => a + s.minutes, 0),
    })).filter(x => x.t > 0).sort((a, b) => b.t - a.t)
    const kinds: TrophyKind[] = ['zlato', 'srebro', 'bronza']
    totals.slice(0, 3).forEach((x, i) => {
      x.m.trophies = [...x.m.trophies, { kind: kinds[i], season }]
      if (i === 0) x.m.championCount += 1
    })
    this.w.awards.push(key)
    this.save()
  }

  async loadUserData() { const u = this.me(); return this.w.userData[u.id] ?? null }
  async saveUserData(data: unknown) { const u = this.me(); this.w.userData[u.id] = data; this.save() }

  async deleteAccount() {
    const u = this.me()
    delete this.w.users[u.id]
    this.w.messages = (this.w.messages ?? []).filter(m => m.userId !== u.id)
    this.w.parcels = this.w.parcels.filter(p => p.ownerId !== u.id)
    this.w.sessions = this.w.sessions.filter(s => s.userId !== u.id)
    delete this.w.userData[u.id]
    this.w.current = null
    this.save()
  }

  /** Samo demo: briše ceo demo svet */
  resetWorld() { this.w = seedWorld(); this.save() }
}
