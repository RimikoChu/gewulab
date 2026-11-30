// 程序画出来的贴图：地砖、台面、草地、压型钢板、楼房立面、牌子，还有写方程式的牌和屏
// （化合价标在元素符号正上方，双线桥画在式子上下）。不用下载素材。
import * as THREE from 'three'
import { SP, changes, fmtOx, ox, type Reaction, type SpKey } from './physics'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const clampT = <T extends THREE.Texture>(t: T) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t }
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
export const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif'
const SERIF = '"Times New Roman", "STIX Two Text", "PingFang SC", serif'

/** 地砖：浅灰的 60 cm 方砖 */
export const tileTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(5)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 196 + Math.floor(r() * 12); g.fillStyle = `rgb(${v - 4},${v},${v + 2})`; g.fillRect(i * 256, j * 256, 256, 256) }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,124,126' : '250,252,252'},${0.06 + r() * 0.1})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2) }
  g.fillStyle = '#8c9294'; for (const k of [0, 256]) { g.fillRect(k, 0, 3, S); g.fillRect(0, k, S, 3) }
  return tex(c)
})
/** 车间的环氧地坪：灰绿色，有细小的划痕，一条黄色的通道线由贴片另画 */
export const epoxyTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(19)
  g.fillStyle = '#7c8a84'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 120; i++) { const x = r() * S, y = r() * S, R = 20 + r() * 70; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(90,104,98,0.3)' : 'rgba(150,162,156,0.25)'); q.addColorStop(1, 'rgba(120,130,125,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 300; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '60,70,66' : '190,198,194'},0.18)`; g.lineWidth = 1; const x = r() * S, y = r() * S, a = r() * 6.28, l = 6 + r() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke() }
  return tex(c)
})
/** 化验台面：深灰的理化板，有细小的斑点 */
export const benchTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(9)
  g.fillStyle = '#4a5457'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 50; i++) { const x = r() * S, y = r() * S, R = 10 + r() * 40; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(40,46,50,0.22)' : 'rgba(120,130,134,0.2)'); q.addColorStop(1, 'rgba(90,100,104,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '30,34,38' : '150,158,162'},${0.12 + r() * 0.15})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})
/** 墙裙：白色的 10 cm 小方瓷砖 */
export const wallTileTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(13)
  g.fillStyle = '#c9ccc8'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 232 + Math.floor(r() * 10); const q = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64); q.addColorStop(0, `rgb(${v},${v + 1},${v})`); q.addColorStop(1, `rgb(${v - 8},${v - 7},${v - 8})`); g.fillStyle = q; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60) }
  return tex(c)
})
/** 草地 */
export const grassTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(3)
  g.fillStyle = '#5f7c3c'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 160; i++) { const x = r() * S, y = r() * S, R = 20 + r() * 60; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(70,96,40,0.5)' : 'rgba(120,140,70,0.4)'); q.addColorStop(1, 'rgba(90,120,60,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 30000; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(48,72,28,0.5)' : v < 0.85 ? 'rgba(120,150,70,0.45)' : 'rgba(170,170,100,0.4)'; g.fillRect(r() * S, r() * S, 1, 2 + r() * 3) }
  return tex(c)
})
/** 压型钢板：一道道梯形的肋（车间的墙和屋面） */
const ribCache = new Map<string, THREE.CanvasTexture>()
export function ribTex(base: [number, number, number]) {
  const key = base.join(), hit = ribCache.get(key); if (hit) return hit
  const S = 256, { c, g } = canvas(S)
  for (let x = 0; x < S; x++) { const k = (x % 32) / 32, v = k < 0.1 ? 0.72 : k < 0.18 ? 1.12 : k < 0.6 ? 0.98 : 0.92; g.fillStyle = `rgb(${Math.round(base[0] * v)},${Math.round(base[1] * v)},${Math.round(base[2] * v)})`; g.fillRect(x, 0, 1, S) }
  const r = rng(61); for (let i = 0; i < 12; i++) { const x = r() * S, w = 4 + r() * 14; const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(70,66,60,0.14)'); q.addColorStop(1, 'rgba(70,66,60,0)'); g.fillStyle = q; g.fillRect(x, 0, w, S * (0.3 + r() * 0.5)) }
  const t = tex(c); ribCache.set(key, t)
  return t
}
/** 楼房立面：浅米色的墙，一排排铝合金窗。贴图一格是一层楼高、三扇窗宽 */
export const facadeTex = once(() => {
  const W = 512, H = 256, { c, g } = canvas(W, H), r = rng(91)
  g.fillStyle = '#c4bdb0'; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '170,162,150' : '250,248,240'},0.15)`; g.fillRect(r() * W, r() * H, 2, 2) }
  for (let i = 0; i < 3; i++) {
    const x = 26 + i * 168
    g.fillStyle = '#f4f4f0'; g.fillRect(x - 6, 54, 128, 132)
    const q = g.createLinearGradient(0, 60, 0, 180); q.addColorStop(0, '#5f7684'); q.addColorStop(0.5, '#3c4d58'); q.addColorStop(1, '#2c3a43')
    g.fillStyle = q; g.fillRect(x, 60, 116, 120)
    g.fillStyle = '#f4f4f0'; g.fillRect(x + 56, 60, 5, 120); g.fillRect(x, 112, 116, 4)
    g.fillStyle = '#cfc8ba'; g.fillRect(x - 10, 186, 136, 8)
  }
  return tex(c)
})
/** 衬胶的槽壁剖面：钢板（灰）+ 一层黑色橡胶，45° 细斜线 */
export const cutTex = once(() => {
  const S = 128, { c, g } = canvas(S)
  g.fillStyle = '#8d9397'; g.fillRect(0, 0, S, S)
  g.strokeStyle = 'rgba(40,44,48,0.5)'; g.lineWidth = 2.5
  for (let k = -S; k < S * 2; k += 20) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + S, S); g.stroke() }
  return tex(c)
})

