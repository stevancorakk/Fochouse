/**
 * Izometrijski crteži (SVG kao tekst): kuće, parcele, građevine, legende i mapa.
 * Svaka parcela je 6×6 jedinica; mapa ih ređa sa razmakom (staze između).
 */
import type { HouseLevel, LegendKind, ParcelBuilding } from './rules'
import type { Parcel } from './types'

const C = Math.cos(Math.PI / 6)
const S = 0.5
const STEP = 6.8
const TILE_Z = 0.22

export function shade(hex: string, f: number): string {
  const h = hex.replace('#', '')
  let r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16)
  if (f > 1) { r = Math.min(255, Math.round(r + (255 - r) * (f - 1))); g = Math.min(255, Math.round(g + (255 - g) * (f - 1))); b = Math.min(255, Math.round(b + (255 - b) * (f - 1))) }
  else { r = Math.round(r * f); g = Math.round(g * f); b = Math.round(b * f) }
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}

const GRASS = '#8CD162', GRASS_L = '#74BA4C', GRASS_R = '#5FA23C'
const WIN_ON = '#FFD36B', WIN_OFF = '#5B6B86'
const TREES = ['#3FB24F', '#2E9E45', '#58C75A']

type Pt = [number, number]

class Scene {
  parts: string[] = []
  xs: number[] = []
  ys: number[] = []
  bx = 0; by = 0; bz = 0
  u: number
  private gid: string
  constructor(u: number, gid: string) { this.u = u; this.gid = gid }

  P(x: number, y: number, z: number): Pt {
    x += this.bx; y += this.by; z += this.bz
    const X = (x - y) * C * this.u, Y = (x + y) * S * this.u - z * this.u
    this.xs.push(X); this.ys.push(Y)
    return [X, Y]
  }
  poly(pts: Pt[], fill: string, stroke = true, extra = '') {
    const d = pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')
    const st = stroke ? ` stroke="${shade(fill, 0.78)}" stroke-width="1" stroke-linejoin="round"` : ''
    this.parts.push(`<polygon points="${d}" fill="${fill}"${st}${extra}/>`)
  }
  raw(s: string) { this.parts.push(s) }
  box(x: number, y: number, z: number, w: number, d: number, h: number, top: string, left?: string, right?: string, stroke = true) {
    const P = this.P.bind(this)
    left ??= shade(top, 0.82); right ??= shade(top, 0.68)
    this.poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], right, stroke)
    this.poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], left, stroke)
    this.poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top, stroke)
  }
  winR(x: number, y0: number, y1: number, z0: number, z1: number, fill: string) {
    const P = this.P.bind(this); this.poly([P(x, y0, z0), P(x, y1, z0), P(x, y1, z1), P(x, y0, z1)], fill)
  }
  winL(y: number, x0: number, x1: number, z0: number, z1: number, fill: string) {
    const P = this.P.bind(this); this.poly([P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)], fill)
  }
  roof(x: number, y: number, z: number, w: number, d: number, rh: number, color: string, wall?: string, o = 0.35, t = 0.18) {
    const P = this.P.bind(this), ym = y + d / 2, zr = z + rh
    this.poly([P(x - o, y - o, z), P(x + w + o, y - o, z), P(x + w + o, ym, zr), P(x - o, ym, zr)], shade(color, 1.12))
    if (wall) this.poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, ym, zr)], wall)
    this.poly([P(x - o, ym, zr), P(x + w + o, ym, zr), P(x + w + o, y + d + o, z), P(x - o, y + d + o, z)], color)
    this.poly([P(x - o, y + d + o, z), P(x + w + o, y + d + o, z), P(x + w + o, y + d + o, z - t), P(x - o, y + d + o, z - t)], shade(color, 0.7))
    this.poly([P(x + w + o, y - o, z), P(x + w + o, ym, zr), P(x + w + o, y + d + o, z), P(x + w + o, y + d + o, z - t), P(x + w + o, ym, zr - t), P(x + w + o, y - o, z - t)], shade(color, 0.62))
  }
  glow(x: number, y: number, z: number, r = 1.4) {
    const [X, Y] = this.P(x, y, z)
    this.raw(`<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(r * this.u).toFixed(1)}" fill="url(#${this.gid})"/>`)
  }
  circle(x: number, y: number, z: number, r: number, fill: string, extra = '') {
    const [X, Y] = this.P(x, y, z)
    this.raw(`<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(r * this.u).toFixed(1)}" fill="${fill}"${extra}/>`)
  }
  tree(x: number, y: number, z = 0, s = 1, col = TREES[0]) {
    this.box(x - 0.12 * s, y - 0.12 * s, z, 0.24 * s, 0.24 * s, 0.7 * s, '#8A5A3B', undefined, undefined, false)
    const [X, Y] = this.P(x, y, z + 1.25 * s), r = 0.62 * s * this.u
    this.raw(`<circle cx="${X.toFixed(1)}" cy="${(Y + r * 0.25).toFixed(1)}" r="${r.toFixed(1)}" fill="${shade(col, 0.8)}"/><circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(r * 0.92).toFixed(1)}" fill="${col}"/><circle cx="${(X - r * 0.3).toFixed(1)}" cy="${(Y - r * 0.3).toFixed(1)}" r="${(r * 0.38).toFixed(1)}" fill="${shade(col, 1.18)}"/>`)
  }
  bush(x: number, y: number, z = 0, s = 1, col = '#6CC94F') {
    const [X, Y] = this.P(x, y, z + 0.25 * s), r = 0.32 * s * this.u
    this.raw(`<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${r.toFixed(1)}" fill="${shade(col, 0.85)}"/><circle cx="${(X - r * 0.2).toFixed(1)}" cy="${(Y - r * 0.25).toFixed(1)}" r="${(r * 0.7).toFixed(1)}" fill="${col}"/>`)
  }
  flower(x: number, y: number, z = 0, col = '#F6A6C1') {
    const [X, Y] = this.P(x, y, z + 0.12)
    this.raw(`<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(0.11 * this.u).toFixed(1)}" fill="${col}"/><circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(0.04 * this.u).toFixed(1)}" fill="#FFE27A"/>`)
  }
  stone(x: number, y: number, z = 0, s = 0.5) {
    const P = this.P.bind(this); this.poly([P(x, y, z + 0.02), P(x + s, y, z + 0.02), P(x + s, y + s, z + 0.02), P(x, y + s, z + 0.02)], '#E8DCC8')
  }
  svg(label: string, pad = 12): { svg: string; box: [number, number, number, number] } {
    const x0 = Math.min(...this.xs) - pad, x1 = Math.max(...this.xs) + pad, y0 = Math.min(...this.ys) - pad, y1 = Math.max(...this.ys) + pad
    const defs = `<defs><radialGradient id="${this.gid}"><stop offset="0" stop-color="#FFD66B" stop-opacity=".75"/><stop offset="1" stop-color="#FFD66B" stop-opacity="0"/></radialGradient></defs>`
    const box: [number, number, number, number] = [x0, y0, x1 - x0, y1 - y0]
    return {
      box,
      svg: `<svg viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" width="100%" style="display:block" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${defs}${this.parts.join('')}</svg>`,
    }
  }
}

