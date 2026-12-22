import { describe, expect, it } from 'vitest'
import {
  bestStreak, canBuyCell, canConquer, conquerCost, refundOf, placeEstate, currentStreak, parcelCost, seasonOf, seasonRange, prevSeason, sessionReward, spawnCell,
  legendProgress, estatePoints,
} from './rules'

describe('zarada', () => {
  it('kratka završena sesija daje samo drvo', () => {
    expect(sessionReward(30, true, false, 0)).toEqual({ struja: 30, drvo: 5, cigle: 0, staklo: 0 })
  })
  it('50 minuta daje drvo i cigle', () => {
    expect(sessionReward(50, true, false, 0)).toEqual({ struja: 50, drvo: 10, cigle: 5, staklo: 0 })
  })
  it('90+ minuta daje i staklo', () => {
    expect(sessionReward(120, true, false, 0)).toEqual({ struja: 120, drvo: 15, cigle: 10, staklo: 2 })
  })
  it('prekinuta sesija daje samo struju', () => {
    expect(sessionReward(40, false, false, 0)).toEqual({ struja: 40, drvo: 0, cigle: 0, staklo: 0 })
  })
  it('strogi režim ×1.5 i niz najviše +20%', () => {
    expect(sessionReward(50, true, true, 0)).toEqual({ struja: 75, drvo: 15, cigle: 8, staklo: 0 })
    expect(sessionReward(100, true, false, 30).struja).toBe(120)
  })
  it('solarne farme se ne slažu preko tri', () => {
    const r = sessionReward(100, true, false, 0, { counts: { solar: 5 }, decor: [], legends: [] })
    expect(r.struja).toBe(160)
  })
  it('bašta dodaje drvo', () => {
    expect(sessionReward(50, true, false, 0, { counts: { garden: 1 }, decor: [], legends: [] }).drvo).toBe(15)
  })
  it('građevine rade po minutu i kad prekineš', () => {
    const b = { counts: { gardos: 1, hotel: 1, blok45: 1, immo: 1 }, decor: ['lampa', 'bunar'] as ('lampa' | 'bunar')[], legends: [] }
    expect(sessionReward(60, false, false, 0, b)).toEqual({ struja: 72, drvo: 0, cigle: 6, staklo: 2 })
  })
})

describe('niz dana', () => {
  const s = (...d: string[]) => new Set(d)
  it('računa danas i unazad', () => {
    expect(currentStreak(s('2026-12-20', '2026-12-21', '2026-12-22'), '2026-12-22')).toBe(3)
  })
  it('ako danas još nisi učio, niz traje od juče', () => {
    expect(currentStreak(s('2026-12-20', '2026-12-21'), '2026-12-22')).toBe(2)
  })
  it('prekid vraća na nulu', () => {
    expect(currentStreak(s('2026-12-18', '2026-12-20'), '2026-12-22')).toBe(0)
  })
  it('štit preskače jedan dan', () => {
    expect(currentStreak(s('2026-12-17', '2026-12-18', '2026-12-20', '2026-12-21'), '2026-12-21', true)).toBe(4)
  })
  it('najduži niz', () => {
    expect(bestStreak(s('2026-01-01', '2026-01-02', '2026-01-03', '2026-02-01'))).toBe(3)
  })
})

describe('sezone', () => {
  it('decembar je četvrta sezona', () => {
    expect(seasonOf('2026-12-22T10:00:00Z')).toBe('2026-S4')
    expect(seasonRange('2026-S4')).toMatchObject({ start: '2026-10-01', end: '2027-01-01' })
    expect(prevSeason('2027-S1')).toBe('2026-S4')
  })
})

describe('parcele i mapa', () => {
  it('cena raste', () => {
    expect(parcelCost(2)).toEqual({ cigle: 40, staklo: 1 })
    expect(parcelCost(5)).toEqual({ cigle: 70, staklo: 2 })
    expect(parcelCost(10)).toEqual({ cigle: 120, staklo: 5 })
  })
  it('kupovina samo uz svoju parcelu i ne uz tuđu', () => {
    const mine = [{ x: 0, y: 0 }]
    expect(canBuyCell({ x: 1, y: 0 }, mine, [])).toBe(true)
    expect(canBuyCell({ x: 1, y: 1 }, mine, [])).toBe(false)
    expect(canBuyCell({ x: 1, y: 0 }, mine, [{ x: 2, y: 1 }])).toBe(false)
  })
  it('posed novog člana se pomera dalje od tuđeg', () => {
    const { dx, dy } = placeEstate([{ x: 0, y: 0 }, { x: 1, y: 0 }], [{ x: 0, y: 0 }])
    expect(Math.max(Math.abs(dx), Math.abs(dy))).toBeGreaterThanOrEqual(4)
  })
  it('novi član dobija slobodno mesto', () => {
    const c = spawnCell([{ x: 0, y: 0 }])
    expect(Math.max(Math.abs(c.x), Math.abs(c.y))).toBeGreaterThanOrEqual(4)
  })
})

describe('legende i poeni', () => {
  it('Pobednik na 100 h', () => {
    expect(legendProgress(6000, 0, 0)[0].unlocked).toBe(true)
    expect(legendProgress(5999, 0, 0)[0].unlocked).toBe(false)
    expect(legendProgress(0, 0, 2)[3].unlocked).toBe(true)
  })
  it('osvajanje: cena, domet i štit', () => {
    expect(conquerCost(true, 4, false)).toBe(1100)
    expect(conquerCost(false, 4, true)).toBe(640)
    const mine = [{ x: 0, y: 0 }, { x: 1, y: 0 }]
    expect(canConquer({ x: 3, y: 1, building: 'garden' }, false, mine, 4)).toBe(true)
    expect(canConquer({ x: 4, y: 0, building: 'garden' }, false, mine, 4)).toBe(false)
    expect(canConquer({ x: 3, y: 1, building: 'garden' }, true, mine, 4)).toBe(false)
    expect(canConquer({ x: 3, y: 1, building: 'house' }, false, mine, 4)).toBe(false)
    expect(canConquer({ x: 3, y: 1, building: 'avala' }, false, mine, 4)).toBe(false)
    expect(refundOf('blok45')).toEqual({ cigle: 100, staklo: 7 })
  })
  it('poeni poseda', () => {
    expect(estatePoints([{ building: 'house' }, { building: 'pool' }, { building: 'avala' }], ['lampa'], 1)).toBe(9)
  })
})