/** 一块写字的牌子：底色、字色，第一行大，第二行小 */
export function makeSign(lines: string[], bg: string, fg: string, w = 512, h = 160) {
  const { c, g } = canvas(w, h)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  const big = Math.round(h * (lines.length > 1 ? 0.36 : 0.5))
  g.font = `700 ${big}px ${FONT}`; g.fillText(lines[0], w / 2, lines.length > 1 ? h * 0.36 : h / 2, w - 16)
  if (lines[1]) { g.font = `500 ${Math.round(h * 0.18)}px ${FONT}`; g.fillText(lines[1], w / 2, h * 0.75, w - 16) }
  return clampT(tex(c))
}
/** 规程牌：白底，一个标题、几条规矩 */
export function makeBoard(title: string, rules: string[], band = '#2a6f9e') {
  const W = 384, H = 512, { c, g } = canvas(W, H)
  g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 86)
  g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, W / 2, 44)
  g.fillStyle = '#2a2b2d'; g.textAlign = 'left'; g.font = `500 25px ${FONT}`
  rules.forEach((s, i) => { g.fillText(`${i + 1}. ${s}`, 24, 130 + i * 58, W - 40) })
  return clampT(tex(c))
}
/** 瓶子、桶上的标签：白底，一条色带，一行字（可带第二行小字） */
const labelCache = new Map<string, THREE.CanvasTexture>()
export function bottleLabel(text: string, band = '#2f6fb3', sub = '') {
  const k = text + band + sub, hit = labelCache.get(k); if (hit) return hit
  const W = 256, H = 160, { c, g } = canvas(W, H)
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 24); g.fillRect(0, H - 12, W, 12)
  g.fillStyle = '#1e1f21'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${text.length > 4 ? 34 : 44}px ${FONT}`; g.fillText(text, W / 2, sub ? 72 : 84, W - 16)
  if (sub) { g.font = `600 26px ${FONT}`; g.fillStyle = '#4a4c50'; g.fillText(sub, W / 2, 118, W - 16) }
  const t = clampT(tex(c)); labelCache.set(k, t)
  return t
}
/** 管道上的流向标：一段色带加一个箭头和介质名 */
export function pipeTag(text: string, band: string) {
  const W = 512, H = 96, { c, g } = canvas(W, H)
  g.fillStyle = band; g.fillRect(0, 0, W, H)
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(W - 90, 18); g.lineTo(W - 20, H / 2); g.lineTo(W - 90, H - 18); g.fill(); g.fillRect(W - 170, H / 2 - 9, 90, 18)
  g.font = `700 48px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, 24, H / 2 + 2, W - 210)
  return clampT(tex(c))
}

// ---------- 方程式 ----------
const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻', SUP_TO = '0123456789+−'
/**
 * 写一段带上下标的字：下标（₂）、上标（²⁺ ⁻）自己画成小一号的字、上下错开，不靠字体里有没有这些符号。
 * font 是不带字号的字体串（比如 '600 {S}px serif' 里 {S} 换成字号）；返回宽度
 */
