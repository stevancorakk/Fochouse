/**
 * Proverava supabase/schema.sql na pravom Postgres-u (PGlite, u memoriji),
 * sa lažnim auth slojem koji glumi Supabase.
 */
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const SQL = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8').replace('create extension if not exists pgcrypto;', '')

const AUTH_STUB = `
create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
`

let db: PGlite
const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const C = '00000000-0000-0000-0000-00000000000c'
const as = (u: string) => db.query(`select set_config('test.uid', $1, false)`, [u])
const one = async <T = Record<string, unknown>>(q: string, p: unknown[] = []) => (await db.query<T>(q, p)).rows[0]

beforeAll(async () => {
  db = new PGlite()
  await db.exec(AUTH_STUB)
  await db.exec(SQL)
  await db.query(`insert into auth.users values ($1, '{"username":"marko"}'), ($2, '{"username":"ana"}'), ($3, '{"username":"jovan"}')`, [A, B, C])
})

describe('schema.sql', () => {
  it('novi nalog dobija profil i šator', async () => {
    const p = await one<{ username: string; house_level: number }>('select username, house_level from public.profiles where id = $1', [A])
    expect(p).toMatchObject({ username: 'marko', house_level: 1 })
    expect((await one<{ n: number }>('select count(*)::int n from public.parcels where owner_id = $1', [A])).n).toBe(1)
  })

  it('sesija od 50 min donosi istu zaradu kao u aplikaciji', async () => {
    await as(A)
    const s = await one<{ r: { id: string } }>(`select public.start_session(50, false, 'MAT2') r`)
    await db.query(`update public.sessions set started_at = now() - interval '51 minutes' where id = $1`, [s.r.id])
    const f = await one<{ r: { minutes: number; completed: boolean; reward: Record<string, number> } }>(`select public.finish_session($1, true) r`, [s.r.id])
    expect(f.r).toMatchObject({ minutes: 50, completed: true, reward: { struja: 50, drvo: 10, cigle: 5, staklo: 0 } })
  })

  it('sesija do kraja daje materijale i kad server izbroji par sekundi manje', async () => {
    await as(C)
    const s = await one<{ r: { id: string } }>(`select public.start_session(90, false, 'OS') r`)
    await db.query(`update public.sessions set started_at = now() - interval '89 minutes 20 seconds' where id = $1`, [s.r.id])
    const f = await one<{ r: { minutes: number; completed: boolean; reward: Record<string, number> } }>(`select public.finish_session($1, true) r`, [s.r.id])
    expect(f.r).toMatchObject({ minutes: 90, completed: true, reward: { struja: 90, drvo: 15, cigle: 10, staklo: 2 } })
    // odustajanje posle 40 min: samo struja
    const q = await one<{ r: { id: string } }>(`select public.start_session(120, false, 'OS') r`)
    await db.query(`update public.sessions set started_at = now() - interval '40 minutes' where id = $1`, [q.r.id])
    const g = await one<{ r: { minutes: number; completed: boolean } }>(`select public.finish_session($1, false) r`, [q.r.id])
    expect(g.r).toMatchObject({ minutes: 40, completed: false })
  })

  it('strogi režim i niz', async () => {
    await as(A)
    const s = await one<{ r: { id: string } }>(`select public.start_session(50, true, '') r`)
    await db.query(`update public.sessions set started_at = now() - interval '50 minutes' where id = $1`, [s.r.id])
    const f = await one<{ r: { reward: Record<string, number> } }>(`select public.finish_session($1, true) r`, [s.r.id])
    // niz je 1 (danas već svetli) → ×1.02, strogi ×1.5
    expect(f.r.reward).toEqual({ struja: 77, drvo: 15, cigle: 8, staklo: 0 })
  })

  it('nadogradnja traži materijale', async () => {
    await as(A)
    await expect(db.query('select public.upgrade_house()')).rejects.toThrow(/Nemaš dovoljno/)
    await db.query(`update public.profiles set struja = 5000, drvo = 500, cigle = 500, staklo = 100 where id = $1`, [A])
    await db.query('select public.upgrade_house()'); await db.query('select public.upgrade_house()'); await db.query('select public.upgrade_house()')
    expect((await one<{ house_level: number }>('select house_level from public.profiles where id = $1', [A])).house_level).toBe(4)
  })

  it('grupa: pravljenje, ulazak i mapa bez preklapanja', async () => {
    await as(A)
    const c = await one<{ c: string }>(`select public.create_group('ETF ekipa') c`)
    await as(B)
    await db.query('select public.join_group($1)', [c.c])
    const ov = await one<{ g: { members: unknown[]; parcels: { x: number; y: number }[] } }>('select public.group_overview() g')
    expect(ov.g.members).toHaveLength(2)
    const [p1, p2] = ov.g.parcels
    expect(Math.max(Math.abs(p1.x - p2.x), Math.abs(p1.y - p2.y))).toBeGreaterThanOrEqual(4)
  })

  it('parcela: samo uz svoju, plaća se, gradi se', async () => {
    await as(A)
    const home = await one<{ x: number; y: number }>(`select x, y from public.parcels where owner_id = $1`, [A])
    await expect(db.query('select public.buy_parcel($1, $2)', [home.x + 2, home.y])).rejects.toThrow(/ne možeš/)
    await db.query('select public.buy_parcel($1, $2)', [home.x + 1, home.y])
    const p = await one<{ id: string }>(`select id from public.parcels where owner_id = $1 and building is null`, [A])
    await db.query(`select public.build($1, 'solar')`, [p.id])
    const w = await one<{ cigle: number; staklo: number }>('select cigle, staklo from public.profiles where id = $1', [A])
    expect(w).toEqual({ cigle: 500 - 30 - 60 - 40, staklo: 100 - 20 - 1 - 20 })
  })

  it('tuđe sesije se ne vide direktno', async () => {
    await db.exec('grant usage on schema public to authenticated; grant select on all tables in schema public to authenticated')
    await db.exec('set role authenticated')
    await as(B)
    const n = await one<{ n: number }>('select count(*)::int n from public.sessions')
    expect(n.n).toBe(0)
    await as(A)
    const mine = await one<{ n: number }>('select count(*)::int n from public.sessions')
    expect(mine.n).toBe(2)
    await db.exec('reset role')
  })

  it('osvajanje: cena, nadoknada, štit i zabrane', async () => {
    const D = '00000000-0000-0000-0000-00000000000d', E = '00000000-0000-0000-0000-00000000000e'
    await db.query(`insert into auth.users values ($1, '{"username":"napadac"}'), ($2, '{"username":"zrtva"}')`, [D, E])
    await as(D)
    const c = await one<{ c: string }>(`select public.create_group('Rat') c`)
    await as(E)
    await db.query('select public.join_group($1)', [c.c])
    await db.query(`update public.profiles set house_level = 4, struja = 5000 where id in ($1, $2)`, [D, E])
    const h = await one<{ x: number; y: number }>(`select x, y from public.parcels where owner_id = $1`, [E])
    await db.query(`insert into public.parcels (owner_id, x, y, building) values ($1, $2, $3, 'blok45'), ($1, $2, $4, null), ($5, $6, $3, null)`,
      [E, h.x + 1, h.y, h.y + 1, D, h.x + 3])
    await as(D)
    await expect(db.query('select public.conquer($1, $2)', [h.x, h.y])).rejects.toThrow(/Kuća/)
    await db.query('select public.conquer($1, $2)', [h.x + 1, h.y])
    const p = await one<{ owner_id: string; building: string | null }>('select owner_id, building from public.parcels where x = $1 and y = $2', [h.x + 1, h.y])
    expect(p).toEqual({ owner_id: D, building: null })
    const d = await one<{ struja: number }>('select struja from public.profiles where id = $1', [D])
    expect(d.struja).toBe(5000 - 1000)
    const e = await one<{ cigle: number; staklo: number }>('select cigle, staklo from public.profiles where id = $1', [E])
    expect(e).toEqual({ cigle: 100, staklo: 7 })
    // žrtva danas uči → štit
    await as(E)
    const s = await one<{ r: { id: string } }>(`select public.start_session(30, false, '') r`)
    await as(D)
    await expect(db.query('select public.conquer($1, $2)', [h.x + 1, h.y + 1])).rejects.toThrow(/štite/)
    await as(E)
    await db.query('select public.finish_session($1, false)', [s.r.id])
    await as(D)
    await db.query('select public.conquer($1, $2)', [h.x + 1, h.y + 1])
    const ov = await one<{ g: { events: { attacker: string; victim: string }[] } }>('select public.group_overview() g')
    expect(ov.g.events).toHaveLength(2)
    expect(ov.g.events[0]).toMatchObject({ attacker: 'napadac', victim: 'zrtva' })
  })

  it('zarada sa građevinama ista kao u aplikaciji', async () => {
    const F = '00000000-0000-0000-0000-00000000000f'
    await db.query(`insert into auth.users values ($1, '{"username":"graditelj"}')`, [F])
    await db.query(`insert into public.parcels (owner_id, x, y, building) values ($1, 1, 0, 'gardos'), ($1, 2, 0, 'hotel'), ($1, 3, 0, 'blok45'), ($1, 4, 0, 'immo')`, [F])
    await db.query(`update public.profiles set decor = '{lampa,bunar}' where id = $1`, [F])
    const r = await one<{ r: Record<string, number> }>('select public.session_reward(60, false, false, 0, $1) r', [F])
    expect(r.r).toEqual({ struja: 72, drvo: 0, cigle: 6, staklo: 2 })
  })

  it('nova građevina donosi i parcelu', async () => {
    const G = '00000000-0000-0000-0000-000000000010'
    await db.query(`insert into auth.users values ($1, '{"username":"sirenje"}')`, [G])
    await as(G)
    await expect(db.query(`select public.build_at(1, 0, 'garden')`)).rejects.toThrow(/Vilu/)
    await db.query(`update public.profiles set house_level = 4, drvo = 100, cigle = 0 where id = $1`, [G])
    await expect(db.query(`select public.build_at(2, 0, 'garden')`)).rejects.toThrow(/ne možeš/)
    await expect(db.query(`select public.build_at(1, 0, 'genex')`)).rejects.toThrow(/Nemaš dovoljno/)
    expect((await one<{ n: number }>('select count(*)::int n from public.parcels where owner_id = $1', [G])).n).toBe(1)
    await db.query(`select public.build_at(1, 0, 'garden')`)
    const p = await one<{ building: string }>('select building from public.parcels where owner_id = $1 and x = 1 and y = 0', [G])
    expect(p.building).toBe('garden')
    expect((await one<{ drvo: number }>('select drvo from public.profiles where id = $1', [G])).drvo).toBe(20)
  })

  it('profilna slika i grupni čet', async () => {
    const H = '00000000-0000-0000-0000-000000000011', K = '00000000-0000-0000-0000-000000000012', L = '00000000-0000-0000-0000-000000000013'
    await db.query(`insert into auth.users values ($1, '{"username":"cet_a"}'), ($2, '{"username":"cet_b"}'), ($3, '{"username":"stranac"}')`, [H, K, L])
    await as(H)
    await db.query(`select public.set_avatar('data:image/jpeg;base64,AAAA')`)
    await expect(db.query(`select public.set_avatar('javascript:alert(1)')`)).rejects.toThrow()
    await expect(db.query(`select public.send_message('zdravo')`)).rejects.toThrow(/grupi/)
    const c = await one<{ c: string }>(`select public.create_group('Cet') c`)
    await as(K)
    await db.query('select public.join_group($1)', [c.c])
    await db.query(`select public.send_message('  ćao svima  ')`)
    await expect(db.query(`select public.send_message('   ')`)).rejects.toThrow(/prazna/)
    await as(H)
    const m = await one<{ m: { id: number; username: string; body: string }[] }>('select public.get_messages(0) m')
    expect(m.m).toHaveLength(1)
    expect(m.m[0]).toMatchObject({ username: 'cet_b', body: 'ćao svima' })
    const ov = await one<{ g: { lastMessageId: number; members: { username: string; avatar: string | null }[] } }>('select public.group_overview() g')
    expect(ov.g.lastMessageId).toBe(m.m[0].id)
    expect(ov.g.members.find(x => x.username === 'cet_a')?.avatar).toBe('data:image/jpeg;base64,AAAA')
    // tuđu poruku ne možeš da obrišeš, a stranac ne vidi čet
    await db.query('select public.delete_message($1)', [m.m[0].id])
    expect((await one<{ m: unknown[] }>('select public.get_messages(0) m')).m).toHaveLength(1)
    await as(L)
    expect((await one<{ m: unknown[] }>('select public.get_messages(0) m')).m).toHaveLength(0)
    await as(K)
    await db.query('select public.delete_message($1)', [m.m[0].id])
    expect((await one<{ m: unknown[] }>('select public.get_messages(0) m')).m).toHaveLength(0)
  })
})