let gidN = 0
const nextGid = () => `g${++gidN}`

// ---------- Kuće (lokalne koordinate parcele 0..6, z od vrha parcele) ----------
function drawHouse(s: Scene, level: HouseLevel, lit: boolean) {
  const W = lit ? WIN_ON : WIN_OFF
  const P = s.P.bind(s)
  if (level === 1) {
    const x = 1.8, y = 2.0, w = 2.2, d = 2.0, hg = 1.6, ym = y + d / 2
    s.poly([P(x, y, 0), P(x + w, y, 0), P(x + w, ym, hg), P(x, ym, hg)], '#F2B66D')
    s.poly([P(x + w, y, 0), P(x + w, y + d, 0), P(x + w, ym, hg)], '#D98C45')
    s.poly([P(x, ym, hg), P(x + w, ym, hg), P(x + w, y + d, 0), P(x, y + d, 0)], '#F5C47F')
    s.poly([P(x + w, y + 0.55, 0), P(x + w, y + d - 0.55, 0), P(x + w, ym, 1.05)], '#6B4226')
    s.box(4.7, 3.9, 0, 0.5, 0.12, 0.12, '#8A5A3B', undefined, undefined, false)
    s.box(4.9, 4.1, 0, 0.5, 0.12, 0.12, '#8A5A3B', undefined, undefined, false)
    if (lit) {
      const [X, Y] = P(4.95, 4.0, 0.35)
      s.raw(`<path d="M${X.toFixed(1)} ${(Y - 0.55 * s.u).toFixed(1)} q${(0.3 * s.u).toFixed(1)} ${(0.35 * s.u).toFixed(1)} 0 ${(0.65 * s.u).toFixed(1)} q-${(0.3 * s.u).toFixed(1)} -${(0.3 * s.u).toFixed(1)} 0 -${(0.65 * s.u).toFixed(1)}z" fill="#FF8A3C"/>`)
      s.glow(4.95, 4.0, 0.4, 1.3)
    }
  } else if (level === 2) {
    s.stone(3.9, 4.5); s.stone(3.7, 5.2)
    s.box(1.6, 1.8, 0, 2.8, 2.4, 1.6, '#C98F5A', '#B97E4C', '#9E6A3E')
    for (let k = 1; k < 4; k++) s.winL(4.2, 1.6, 4.4, k * 0.4, k * 0.4 + 0.03, '#9E6A3E')
    s.winL(4.21, 2.0, 2.6, 0, 1.05, '#6B4226')
    s.winL(4.21, 3.2, 3.9, 0.6, 1.15, W)
    s.winR(4.41, 2.5, 3.3, 0.6, 1.15, W)
    if (lit) s.glow(4.4, 3.6, 0.9, 1.5)
    s.roof(1.6, 1.8, 1.6, 2.8, 2.4, 1.1, '#E5452F', '#9E6A3E')
  } else if (level === 3) {
    s.stone(4.1, 4.7); s.stone(3.8, 5.3); s.flower(1.2, 4.6); s.flower(1.6, 5.1, 0, '#FFFFFF')
    s.box(3.4, 1.5, 1.8, 0.45, 0.45, 1.8, '#B5B5BD')
    s.box(1.3, 1.5, 0, 3.4, 2.9, 1.9, '#E8A27C', '#D9876A', '#BC6F55')
    s.winL(4.41, 2.0, 2.65, 0, 1.15, '#7A4A2E')
    s.winL(4.41, 3.1, 4.0, 0.7, 1.4, W)
    s.winR(4.71, 2.0, 2.8, 0.7, 1.4, W); s.winR(4.71, 3.3, 4.1, 0.7, 1.4, W)
    if (lit) s.glow(4.6, 3.6, 1.1, 1.8)
    s.roof(1.3, 1.5, 1.9, 3.4, 2.9, 1.3, '#2F7BEA', '#BC6F55')
  } else {
    s.stone(4.3, 4.9); s.stone(4.0, 5.4); s.flower(1.0, 5.0); s.flower(1.5, 5.3, 0, '#FFFFFF')
    s.box(0.9, 1.0, 0, 1.7, 1.7, 4.0, '#F2EEE6', '#E2DCD0', '#C9C1B2')
    s.winR(2.61, 1.4, 2.0, 2.9, 3.6, W); s.winL(2.71, 1.2, 1.8, 2.9, 3.6, W)
    if (lit) s.glow(2.6, 2.6, 3.3, 1.0)
    s.roof(0.9, 1.0, 4.0, 1.7, 1.7, 1.1, '#F5B425', '#C9C1B2')
    const [X, Y] = P(1.75, 1.85, 5.1)
    s.raw(`<path d="M${X.toFixed(1)} ${Y.toFixed(1)} v-${(0.75 * s.u).toFixed(1)} l${(0.5 * s.u).toFixed(1)} ${(0.17 * s.u).toFixed(1)} -${(0.5 * s.u).toFixed(1)} ${(0.17 * s.u).toFixed(1)}" fill="#E5452F" stroke="#5B5B66" stroke-width="1.2"/>`)
    s.box(2.2, 2.0, 0, 3.0, 2.6, 2.0, '#F7F2EA', '#E6DED1', '#CFC5B5')
    s.winL(4.61, 2.6, 3.3, 0, 1.25, '#7A4A2E')
    s.winL(4.61, 3.7, 4.6, 0.8, 1.5, W)
    s.winR(5.21, 2.4, 3.2, 0.8, 1.5, W); s.winR(5.21, 3.6, 4.3, 0.8, 1.5, W)
    if (lit) s.glow(5.0, 4.0, 1.2, 2.0)
    s.roof(2.2, 2.0, 2.0, 3.0, 2.6, 1.2, '#2F7BEA', '#CFC5B5')
    s.poly([P(2.7, 3.45, 2.75), P(3.9, 3.45, 2.75), P(3.9, 4.3, 2.25), P(2.7, 4.3, 2.25)], '#2B3E6B')
    s.poly([P(2.75, 3.55, 2.72), P(3.85, 3.55, 2.72), P(3.85, 3.65, 2.66), P(2.75, 3.65, 2.66)], '#5C7BC0', false)
  }
}