export function richText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font: (px: number) => string, color: string, draw = true) {
  let cx = x
  for (const run of text.match(/[₀-₉]+|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|[^₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g) ?? []) {
    const sub = SUB.includes(run[0]), sup = !sub && SUP.includes(run[0])
    const t = sub ? [...run].map(ch => String(SUB.indexOf(ch))).join('') : sup ? [...run].map(ch => SUP_TO[SUP.indexOf(ch)]).join('') : run
    const px = sub || sup ? size * 0.62 : size, dy = sub ? size * 0.22 : sup ? -size * 0.42 : 0
    g.font = font(Math.round(px)); const w = g.measureText(t).width
    if (draw) { g.fillStyle = color; g.textAlign = 'left'; g.fillText(t, cx, y + dy) }
    cx += w + (sub || sup ? size * 0.03 : 0)
  }
  return cx - x
}
/** 居中写一段带上下标的字 */
export function richCenter(g: CanvasRenderingContext2D, text: string, cx: number, y: number, size: number, font: (px: number) => string, color: string) {
  const w = richText(g, text, 0, 0, size, font, color, false); richText(g, text, cx - w / 2, y, size, font, color); return w
}
export const serifF = (px: number) => `600 ${px}px ${SERIF}`
export const sansF = (px: number) => `700 ${px}px ${FONT}`
/** 化学式拆成段：元素符号一段（记下元素），别的（下标、括号、电荷）一段 */
export function formulaParts(f: string) {
  const out: { t: string; el?: string }[] = []
  for (const m of f.matchAll(/([A-Z][a-z]?)|([^A-Z]+)/g)) out.push(m[1] ? { t: m[1], el: m[1] } : { t: m[2] })
  return out
}
export type Dir = 'up' | 'down' | 'both' | null
/** 某物质里某元素在这个反应里是升、是降、还是没变 */
export function dirOf(r: Reaction, k: SpKey, el: string, side: 'L' | 'R'): Dir {
  const c = changes(r).find(x => x.el === el); if (!c) return null
  const v = ox(k)[el], fresh = c.to.filter(x => !c.from.includes(x))
  if (side === 'L') {
    const u = fresh.some(x => x > v), d = fresh.some(x => x < v)
    return u && d ? 'both' : u ? 'up' : d ? 'down' : null
  }
  if (c.from.includes(v)) return null
  return v > Math.max(...c.from) ? 'up' : v < Math.min(...c.from) ? 'down' : c.up > 0 ? 'up' : 'down'
}
export const DIR_COLOR: Record<'up' | 'down' | 'both' | 'none', string> = { up: '#d23d2c', down: '#2b62c8', both: '#9b47b8', none: '#3a3d42' }
export interface EqOpt {
  size: number; color?: string
  /** 化合价标哪些：none 不标；all 全标（变了的上色）；changed 只标变价的 */
  marks?: 'none' | 'all' | 'changed'
  /** 系数：true 按反应里的系数写；对象里给的写，没给的空着；false 都不写 */
  coefs?: boolean | Partial<Record<SpKey, number>>
  /** 系数上色（第 7 课：这一步刚定下来的） */
  coefColor?: Partial<Record<SpKey, string>>
  arrow?: boolean
  /** 只显示这一种元素的化合价 */
  only?: string
}
export interface EqLayout { width: number; sp: { k: SpKey; side: 'L' | 'R'; x0: number; x1: number; els: Record<string, number> }[] }
/** 量出（draw 为真时也画出）一个方程式。x 是左端，y 是元素符号的基线 */
export function drawEq(g: CanvasRenderingContext2D, r: Reaction, x: number, y: number, o: EqOpt, draw = true): EqLayout {
  const S = o.size, col = o.color ?? '#202226', marks = o.marks ?? 'none'
  const main = `600 ${S}px ${SERIF}`, small = `700 ${Math.round(S * 0.5)}px ${FONT}`, tagF = `500 ${Math.round(S * 0.62)}px ${FONT}`
  let cx = x
  const lay: EqLayout = { width: 0, sp: [] }
  const put = (t: string, font: string, color = col, dy = 0) => { g.textBaseline = 'alphabetic'; const f = font === main ? serifF : font === tagF ? (px: number) => `500 ${Math.round(px * 0.62)}px ${FONT}` : () => font; const w = richText(g, t, cx, y + dy, S, f, color, draw); cx += w; return w }
  const side = (s: Reaction['left'], name: 'L' | 'R') => s.forEach(([c, k], i) => {
    if (i) put(' + ', main)
    const want = o.coefs === true ? c : o.coefs && typeof o.coefs === 'object' ? o.coefs[k] : undefined
    if (want && want !== 1) put(String(want), main, o.coefColor?.[k] ?? col)
    else if (o.coefs && typeof o.coefs === 'object' && want === undefined && o.coefs !== null) { g.font = main; const w = g.measureText('2').width * 0.9; if (draw) { g.strokeStyle = 'rgba(40,44,50,0.6)'; g.lineWidth = 4; g.setLineDash([8, 6]); g.strokeRect(cx + 2, y - S * 0.72, w, S * 0.78); g.setLineDash([]) } cx += w + 6 }
    const x0 = cx, els: Record<string, number> = {}
    for (const p of formulaParts(SP[k].f)) {
      if (p.el) {
        g.font = main; const w = g.measureText(p.t).width, mid = cx + w / 2; els[p.el] = mid
        const d = dirOf(r, k, p.el, name)
        const show = (marks === 'all' || (marks === 'changed' && d)) && (!o.only || o.only === p.el)
        if (show && draw) { g.font = small; g.fillStyle = DIR_COLOR[d ?? 'none']; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(fmtOx(ox(k)[p.el]), mid, y - S * 0.92) }
        put(p.t, main)
      } else put(p.t, main)
    }
    if (r.tag?.[k]) put(r.tag[k]!, tagF, '#5a5d62')
    if (name === 'R' && r.gas?.includes(k)) put('↑', main)
    if (name === 'R' && r.ppt?.includes(k)) put('↓', main)
    lay.sp.push({ k, side: name, x0, x1: cx, els })
  })
  side(r.left, 'L')
  // 等号（或箭头），条件写在上方
  const eqW = Math.max(S * 1.5, r.cond ? (g.font = `500 ${Math.round(S * 0.5)}px ${FONT}`, g.measureText(r.cond).width + S * 0.4) : 0)
  cx += S * 0.3
  if (draw) {
    g.strokeStyle = col; g.lineWidth = Math.max(2, S * 0.06)
    if (o.arrow) { g.beginPath(); g.moveTo(cx, y - S * 0.3); g.lineTo(cx + eqW, y - S * 0.3); g.stroke(); g.beginPath(); g.moveTo(cx + eqW - S * 0.2, y - S * 0.42); g.lineTo(cx + eqW, y - S * 0.3); g.lineTo(cx + eqW - S * 0.2, y - S * 0.18); g.stroke() }
    else for (const dy of [-0.4, -0.2]) { g.beginPath(); g.moveTo(cx, y + S * dy); g.lineTo(cx + eqW, y + S * dy); g.stroke() }
    if (r.cond) { g.font = `500 ${Math.round(S * 0.5)}px ${FONT}`; g.fillStyle = col; g.textAlign = 'center'; g.fillText(r.cond, cx + eqW / 2, y - S * 0.55) }
  }
  cx += eqW + S * 0.3
  side(r.right, 'R')
  lay.width = cx - x
  return lay
}
/** 画一条线桥：从 a 到 b，向上（dir = −1）或向下（dir = 1）拱 h，中间写字 */
export function drawBridge(g: CanvasRenderingContext2D, a: number, b: number, y: number, h: number, dir: 1 | -1, text: string, color: string, size: number, k = 1) {
  g.strokeStyle = color; g.lineWidth = Math.max(3, size * 0.08); g.lineCap = 'round'
  const yy = y + dir * h, L = Math.abs(b - a) + 2 * h, along = L * k
  g.beginPath(); g.moveTo(a, y)
  // 竖、横、竖三段按进度画
  const s1 = Math.min(along, h); g.lineTo(a, y + dir * s1)
  if (along > h) { const s2 = Math.min(along - h, Math.abs(b - a)); g.lineTo(a + Math.sign(b - a) * s2, yy) }
  if (along > h + Math.abs(b - a)) { const s3 = along - h - Math.abs(b - a); g.lineTo(b, yy - dir * s3) }
  g.stroke()
  if (k >= 1) {
    g.fillStyle = color; g.beginPath(); g.moveTo(b, y); g.lineTo(b - size * 0.16, y + dir * size * 0.3); g.lineTo(b + size * 0.16, y + dir * size * 0.3); g.fill()
    g.textBaseline = 'alphabetic'
    const fs = size * 0.62, tw = richText(g, text, 0, 0, fs, sansF, color, false) + size * 0.5, mx = (a + b) / 2
    g.fillStyle = 'rgba(255,255,255,0.94)'; g.fillRect(mx - tw / 2, dir < 0 ? yy - size * 0.86 : yy + size * 0.06, tw, size * 0.8)
    richText(g, text, mx - tw / 2 + size * 0.25, dir < 0 ? yy - size * 0.28 : yy + size * 0.62, fs, sansF, color)
  }
}
