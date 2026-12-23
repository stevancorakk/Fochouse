/**
 * Pravi režim: nalozi i podaci u Supabase bazi (supabase/schema.sql).
 * Nalog je korisničko ime + lozinka; Supabase interno traži mejl,
 * pa pravimo lažnu adresu korisnickoime@users.fochouse.app (mejlovi se nikad ne šalju).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { BuildingKind, DecorKind, HouseLevel, LegendKind, ParcelBuilding, Wallet } from './rules'
import { GameError, type Backend, type ChatMessage, type FinishResult, type GroupInfo, type MyState, type Trophy } from './types'

const EMAIL_DOMAIN = 'users.fochouse.app'
const toEmail = (u: string) => `${u.trim().toLowerCase()}@${EMAIL_DOMAIN}`

interface ProfileRow {
  id: string; username: string; house_level: number; struja: number; drvo: number; cigle: number; staklo: number
  total_min: number; decor: string[]; trophies: Trophy[]; champion_count: number; group_id: string | null
  avatar?: string | null
}

function fail(e: { message?: string } | null): never {
  const m = e?.message ?? 'Greška na serveru.'
  if (/Invalid login credentials/i.test(m)) throw new GameError('Pogrešno korisničko ime ili lozinka.')
  if (/already registered|already exists/i.test(m)) throw new GameError('To korisničko ime je zauzeto.')
  if (/Failed to fetch|NetworkError/i.test(m)) throw new GameError('Nema veze sa serverom. Proveri internet.')
  throw new GameError(m)
}

export class SupabaseBackend implements Backend {
  readonly mode = 'online' as const
  private sb: SupabaseClient

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } })
  }

  private async uid(): Promise<string> {
    const { data } = await this.sb.auth.getSession()
    const id = data.session?.user.id
    if (!id) throw new GameError('Nisi prijavljen.')
    return id
  }
  private async rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args)
    if (error) fail(error)
    return data as T
  }

  async currentUser() {
    const { data } = await this.sb.auth.getSession()
    const u = data.session?.user
    if (!u) return null
    return { id: u.id, username: (u.user_metadata?.username as string) ?? u.email?.split('@')[0] ?? '' }
  }

  async signUp(username: string, password: string) {
    const name = username.trim()
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) throw new GameError('Korisničko ime: 3–20 znakova, slova, brojevi i _.')
    if (password.length < 8) throw new GameError('Lozinka mora imati bar 8 znakova.')
    const { data, error } = await this.sb.auth.signUp({ email: toEmail(name), password, options: { data: { username: name } } })
    if (error) fail(error)
    if (!data.session) throw new GameError('Nalog je napravljen, ali prijava nije uspela. U Supabase-u isključi „Confirm email“ (vidi UPUTSTVO.md).')
  }

  async signIn(username: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email: toEmail(username), password })
    if (error) fail(error)
  }

  async signOut() { await this.sb.auth.signOut() }

  async load(): Promise<MyState> {
    const id = await this.uid()
    const since = new Date(Date.now() - 400 * 86400000).toISOString()
    const [p, parcels, sessions] = await Promise.all([
      this.sb.from('profiles').select('*').eq('id', id).single<ProfileRow>(),
      this.sb.from('parcels').select('*').eq('owner_id', id),
      this.sb.from('sessions').select('*').eq('user_id', id).not('ended_at', 'is', null).gte('started_at', since).order('started_at'),
    ])
    if (p.error) fail(p.error)
    if (parcels.error) fail(parcels.error)
    if (sessions.error) fail(sessions.error)
    const r = p.data
    return {
      profile: {
        id: r.id, username: r.username, houseLevel: r.house_level as HouseLevel,
        wallet: { struja: r.struja, drvo: r.drvo, cigle: r.cigle, staklo: r.staklo },
        totalMin: r.total_min, decor: r.decor as DecorKind[], trophies: r.trophies ?? [], championCount: r.champion_count, groupId: r.group_id, avatar: r.avatar ?? null,
      },
      parcels: (parcels.data ?? []).map(x => ({ id: x.id, ownerId: x.owner_id, x: x.x, y: x.y, building: x.building as ParcelBuilding, golden: x.golden })),
      sessions: (sessions.data ?? []).map(s => ({
        id: s.id, start: s.started_at, planned: s.planned, minutes: s.minutes, completed: s.completed, strict: s.strict_mode, subject: s.subject ?? undefined,
      })),
    }
  }

  async startSession(planned: number, strict: boolean, subject: string) {
    const r = await this.rpc<{ id: string; started_at: string }>('start_session', { p_planned: Math.round(planned), p_strict: strict, p_subject: subject })
    return { id: r.id, startedAt: Date.parse(r.started_at) }
  }
  async finishSession(id: string, completed: boolean): Promise<FinishResult> {
    const r = await this.rpc<{ minutes: number; reward: Wallet; completed: boolean }>('finish_session', { p_id: id, p_completed: completed })
    return r
  }
  async upgradeHouse() { await this.rpc('upgrade_house') }
  async buyParcel(x: number, y: number) { await this.rpc('buy_parcel', { p_x: x, p_y: y }) }
  async buildAt(x: number, y: number, kind: BuildingKind | LegendKind) { await this.rpc('build_at', { p_x: x, p_y: y, p_kind: kind }) }
  async conquer(x: number, y: number) { await this.rpc('conquer', { p_x: x, p_y: y }) }
  async build(parcelId: string, kind: BuildingKind) { await this.rpc('build', { p_parcel: parcelId, p_kind: kind }) }
  async placeLegend(parcelId: string, kind: LegendKind) { await this.rpc('place_legend', { p_parcel: parcelId, p_kind: kind }) }
  async buyDecor(kind: DecorKind) { await this.rpc('buy_decor', { p_kind: kind }) }
  async createGroup(name: string) { await this.rpc('create_group', { p_name: name }) }
  async joinGroup(code: string) { await this.rpc('join_group', { p_code: code }) }
  async leaveGroup() { await this.rpc('leave_group') }
  async group(): Promise<GroupInfo | null> {
    const g = await this.rpc<GroupInfo | null>('group_overview')
    return g ? { ...g, events: g.events ?? [], lastMessageId: g.lastMessageId ?? 0 } : null
  }
  async setAvatar(data: string | null) { await this.rpc('set_avatar', { p_data: data ?? '' }) }
  async messages(afterId: number): Promise<ChatMessage[]> { return (await this.rpc<ChatMessage[]>('get_messages', { p_after: afterId })) ?? [] }
  async sendMessage(body: string) { await this.rpc('send_message', { p_body: body }) }
  async deleteMessage(id: number) { await this.rpc('delete_message', { p_id: id }) }
  async claimSeasonRewards() { await this.rpc('claim_season_rewards') }

  async loadUserData() {
    const id = await this.uid()
    const { data, error } = await this.sb.from('user_data').select('data').eq('user_id', id).maybeSingle()
    if (error) fail(error)
    return data?.data ?? null
  }
  async saveUserData(payload: unknown) {
    const id = await this.uid()
    const { error } = await this.sb.from('user_data').upsert({ user_id: id, data: payload, updated_at: new Date().toISOString() })
    if (error) fail(error)
  }
  async deleteAccount() {
    await this.rpc('delete_account')
    await this.sb.auth.signOut()
  }
}