function drawDecor(s: Scene, decor: string[], trophies: string[], lit: boolean, phase: 'back' | 'front') {
  if (phase === 'back') return drawDecorBack(s, decor)
  if (decor.includes('lampa')) {
    s.box(5.3, 5.2, 0, 0.12, 0.12, 1.4, '#5B5B66', undefined, undefined, false)
    if (lit) s.glow(5.36, 5.26, 1.5, 0.8)
    s.circle(5.36, 5.26, 1.5, 0.13, lit ? '#FFE7A0' : '#CFCFD6')
  }
  const tc: Record<string, string> = { zlato: '#F5B425', srebro: '#C9CDD6', bronza: '#C27A3E' }
  trophies.slice(0, 3).forEach((t, i) => {
    const y = 1.6 + i * 0.8
    s.box(5.2, y, 0, 0.45, 0.45, 0.35, '#E8E2D4')
    s.box(5.32, y + 0.12, 0.35, 0.2, 0.2, 0.5, tc[t] ?? '#F5B425')
    s.circle(5.42, y + 0.22, 0.98, 0.14, tc[t] ?? '#F5B425')
  })
  if (decor.includes('bunar')) {
    s.box(0.5, 4.6, 0, 0.8, 0.8, 0.45, '#B9B2A2')
    const P = s.P.bind(s)
    s.poly([P(0.6, 4.7, 0.46), P(1.2, 4.7, 0.46), P(1.2, 5.3, 0.46), P(0.6, 5.3, 0.46)], '#5BBDEB', false)
    s.box(0.55, 4.95, 0.45, 0.08, 0.08, 0.55, '#8A5A3B', undefined, undefined, false)
    s.box(1.17, 4.95, 0.45, 0.08, 0.08, 0.55, '#8A5A3B', undefined, undefined, false)
    s.roof(0.5, 4.7, 1.0, 0.8, 0.5, 0.35, '#2F7BEA', undefined, 0.12, 0.06)
  }
}

function drawDecorBack(s: Scene, decor: string[]) {
  if (decor.includes('klupa')) { s.box(5.0, 0.6, 0, 0.35, 1.0, 0.3, '#B97E4C') }
  if (decor.includes('cvece')) { s.flower(0.6, 0.8); s.flower(0.9, 1.1, 0, '#FFFFFF'); s.flower(1.2, 0.7, 0, '#FFC94D') }
}

