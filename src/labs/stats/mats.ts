// 程序画出来的贴图：环氧地坪、压型钢板墙、花岗岩、标牌、带字的小牌子。不用下载素材。
import * as THREE from 'three'

export const prng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, srgb = true, wrap = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
export const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
export const NUM = 'Geist, "Helvetica Neue", Arial, sans-serif'

/** 环氧地坪：中灰色，细小的色点、几道磨痕 */
export const makeEpoxy = once(() => {
  const S = 512, { c, g } = canvas(S), r = prng(9)
  g.fillStyle = '#8b8f8e'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, R = 30 + r() * 110, q = g.createRadialGradient(x, y, 0, x, y, R), d = r() < 0.5 ? '110,114,113' : '160,164,163'; q.addColorStop(0, `rgba(${d},0.16)`); q.addColorStop(1, `rgba(${d},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R) }
  for (let i = 0; i < 9000; i++) { const u = r(); g.fillStyle = u < 0.5 ? 'rgba(60,62,62,0.32)' : 'rgba(225,228,228,0.28)'; g.fillRect(r() * S, r() * S, 1.2, 1.2) }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(40,42,42,${0.05 + r() * 0.08})`; g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * S, y = r() * S; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 200, y + (r() - 0.5) * 40); g.stroke() }
  return tex(c)
})

/** 压型钢板：竖向的波峰波谷，浅灰白的彩钢板 */
export const makeCladding = once(() => {
  const W = 256, H = 256, { c, g } = canvas(W, H), b = canvas(W, H), r = prng(5)
  for (let x = 0; x < W; x++) {
    const k = (x % 32) / 32, v = k < 0.18 ? 0.62 : k < 0.3 ? 0.9 : k < 0.7 ? 0.8 : k < 0.82 ? 0.98 : 0.72
    const s = Math.round(206 * v + 30)
    g.fillStyle = `rgb(${s},${s + 2},${s + 4})`; g.fillRect(x, 0, 1, H)
    const h = Math.round((k < 0.24 ? k / 0.24 : k < 0.76 ? 1 : (1 - k) / 0.24) * 255); b.g.fillStyle = `rgb(${h},${h},${h})`; b.g.fillRect(x, 0, 1, H)
  }
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,124,126' : '255,255,255'},${0.04 + r() * 0.06})`; g.fillRect(r() * W, r() * H, 1, 2 + r() * 6) }
  return { map: tex(c), bump: tex(b.c, false) }
})

/** 花岗岩：近黑，细碎的灰白晶粒 */
export const makeGranite = once(() => {
  const S = 512, { c, g } = canvas(S), r = prng(77)
  g.fillStyle = '#26282a'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 26000; i++) { const u = r(); g.fillStyle = u < 0.55 ? `rgba(12,12,14,${0.4 + r() * 0.4})` : u < 0.9 ? `rgba(110,112,116,${0.25 + r() * 0.35})` : `rgba(200,200,205,${0.3 + r() * 0.4})`; const s = 0.8 + r() * 2.2; g.fillRect(r() * S, r() * S, s, s) }
  return tex(c)
})

/** 周转箱的蓝色塑料：细细的颗粒 */
export const makePlastic = once(() => {
  const S = 128, { c, g } = canvas(S), r = prng(13)
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.06})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})

/** 一块标牌：底色、字色、几行字 */
export function makeSign(lines: string[], bg: string, fg: string, w = 1024, h = 256) {
  const { c, g } = canvas(w, h)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  const fs = Math.min(h * 0.62 / lines.length, w * 0.9 / Math.max(...lines.map(l => l.length)))
  g.font = `700 ${fs}px ${FONT}`
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.3))
  return tex(c, true, false)
}

/** 墙上的海报：标题加几条 */
export function makeBoard(title: string, items: string[], color = '#2a6f9e') {
  const W = 512, H = 720, { c, g } = canvas(W, H)
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, W, H)
  g.fillStyle = color; g.fillRect(0, 0, W, 120)
  g.fillStyle = '#fff'; g.font = `700 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, W / 2, 62)
  g.font = `500 34px ${FONT}`; g.textAlign = 'left'
  items.forEach((t, i) => { g.fillStyle = color; g.fillRect(40, 186 + i * 96, 12, 12); g.fillStyle = '#2f3336'; g.fillText(t, 70, 192 + i * 96) })
  return tex(c, true, false)
}

/** 白色小标签：箱号、槽号 */
export function makeTag(text: string, bg = '#f4f2ea', fg = '#22262a', w = 256, h = 128) {
  const { c, g } = canvas(w, h)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4)
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `700 ${Math.min(h * 0.62, w * 1.5 / Math.max(1, text.length))}px ${NUM}, ${FONT}`
  g.fillText(text, w / 2, h / 2 + 4)
  return tex(c, true, false)
}