// ---------- Građevine na parcelama ----------
function pool(s: Scene) {
  const P = s.P.bind(s)
  s.box(0.5, 0.5, 0, 5, 5, 0.18, '#F1EBE0', '#E2D9C9', '#CFC3AF')
  s.poly([P(1.1, 1.1, 0.19), P(4.9, 1.1, 0.19), P(4.9, 4.9, 0.19), P(1.1, 4.9, 0.19)], '#5BBDEB')
  s.poly([P(1.4, 1.6, 0.2), P(3.6, 1.6, 0.2), P(3.6, 1.9, 0.2), P(1.4, 1.9, 0.2)], '#A8E2FA', false)
  s.poly([P(2.2, 3.2, 0.2), P(4.4, 3.2, 0.2), P(4.4, 3.45, 0.2), P(2.2, 3.45, 0.2)], '#A8E2FA', false)
  for (const y of [1.6, 3.0]) s.box(5.15, y, 0.18, 0.55, 1.0, 0.12, '#FFFFFF')
  s.box(5.5, 4.4, 0.18, 0.07, 0.07, 1.0, '#8A8F99', undefined, undefined, false)
  const [X, Y] = P(5.53, 4.43, 1.23)
  s.raw(`<ellipse cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" rx="${(0.75 * s.u).toFixed(1)}" ry="${(0.4 * s.u).toFixed(1)}" fill="#FF8A4C"/>`)
}
function garden(s: Scene) {
  ;[1.0, 2.6, 4.2].forEach((y, i) => {
    s.box(1.0, y, 0, 3.0, 0.9, 0.25, '#9A6B45', '#87593A', '#704A30')
    for (let k = 0; k < 5; k++) s.flower(1.3 + k * 0.6, y + 0.45, 0.25, ['#F6A6C1', '#FFFFFF', '#FFC94D'][(i + k) % 3])
  })
  s.tree(5.0, 1.2, 0, 1.0); s.tree(5.0, 4.6, 0, 1.1, TREES[1]); s.bush(4.9, 3.0, 0)
}
function solar(s: Scene) {
  const P = s.P.bind(s)
  for (const y of [1.0, 2.7, 4.4]) for (const x of [0.8, 3.2]) {
    s.box(x + 0.9, y + 0.5, 0, 0.1, 0.1, 0.45, '#8A8F99', undefined, undefined, false)
    s.poly([P(x, y, 0.73), P(x + 2, y, 0.73), P(x + 2, y + 1.2, 0.33), P(x, y + 1.2, 0.33)], '#2B3E6B')
    s.poly([P(x + 0.1, y + 0.15, 0.7), P(x + 1.9, y + 0.15, 0.7), P(x + 1.9, y + 0.3, 0.65), P(x + 0.1, y + 0.3, 0.65)], '#6F8FD6', false)
  }
}
function tennis(s: Scene) {
  const P = s.P.bind(s)
  s.poly([P(0.6, 0.6, 0.01), P(5.4, 0.6, 0.01), P(5.4, 5.4, 0.01), P(0.6, 5.4, 0.01)], '#5D9CC4')
  for (const [a, b, c, d] of [[1.2, 1, 4.8, 1], [1.2, 5, 4.8, 5], [1.2, 1, 1.2, 5], [4.8, 1, 4.8, 5], [1.2, 3, 4.8, 3], [3, 1.8, 3, 4.2]]) {
    const [x1, y1] = P(a, b, 0.02), [x2, y2] = P(c, d, 0.02)
    s.raw(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#FFFFFF" stroke-width="${Math.max(1, 0.06 * s.u).toFixed(1)}"/>`)
  }
  s.box(1.0, 2.95, 0, 4.0, 0.08, 0.45, '#F5F5F5')
}
function library(s: Scene) {
  s.stone(3.0, 5.0); s.stone(3.0, 5.5)
  s.box(1.0, 1.2, 0, 4.0, 3.4, 1.8, '#E9D7B5', '#DCC59D', '#C4AA80')
  for (const x of [1.6, 2.6, 3.6]) s.box(x, 4.6, 0, 0.3, 0.2, 1.8, '#F7F0E2')
  s.winR(5.01, 1.8, 2.6, 0.6, 1.3, '#9FC3E8'); s.winR(5.01, 3.0, 3.8, 0.6, 1.3, '#9FC3E8')
  s.roof(1.0, 1.2, 1.8, 4.0, 3.4, 0.9, '#7C4DD8', '#C4AA80')
  s.tree(0.6, 5.2, 0, 0.8)
}
function meadow(s: Scene, seed: number) {
  s.bush(1.5, 4.2, 0); s.bush(4.3, 1.6, 0, 0.8)
  if (seed % 2) { s.flower(3.0, 3.0); s.flower(3.4, 3.5, 0, '#FFFFFF') }
}
function forest(s: Scene, seed: number) {
  const pts: Pt[] = [[1.2, 1.4], [3.6, 1.0], [4.8, 3.2], [2.0, 3.8], [4.0, 4.9], [1.0, 5.0]]
  pts.forEach(([x, y], i) => {
    if ((i + seed) % 3 === 0) s.bush(x, y, 0)
    else s.tree(x, y, 0, 0.9 + ((i * seed) % 3) * 0.12, TREES[(i + seed) % 3])
  })
}

// ---------- Beogradske građevine ----------
function cyl(s: Scene, x: number, y: number, z: number, r: number, h: number, col: string) {
  const [X0, Y0] = s.P(x, y, z), [X1, Y1] = s.P(x, y, z + h)
  s.P(x - r, y - r, z); s.P(x + r, y + r, z + h)
  const rx = r * s.u * 1.2247, ry = r * s.u * 0.7071
  s.raw(`<ellipse cx="${X0.toFixed(1)}" cy="${Y0.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${shade(col, 0.7)}"/>`)
  s.raw(`<rect x="${(X0 - rx).toFixed(1)}" y="${Y1.toFixed(1)}" width="${(2 * rx).toFixed(1)}" height="${(Y0 - Y1).toFixed(1)}" fill="${shade(col, 0.8)}"/>`)
  s.raw(`<rect x="${X0.toFixed(1)}" y="${Y1.toFixed(1)}" width="${rx.toFixed(1)}" height="${(Y0 - Y1).toFixed(1)}" fill="${shade(col, 0.68)}"/>`)
  s.raw(`<ellipse cx="${X1.toFixed(1)}" cy="${Y1.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${col}" stroke="${shade(col, 0.75)}" stroke-width="1"/>`)
}

/** Jedna zgrada Bloka 45: narandžasti zidovi od cigle i beli pojasevi terasa */
function blokTower(s: Scene, x: number, y: number, w: number, d: number, h: number) {
  s.box(x, y, 0, w, d, h, '#E0D9CC', '#E07B45', '#C2602F')
  for (let z = 0.45; z < h - 0.3; z += 0.55) {
    s.winL(y + d + 0.01, x + 0.12, x + w - 0.12, z, z + 0.24, '#F2EEE6')
    for (let k = 0; k < 3; k++) s.winL(y + d + 0.02, x + 0.25 + k * (w - 0.4) / 3, x + 0.25 + k * (w - 0.4) / 3 + 0.3, z + 0.05, z + 0.19, '#5A6C8A')
    s.winR(x + w + 0.01, y + 0.55, y + 0.8, z + 0.04, z + 0.2, '#5A6C8A')
  }
  s.box(x + 0.4, y + 0.4, h, w - 0.8, d - 0.8, 0.5, '#D8D1C2')
}
function blok45(s: Scene) {
  blokTower(s, 0.5, 3.4, 1.7, 2.0, 8.6)
  blokTower(s, 3.6, 0.5, 1.7, 2.0, 9.4)
  s.tree(1.0, 1.2, 0, 0.9); s.tree(5.0, 5.0, 0, 0.8, TREES[1]); s.bush(3.0, 3.2, 0)
}

function genexTower(s: Scene, x: number, w: number, h: number) {
  const y = 2.0, d = 1.6
  s.box(x, y, 0, w, d, h, '#B3AFA6', '#A19C92', '#86817A')
  for (let z = 0.4; z < h - 0.3; z += 0.42) s.winL(y + d + 0.01, x + 0.15, x + w - 0.15, z, z + 0.16, '#6E7480')
  for (let k = 0; k < 3; k++) s.winR(x + w + 0.01, y + 0.2 + k * 0.5, y + 0.32 + k * 0.5, 0.2, h - 0.2, '#77736B')
}
function genex(s: Scene) {
  genexTower(s, 0.5, 1.5, 10.5)
  // most između kula
  s.box(2.0, 2.3, 8.0, 2.0, 1.0, 1.1, '#B3AFA6', '#A19C92', '#86817A')
  s.winL(3.31, 2.1, 3.9, 8.3, 8.75, '#6E7480')
  genexTower(s, 4.0, 1.5, 9.2)
  // okrugli restoran na vrhu
  s.box(4.55, 2.6, 9.2, 0.4, 0.4, 1.4, '#9E998F')
  cyl(s, 4.75, 2.8, 10.6, 0.75, 0.55, '#C7C2B7')
  s.box(4.72, 2.77, 11.15, 0.06, 0.06, 1.3, '#8A8F99', undefined, undefined, false)
  s.circle(4.75, 2.8, 12.5, 0.1, '#E5484D')
  s.tree(0.8, 4.9, 0, 0.9); s.tree(5.0, 5.0, 0, 0.8, TREES[2])
}

function immo(s: Scene) {
  const P = s.P.bind(s)
  s.poly([P(0.4, 4.7, 0.01), P(5.6, 4.7, 0.01), P(5.6, 5.7, 0.01), P(0.4, 5.7, 0.01)], '#D9D6CF', false)
  s.box(0.5, 1.2, 0, 3.8, 3.4, 1.8, '#E9E7E2', '#DCD9D2', '#C4C0B8')
  const cols = ['#E63946', '#F5B700', '#E63946', '#F5B700']
  cols.forEach((c, i) => {
    const x0 = 0.8 + i * 0.85
    s.winL(4.61, x0, x0 + 0.5, 0, 1.25, c)
    s.winL(4.62, x0 + 0.1, x0 + 0.4, 0.35, 1.05, '#FFFFFF')
  })
  // natpis (traka u bojama, bez logoa)
  s.winL(4.62, 0.6, 3.0, 1.35, 1.7, '#E8412C')
  s.winL(4.63, 3.0, 4.2, 1.35, 1.7, '#F5B700')
  // stakleni ulaz
  s.box(4.3, 1.0, 0, 1.3, 3.7, 2.3, '#BFE4F2', '#9FD3E8', '#7DBAD3')
  for (let k = 1; k < 4; k++) s.winL(4.71, 4.3 + k * 0.32, 4.33 + k * 0.32, 0, 2.3, '#6B8FA3')
  s.box(4.2, 0.9, 2.3, 1.5, 3.9, 0.12, '#8A9BA6')
  // igralište
  s.box(0.8, 5.0, 0, 0.5, 0.5, 0.6, '#3FA7F5'); s.box(1.6, 5.05, 0, 0.6, 0.35, 0.3, '#7ED957')
  s.box(2.6, 5.0, 0, 0.12, 0.12, 0.9, '#E63946', undefined, undefined, false); s.box(3.4, 5.0, 0, 0.12, 0.12, 0.9, '#E63946', undefined, undefined, false)
  s.box(2.6, 5.0, 0.9, 0.92, 0.12, 0.1, '#E63946', undefined, undefined, false)
}

function gardos(s: Scene) {
  const P = s.P.bind(s)
  // kameni zidovi tvrđave
  s.box(0.4, 0.4, 0, 5.2, 0.4, 0.8, '#D6CDBC')
  s.box(0.4, 0.4, 0, 0.4, 5.2, 0.8, '#D6CDBC')
  s.poly([P(1.4, 1.4, 0.02), P(4.6, 1.4, 0.02), P(4.6, 4.6, 0.02), P(1.4, 4.6, 0.02)], '#E4DCCB', false)
  // kula od cigle sa belim uglovima
  const x = 2.2, y = 2.2, w = 1.6, h = 5.4
  s.box(x, y, 0, w, w, 1.0, '#F1EBDF', '#E6DFD0', '#CFC6B4')
  s.box(x, y, 1.0, w, w, h - 1.0, '#D17A48', '#C96B3B', '#A9552C')
  for (const [a, b] of [[x + w - 0.15, y + w - 0.15], [x + w - 0.15, y], [x, y + w - 0.15]]) s.box(a, b, 1.0, 0.15, 0.15, h - 1.0, '#F1EBDF')
  for (const z of [2.0, 3.4]) { s.winL(y + w + 0.01, x + 0.55, x + 1.05, z, z + 0.7, '#2F3440'); s.winR(x + w + 0.01, y + 0.55, y + 1.05, z, z + 0.7, '#2F3440') }
  s.box(x - 0.2, y - 0.2, h, w + 0.4, w + 0.4, 0.25, '#F1EBDF')
  s.box(x + 0.2, y + 0.2, h + 0.25, w - 0.4, w - 0.4, 1.1, '#D17A48', '#C96B3B', '#A9552C')
  s.winL(y + w - 0.19, x + 0.5, x + 1.1, h + 0.45, h + 1.05, '#2F3440')
  cone(s, x + w / 2, y + w / 2, h + 1.35, 0.75, 2.2, '#2E2E36')
  s.box(x + 0.15, y + 0.15, h + 1.35, w - 0.3, w - 0.3, 0.06, '#2E2E36')
  s.tree(4.9, 5.0, 0, 0.9); s.bush(1.6, 5.1, 0)
}

function hotel(s: Scene, u: number) {
  // zadnje, više krilo
  s.box(3.6, 0.9, 0, 2.0, 1.2, 3.6, '#E6E3DB', '#DAD6CC', '#BFBAAE')
  for (let z = 0.5; z < 3.4; z += 0.55) s.winR(5.61, 1.0, 2.0, z, z + 0.26, '#51607A')
  // dugačka glavna zgrada
  const x = 0.4, y = 2.1, w = 5.2, d = 2.2, h = 2.8
  s.box(x, y, 0, w, d, h, '#EFEDE7', '#E3E0D8', '#C9C5BA')
  for (let z = 0.45; z < h - 0.2; z += 0.55) {
    s.winL(y + d + 0.01, x + 0.15, x + w - 0.15, z, z + 0.28, '#51607A')
    s.winR(x + w + 0.01, y + 0.15, y + d - 0.15, z, z + 0.28, '#51607A')
  }
  s.box(x, y + d, 0, w, 0.5, 0.35, '#D9D5CB')
  // natpis JUGOSLAVIJA na krovu
  const bx0 = 0.9, bx1 = 5.1, by = 3.1, z0 = h + 0.25, z1 = h + 0.95
  s.box(bx0 + 0.3, by - 0.05, h, 0.08, 0.08, 0.3, '#8A8F99', undefined, undefined, false)
  s.box(bx1 - 0.4, by - 0.05, h, 0.08, 0.08, 0.3, '#8A8F99', undefined, undefined, false)
  s.box(bx0, by - 0.12, z0, bx1 - bx0, 0.12, z1 - z0, '#FFFFFF', '#FFFFFF', '#D9DEE8')
  const [X, Y] = s.P(bx0 + 0.15, by, z0 + 0.14)
  const len = (bx1 - bx0 - 0.3) * u
  s.raw(`<text transform="matrix(${C.toFixed(4)} ${S.toFixed(4)} 0 1 ${X.toFixed(1)} ${Y.toFixed(1)})" x="0" y="0" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="${(0.52 * u).toFixed(1)}" fill="#1F4FBF" textLength="${len.toFixed(1)}" lengthAdjust="spacingAndGlyphs">JUGOSLAVIJA</text>`)
  s.tree(0.6, 5.3, 0, 0.8); s.bush(5.3, 5.3, 0)
}

// ---------- Legende ----------
function cone(s: Scene, x: number, y: number, z: number, r: number, h: number, col: string) {
  const [cx, cy] = s.P(x, y, z + h), L = s.P(x - r, y + r, z), R = s.P(x + r, y - r, z), F = s.P(x + r, y + r, z)
  s.poly([L, F, [cx, cy]], shade(col, 0.9)); s.poly([F, R, [cx, cy]], shade(col, 0.72))
}
function legend(s: Scene, kind: LegendKind, golden: boolean) {
  const P = s.P.bind(s)
  const gold = (c: string) => (golden ? '#F5C542' : c)
  if (kind === 'avala') {
    s.box(1.6, 1.6, 0, 2.8, 2.8, 0.3, '#D8D4C6')
    for (const [a, b] of [[2.0, 3.6], [3.6, 2.0], [3.6, 3.6]]) s.poly([P(a, b, 0.3), P(a + 0.35, b, 0.3), P(3.15, 3.0, 2.0), P(2.95, 3.0, 2.0)], '#CFCABB')
    ;[1.4, 3.2, 5.0, 6.8].forEach((z, i) => { const k = 0.7 - i * 0.08; s.box(3 - k / 2, 3 - k / 2, z, k, k, 1.8, gold('#E6E2D6'), gold('#D6D1C2'), gold('#BDB7A6')) })
    s.box(2.35, 2.35, 8.6, 1.3, 1.3, 0.9, '#2F7BEA', '#2A6CD0', '#1F56A8')
    s.box(2.4, 2.4, 9.5, 1.2, 1.2, 0.25, gold('#E6E2D6'))
    s.box(2.95, 2.95, 9.75, 0.1, 0.1, 2.2, '#C9C4B5', undefined, undefined, false)
    s.circle(3, 3, 12.0, 0.12, '#E5484D')
    s.tree(0.9, 4.8, 0, 0.9); s.tree(5.0, 1.0, 0, 0.8)
  } else if (kind === 'hram') {
    s.box(0.8, 0.8, 0, 4.4, 4.4, 0.3, '#E8E2D4')
    s.box(1.3, 1.3, 0.3, 3.4, 3.4, 2.4, gold('#F6F3EC'), gold('#E8E3D8'), gold('#CFC8B8'))
    for (const k of [1, 2]) { s.winL(4.71, 1.3 + k * 1.05, 1.7 + k * 1.05, 0.8, 1.8, '#B8C3CF'); s.winR(4.71, 1.3 + k * 1.05, 1.7 + k * 1.05, 0.8, 1.8, '#A7B2BE') }
    s.box(2.2, 2.2, 2.7, 1.6, 1.6, 1.0, gold('#F6F3EC'), gold('#E8E3D8'), gold('#CFC8B8'))
    const [X, Y] = P(3, 3, 3.9), r = 1.25 * s.u
    P(3, 3, 7.2)
    s.raw(`<path d="M${(X - r).toFixed(1)} ${(Y + r * 0.35).toFixed(1)} A ${r.toFixed(1)} ${(r * 1.05).toFixed(1)} 0 0 1 ${(X + r).toFixed(1)} ${(Y + r * 0.35).toFixed(1)} Z" fill="#27B36A"/><path d="M${X.toFixed(1)} ${(Y - r * 0.68).toFixed(1)} A ${r.toFixed(1)} ${(r * 1.05).toFixed(1)} 0 0 1 ${(X + r).toFixed(1)} ${(Y + r * 0.35).toFixed(1)} L${X.toFixed(1)} ${(Y + r * 0.35).toFixed(1)}Z" fill="#1E9457"/>`)
    for (const [a, b] of [[1.75, 1.75], [4.25, 1.75], [1.75, 4.25], [4.25, 4.25]]) {
      const [x2, y2] = P(a, b, 2.72), r2 = 0.42 * s.u
      s.raw(`<path d="M${(x2 - r2).toFixed(1)} ${y2.toFixed(1)} A ${r2.toFixed(1)} ${r2.toFixed(1)} 0 0 1 ${(x2 + r2).toFixed(1)} ${y2.toFixed(1)}Z" fill="#27B36A"/>`)
    }
    const [xc, yc] = P(3, 3, 5.5), q = s.u * 0.5
    s.raw(`<path d="M${xc.toFixed(1)} ${(yc - q * 1.4).toFixed(1)}v${(q * 1.6).toFixed(1)}M${(xc - q * 0.5).toFixed(1)} ${(yc - q * 0.9).toFixed(1)}h${q.toFixed(1)}" stroke="#F5B425" stroke-width="${Math.max(1.5, s.u * 0.12).toFixed(1)}" stroke-linecap="round"/>`)
  } else if (kind === 'pobednik') {
    s.box(1.5, 1.5, 0, 3, 3, 0.25, '#D9D2C2')
    s.box(2.3, 2.3, 0.25, 1.4, 1.4, 1.0, '#CFC7B5', '#BFB6A3', '#A69C88')
    s.box(2.65, 2.65, 1.25, 0.7, 0.7, 5.2, gold('#E3DCCB'), gold('#D2CAB7'), gold('#B6AD98'))
    s.box(2.55, 2.55, 6.45, 0.9, 0.9, 0.25, '#CFC7B5')
    const [X, Y] = P(3, 3, 6.7), q = s.u / 24
    P(3, 3, 9.0); P(3.6, 2.4, 9.0)
    const fig = golden ? '#E0A21B' : '#1F8A70'
    s.raw(`<path d="M${(X - 4 * q).toFixed(1)} ${Y.toFixed(1)} l${(2 * q).toFixed(1)} -${(16 * q).toFixed(1)} l${(4 * q).toFixed(1)} 0 l${(2 * q).toFixed(1)} ${(16 * q).toFixed(1)}z" fill="${fig}"/><circle cx="${X.toFixed(1)}" cy="${(Y - 19 * q).toFixed(1)}" r="${(3.2 * q).toFixed(1)}" fill="${fig}"/><path d="M${(X + 2 * q).toFixed(1)} ${(Y - 14 * q).toFixed(1)} l${(9 * q).toFixed(1)} -${(6 * q).toFixed(1)}" stroke="${fig}" stroke-width="${(2.5 * q).toFixed(1)}" stroke-linecap="round"/>`)
    s.tree(1.0, 4.9, 0, 0.8); s.tree(4.9, 1.0, 0, 0.9)
  } else {
    const stone = gold('#B9B2A2')
    s.box(0.6, 0.6, 0, 4.8, 0.5, 1.2, stone)
    s.box(0.6, 0.6, 0, 0.5, 4.8, 1.2, stone)
    for (const [x, y, h, r] of [[0.3, 0.3, 3.2, 1.0], [4.6, 0.3, 2.6, 0.9], [0.3, 4.6, 2.4, 0.9], [2.6, 2.6, 4.2, 1.2]]) {
      s.box(x, y, 0, r, r, h, gold('#C8C1B0'), gold('#B8B09E'), gold('#9D9583'))
      s.roof(x, y, h + 0.2, r, r, 0.9, '#E5452F', '#9D9583', 0.12)
    }
    s.poly([P(4.2, 5.6, 0.01), P(6, 5.6, 0.01), P(6, 6, 0.01), P(4.2, 6, 0.01)], '#7FB7D8', false)
  }
}

function drawBuilding(s: Scene, b: ParcelBuilding, opts: { golden?: boolean }) {
  switch (b) {
    case 'pool': pool(s); break
    case 'garden': garden(s); break
    case 'solar': solar(s); break
    case 'tennis': tennis(s); break
    case 'library': library(s); break
    case 'blok45': blok45(s); break
    case 'genex': genex(s); break
    case 'immo': immo(s); break
    case 'gardos': gardos(s); break
    case 'hotel': hotel(s, s.u); break
    case 'pobednik': case 'golubac': case 'hram': case 'avala': legend(s, b, !!opts.golden); break
    default: break
  }
}

// ---------- Javne funkcije ----------

export interface OwnerLook { level: HouseLevel; lit: boolean; color?: string; decor?: string[]; trophies?: string[] }

function tile(s: Scene, color?: string, empty = false) {
  s.box(0, 0, 0, 6, 6, TILE_Z, empty ? '#A9D98C' : GRASS, GRASS_L, GRASS_R)
  if (color) {
    const P = s.P.bind(s)
    const d = [P(0.15, 0.15, TILE_Z), P(5.85, 0.15, TILE_Z), P(5.85, 5.85, TILE_Z), P(0.15, 5.85, TILE_Z)].map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')
    s.raw(`<polygon points="${d}" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-width="${Math.max(2, 0.16 * s.u).toFixed(1)}" stroke-linejoin="round"/>`)
  }
}

/** Jedna kuća na ostrvu (za karticu i nivoe) */
export function houseSvg(level: HouseLevel, lit: boolean, u = 24, opts: { decor?: string[]; trophies?: string[] } = {}): string {
  const s = new Scene(u, nextGid())
  s.box(0, 0, -1.3, 6, 6, 1.0, '#C98B57', '#B97E4C', '#9E6A3E')
  s.box(0, 0, -0.3, 6, 6, 0.3, GRASS, GRASS_L, GRASS_R)
  s.tree(0.8, 0.8, 0, 1.05); s.bush(5.2, 0.8, 0)
  drawDecor(s, opts.decor ?? [], opts.trophies ?? [], lit, 'back')
  drawHouse(s, level, lit)
  drawDecor(s, opts.decor ?? [], opts.trophies ?? [], lit, 'front')
  return s.svg(`${['', 'Šator', 'Drvena kućica', 'Kuća od cigle', 'Vila'][level]}${lit ? ' sa upaljenim svetlima' : ''}`).svg
}

export function legendSvg(kind: LegendKind, u = 22, golden = false): string {
  const s = new Scene(u, nextGid())
  s.box(-0.3, -0.3, -1.4, 6.6, 6.6, 1.2, '#C98B57', '#B97E4C', '#9E6A3E')
  s.box(-0.3, -0.3, -0.2, 6.6, 6.6, 0.2, '#E4D3B4', '#D3C09D', '#BCA883')
  s.bz = 0; tile(s)
  s.bz = TILE_Z; legend(s, kind, golden)
  return s.svg('Legendarna građevina').svg
}

/** Jedna građevina na svojoj parceli (za prodavnicu) */
export function buildingSvg(kind: ParcelBuilding, u = 14): string {
  const s = new Scene(u, nextGid())
  s.box(-0.3, -0.3, -1.0, 6.6, 6.6, 0.8, '#C98B57', '#B97E4C', '#9E6A3E')
  s.box(-0.3, -0.3, -0.2, 6.6, 6.6, 0.2, '#E4D3B4', '#D3C09D', '#BCA883')
  tile(s)
  s.bz = TILE_Z; drawBuilding(s, kind, {})
  return s.svg('Građevina', 4).svg
}

export interface MapCellHit { x: number; y: number; left: number; top: number }

export interface WorldOptions {
  parcels: Parcel[]
  owners: Record<string, OwnerLook>
  /** Prazne ćelije koje mogu da se kupe (dobijaju + oznaku) */
  buyable?: { x: number; y: number }[]
  /** Koliko praznih redova oko poseda */
  margin?: number
  u?: number
  label: string
}

const hashXY = (x: number, y: number) => Math.abs((x * 73856093) ^ (y * 19349663)) % 97

/** Mapa (grupe ili jednog poseda): nepravilno ostrvo koje raste oko poseda. Vraća SVG i položaje ćelija u %. */
export function worldSvg(o: WorldOptions): { svg: string; cells: MapCellHit[]; anchors: Record<string, { left: number; top: number }> } {
  const ring = o.margin ?? 1
  const k = (x: number, y: number) => `${x},${y}`
  const land = new Set<string>()
  const seeds = [...o.parcels.map(p => ({ x: p.x, y: p.y })), ...(o.buyable ?? [])]
  for (const p of seeds) {
    for (let dx = -ring - 1; dx <= ring + 1; dx++) for (let dy = -ring - 1; dy <= ring + 1; dy++) {
      const x = p.x + dx, y = p.y + dy, d = Math.max(Math.abs(dx), Math.abs(dy))
      if (d <= ring || hashXY(x, y) % 5 < 3) land.add(k(x, y))
    }
  }
  // zatrpaj male zalive da obala bude lepša
  for (let pass = 0; pass < 2; pass++) {
    const add: string[] = []
    const all = [...land].map(c => c.split(',').map(Number))
    for (const [x, y] of all) for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (land.has(k(a, b))) continue
      const n = [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]].filter(([c, d]) => land.has(k(c, d))).length
      if (n >= 3) add.push(k(a, b))
    }
    add.forEach(c => land.add(c))
  }
  const water = new Set<string>()
  for (const c of land) {
    const [x, y] = c.split(',').map(Number)
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (!land.has(k(x + dx, y + dy))) water.add(k(x + dx, y + dy))
  }
  const cellsAll = [...land, ...water].map(c => c.split(',').map(Number))
  const x0 = Math.min(...cellsAll.map(c => c[0])), y0 = Math.min(...cellsAll.map(c => c[1]))
  const s = new Scene(o.u ?? 13, nextGid())
  const byCell = new Map(o.parcels.map(p => [k(p.x, p.y), p]))
  const buy = new Set((o.buyable ?? []).map(c => k(c.x, c.y)))
  const at = (gx: number, gy: number) => { s.bx = (gx - x0) * STEP; s.by = (gy - y0) * STEP; s.bz = 0 }

  // voda
  for (const c of water) {
    const [gx, gy] = c.split(',').map(Number)
    at(gx, gy)
    const P = s.P.bind(s)
    s.poly([P(-0.4, -0.4, -1), P(6.4, -0.4, -1), P(6.4, 6.4, -1), P(-0.4, 6.4, -1)], '#6EC6EE', false)
    if (hashXY(gx, gy) % 3 === 0) {
      const [a, b] = P(1.6, 2.4, -1), [c2, d] = P(3.4, 2.4, -1)
      s.raw(`<path d="M${a.toFixed(1)} ${b.toFixed(1)} Q${((a + c2) / 2).toFixed(1)} ${(b - 0.5 * s.u).toFixed(1)} ${c2.toFixed(1)} ${d.toFixed(1)}" stroke="#B8E6FA" stroke-width="${Math.max(1, 0.12 * s.u).toFixed(1)}" fill="none" stroke-linecap="round"/>`)
    }
  }

  const order = [...land].map(c => c.split(',').map(Number)).sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
  const hitsRaw: { x: number; y: number; X: number; Y: number }[] = []
  const anchorsRaw: Record<string, { X: number; Y: number }> = {}
  for (const [gx, gy] of order) {
    at(gx, gy)
    s.box(-0.4, -0.4, -1.0, STEP, STEP, 0.8, '#C98B57', '#B97E4C', '#9E6A3E')
    s.box(-0.4, -0.4, -0.2, STEP, STEP, 0.2, '#E4D3B4', '#D3C09D', '#BCA883')
    const p = byCell.get(k(gx, gy))
    if (p) {
      const own = o.owners[p.ownerId]
      tile(s, own?.color, !p.building)
      s.bz = TILE_Z
      if (p.building === 'house' && own) {
        drawDecor(s, own.decor ?? [], own.trophies ?? [], own.lit, 'back')
        drawHouse(s, own.level, own.lit)
        drawDecor(s, own.decor ?? [], own.trophies ?? [], own.lit, 'front')
        const [X, Y] = s.P(3, 3, own.level === 4 ? 6.2 : own.level === 3 ? 4.6 : 3.4)
        anchorsRaw[p.ownerId] = { X, Y }
      } else drawBuilding(s, p.building, { golden: p.golden })
      const [X, Y] = s.P(3, 3, 0.5); hitsRaw.push({ x: gx, y: gy, X, Y })
    } else if (buy.has(k(gx, gy))) {
      const P = s.P.bind(s)
      const d = [P(0.2, 0.2, 0), P(5.8, 0.2, 0), P(5.8, 5.8, 0), P(0.2, 5.8, 0)].map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')
      s.raw(`<polygon points="${d}" fill="#F3EAD8" stroke="#B9A584" stroke-width="2" stroke-dasharray="7 6"/>`)
      const [X, Y] = P(3, 3, 0)
      s.raw(`<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(0.55 * s.u).toFixed(1)}" fill="#636B2F"/><path d="M${(X - 0.25 * s.u).toFixed(1)} ${Y.toFixed(1)}h${(0.5 * s.u).toFixed(1)}M${X.toFixed(1)} ${(Y - 0.25 * s.u).toFixed(1)}v${(0.5 * s.u).toFixed(1)}" stroke="#fff" stroke-width="${(0.09 * s.u).toFixed(1)}" stroke-linecap="round"/>`)
      hitsRaw.push({ x: gx, y: gy, X, Y })
    } else {
      tile(s)
      s.bz = TILE_Z
      const h = hashXY(gx, gy)
      if (h % 3 === 0) forest(s, (h % 7) + 1)
      else meadow(s, h)
    }
  }
  const { svg, box } = s.svg(o.label, 10)
  const [bx0, by0, bw, bh] = box
  const pct = (X: number, Y: number) => ({ left: ((X - bx0) / bw) * 100, top: ((Y - by0) / bh) * 100 })
  return {
    svg,
    cells: hitsRaw.map(h => ({ x: h.x, y: h.y, ...pct(h.X, h.Y) })),
    anchors: Object.fromEntries(Object.entries(anchorsRaw).map(([id, v]) => [id, pct(v.X, v.Y)])),
  }
}

export const PLAYER_COLORS = ['#F5B425', '#F0508A', '#2F7BEA', '#8B5CF6', '#F97316', '#14B8A6', '#E5452F', '#06B6D4', '#84CC16', '#D946EF']
