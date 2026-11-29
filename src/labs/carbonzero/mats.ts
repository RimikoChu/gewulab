// 程序画出来的贴图：沥青、混凝土地坪、压型钢板、保温铝皮、漆面、剖面斜线、格栅板、牌子；
// 另有本实验室自己的：草地、土层、地层、规整填料、落叶层、光伏板、海底泥沙。不用下载素材。
import * as THREE from 'three'
import { rng } from './kit'

function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
function tex(c: HTMLCanvasElement, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
export const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif'
/** 复制一张贴图并设重复次数 */
export const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }
function speck(g: CanvasRenderingContext2D, S: number, n: number, a: string, b: string, r: () => number, big = 1.5, alpha = [0.08, 0.16]) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? a : b},${alpha[0] + r() * alpha[1]})`; g.fillRect(r() * S, r() * S, 1 + r() * big, 1 + r() * big) }
}
/** 一片片深浅不匀的斑：n 块，半径 r0–r1，两种颜色 */
function blotch(g: CanvasRenderingContext2D, S: number, n: number, r0: number, r1: number, a: string, b: string, r: () => number, wrap = true) {
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, R = r0 + r() * (r1 - r0), q = g.createRadialGradient(x, y, 0, x, y, R)
    q.addColorStop(0, r() < 0.5 ? a : b); q.addColorStop(1, 'rgba(128,128,128,0)')
    for (const [ox, oy] of wrap ? [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]] : [[0, 0]]) { g.fillStyle = q; g.save(); g.translate(ox, oy); g.fillRect(x - R, y - R, R * 2, R * 2); g.restore() }
  }
}

/** 厂区的沥青：深灰带斑驳 */
export const asphaltTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(13)
  g.fillStyle = '#4d4e4c'; g.fillRect(0, 0, S, S)
  blotch(g, S, 120, 20, 90, 'rgba(40,38,36,0.35)', 'rgba(110,106,98,0.25)', r)
  speck(g, S, 26000, '30,30,30', '140,138,132', r, 1.5, [0.1, 0.2])
  return tex(c)
})
/** 混凝土地坪：浅灰，一块块分缝，有水渍 */
export const slabTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(19)
  g.fillStyle = '#a5a29a'; g.fillRect(0, 0, S, S)
  blotch(g, S, 70, 30, 110, 'rgba(84,80,74,0.2)', 'rgba(200,198,190,0.18)', r, false)
  speck(g, S, 16000, '90,88,84', '220,218,210', r)
  g.fillStyle = 'rgba(60,58,54,0.55)'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S)
  return tex(c)
})
/** 化验室的地面：浅灰的方砖 */
export const tileTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(5)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 198 + Math.floor(r() * 10); g.fillStyle = `rgb(${v - 4},${v},${v + 2})`; g.fillRect(i * 256, j * 256, 256, 256) }
  speck(g, S, 5000, '120,124,126', '250,252,252', r)
  g.fillStyle = '#8c9294'; for (const k of [0, 256]) { g.fillRect(k, 0, 3, S); g.fillRect(0, k, S, 3) }
  return tex(c)
})
/** 化验台面：浅灰的环氧树脂板，有细小的斑点 */
export const benchTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(9)
  g.fillStyle = '#a7aaa8'; g.fillRect(0, 0, S, S)
  blotch(g, S, 50, 10, 50, 'rgba(120,122,120,0.2)', 'rgba(200,202,200,0.16)', r)
  speck(g, S, 5000, '90,92,90', '225,226,224', r, 0, [0.1, 0.12])
  return tex(c)
})
/** 室内墙面：浅色乳胶漆 */
export const wallTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(47)
  g.fillStyle = '#e6e5df'; g.fillRect(0, 0, S, S)
  speck(g, S, 4000, '150,144,132', '255,255,250', r, 1, [0.04, 0.08])
  return tex(c)
})
/** 厂房外墙：浅灰的压型钢板，一道道竖肋，上面有雨水留下的污渍 */
export const cladTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(43)
  for (let x = 0; x < S; x++) { const k = (x % 32) / 32, v = k < 0.1 ? 0.78 : k < 0.18 ? 1.08 : 0.95; g.fillStyle = `rgb(${Math.round(200 * v)},${Math.round(204 * v)},${Math.round(204 * v)})`; g.fillRect(x, 0, 1, S) }
  for (let i = 0; i < 26; i++) { const x = r() * S, w = 4 + r() * 18, q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(90,80,66,0.2)'); q.addColorStop(1, 'rgba(90,80,66,0)'); g.fillStyle = q; g.fillRect(x, 0, w, S * (0.3 + r() * 0.6)) }
  return tex(c)
})
/** 保温层外面包的铝皮：横向一道道搭接缝，竖向一条接缝，有一点流痕 */
export const jacketTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(71)
  g.fillStyle = '#c9ccce'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '120,124,128'},${0.05 + r() * 0.08})`; g.fillRect(0, r() * S, S, 1) }
  for (let i = 0; i < 6; i++) { const x = r() * S, q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(96,88,74,0.16)'); q.addColorStop(1, 'rgba(96,88,74,0)'); g.fillStyle = q; g.fillRect(x, 0, 3 + r() * 8, S) }
  g.fillStyle = 'rgba(80,84,88,0.7)'; g.fillRect(0, 0, S, 3); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 3, S, 2)
  g.fillStyle = 'rgba(80,84,88,0.5)'; g.fillRect(0, 0, 2, S)
  return tex(c)
})
/** 钢板的漆面：一种底色上有焊缝、锈迹和流痕。base 是漆色 */
const paintCache = new Map<string, THREE.CanvasTexture>()
export function paintTex(base: string, seed = 3) {
  const hit = paintCache.get(base + seed); if (hit) return hit
  const S = 256, { c, g } = canvas(S), r = rng(seed)
  g.fillStyle = base; g.fillRect(0, 0, S, S)
  blotch(g, S, 26, 14, 60, 'rgba(0,0,0,0.1)', 'rgba(255,255,255,0.08)', r)
  for (let i = 0; i < 9; i++) { const x = r() * S, y0 = r() * S * 0.5, q = g.createLinearGradient(0, y0, 0, y0 + 90); q.addColorStop(0, 'rgba(110,62,30,0.3)'); q.addColorStop(1, 'rgba(110,62,30,0)'); g.fillStyle = q; g.fillRect(x, y0, 2 + r() * 5, 90) }
  g.fillStyle = 'rgba(30,30,30,0.35)'; g.fillRect(0, 0, S, 2); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 2, S, 2)
  speck(g, S, 2500, '40,36,30', '255,255,255', r, 1, [0.03, 0.07])
  const t = tex(c); paintCache.set(base + seed, t)
  return t
}
/** 剖面：浅灰底上 45° 的细斜线（机械制图里金属剖面的画法） */
export const hatchTex = once(() => {
  const S = 128, { c, g } = canvas(S)
  g.fillStyle = '#b9bdc0'; g.fillRect(0, 0, S, S)
  g.strokeStyle = 'rgba(70,74,78,0.55)'; g.lineWidth = 3
  for (let k = -S; k < S * 2; k += 22) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + S, S); g.stroke() }
  return tex(c)
})
/** 钢格栅板（平台的走道）：一道道扁钢 */
export const gratingTex = once(() => {
  const S = 128, { c, g } = canvas(S)
  g.fillStyle = '#1c1d1e'; g.fillRect(0, 0, S, S)
  g.fillStyle = '#8a8a80'; for (let x = 0; x < S; x += 8) g.fillRect(x, 0, 3, S)
  g.fillStyle = '#6a6a62'; for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 3)
  return tex(c)
})
/** 一块写字的牌子：底色、字色，lines 每行一句，第一行大 */
export function makeSign(lines: string[], bg: string, fg: string, w = 512, h = 160) {
  const { c, g } = canvas(w, h)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  const big = Math.round(h * (lines.length > 1 ? 0.36 : 0.5))
  g.font = `700 ${big}px ${FONT}`; g.fillText(lines[0], w / 2, lines.length > 1 ? h * 0.36 : h / 2, w - 16)
  if (lines[1]) { g.font = `500 ${Math.round(h * 0.18)}px ${FONT}`; g.fillText(lines[1], w / 2, h * 0.75, w - 16) }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
}
/** 安全标志：黄底黑字的警示牌 */
export function warnSign(text: string) {
  const W = 512, H = 200, { c, g } = canvas(W, H)
  g.fillStyle = '#f0c419'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d1d1b'; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 12, W, 12)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 80px ${FONT}`; g.fillText(text, W / 2, H / 2 + 4, W - 30)
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
}
/** 试剂瓶上的小标签：白底，一条色带，一行字 */
const labelCache = new Map<string, THREE.CanvasTexture>()
export function tagTex(text: string, band = '#2f6fb3') {
  const hit = labelCache.get(text + band); if (hit) return hit
  const W = 256, H = 128, { c, g } = canvas(W, H)
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 22)
  g.fillStyle = '#1e1f21'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${text.length > 4 ? 36 : 48}px ${FONT}`; g.fillText(text, W / 2, 76, W - 16)
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  labelCache.set(text + band, t)
  return t
}

// ---------- 本实验室自己的贴图 ----------
/** 草地：深浅不匀的绿，夹一点枯黄 */
export const grassTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(91)
  g.fillStyle = '#5f7a3c'; g.fillRect(0, 0, S, S)
  blotch(g, S, 160, 20, 80, 'rgba(66,92,40,0.4)', 'rgba(140,140,74,0.28)', r)
  for (let i = 0; i < 30000; i++) { const x = r() * S, y = r() * S, v = r(); g.strokeStyle = v < 0.5 ? `rgba(48,74,30,${0.2 + r() * 0.3})` : v < 0.9 ? `rgba(122,150,72,${0.2 + r() * 0.3})` : `rgba(176,164,104,${0.2 + r() * 0.3})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 4); g.stroke() }
  return tex(c)
})
/** 林下的落叶层：褐色、黄褐色的落叶和针叶叠在一起 */
export const litterTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(29)
  g.fillStyle = '#4a3726'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, v = r(), L = 6 + r() * 12
    const col = v < 0.4 ? `rgb(${120 + r() * 40},${78 + r() * 30},${40 + r() * 20})` : v < 0.75 ? `rgb(${88 + r() * 30},${60 + r() * 20},${36 + r() * 12})` : `rgb(${150 + r() * 40},${120 + r() * 30},${60 + r() * 20})`
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, L, L * (v < 0.6 ? 0.42 : 0.12), 0, 0, Math.PI * 2); g.fill(); g.restore() }
  }
  speck(g, S, 6000, '30,22,14', '170,140,90', r, 1.5, [0.1, 0.2])
  return tex(c)
})
/** 林缘的土壤剖面：落叶层、腐殖质层、红壤、风化层，从上到下（v = 0 在地面） */
export const soilTex = once(() => {
  const W = 512, H = 512, { c, g } = canvas(W, H), r = rng(63)
  const bands: [number, string][] = [[0.05, '#3a2a1c'], [0.24, '#4d3a28'], [0.62, '#9a5a36'], [1, '#a88060']]
  let y0 = 0
  for (const [y1, col] of bands) { g.fillStyle = col; g.beginPath(); g.moveTo(0, y0 * H); for (let x = 0; x <= W; x += 16) g.lineTo(x, y1 * H + Math.sin(x * 0.02 + y1 * 9) * 6); g.lineTo(W, H); g.lineTo(0, H); g.fill(); y0 = y1 }
  for (let i = 0; i < 900; i++) { const x = r() * W, y = H * (0.3 + r() * 0.7), R = 1 + r() * r() * 9; g.fillStyle = `rgba(${r() > 0.5 ? '200,170,130' : '60,36,22'},${0.15 + r() * 0.25})`; g.beginPath(); g.ellipse(x, y, R * 1.4, R, r() * 3, 0, Math.PI * 2); g.fill() }
  speck(g, W, 9000, '30,20,12', '190,150,110', r, 1.5, [0.08, 0.16])
  const t = tex(c); t.wrapT = THREE.ClampToEdgeWrapping
  return t
})
/** 地下剖面（v = 0 在地面，往下到 1550 m）：表土、砂岩（有层理）、泥岩（致密的盖层）、咸水砂岩（多孔的储层） */
export const STRATA: { name: string; d0: number; d1: number }[] = [
  { name: '表土', d0: 0, d1: 40 }, { name: '砂岩', d0: 40, d1: 250 }, { name: '泥岩（盖层）', d0: 250, d1: 450 }, { name: '咸水砂岩（储层）', d0: 450, d1: 1550 },
]
export const STRATA_DEPTH = 1550
export const strataTex = once(() => {
  const W = 512, H = 2048, { c, g } = canvas(W, H), r = rng(77), y = (d: number) => d / STRATA_DEPTH * H
  const wave = (d: number, k: number) => (x: number) => y(d) + Math.sin(x * 0.012 + k) * 7 + Math.sin(x * 0.041 + k * 2) * 3
  const band = (d0: number, d1: number, col: string, k: number) => { const a = wave(d0, k), b = wave(d1, k + 1); g.fillStyle = col; g.beginPath(); g.moveTo(0, a(0)); for (let x = 0; x <= W; x += 8) g.lineTo(x, a(x)); for (let x = W; x >= 0; x -= 8) g.lineTo(x, b(x)); g.closePath(); g.fill() }
  band(0, 40, '#5e4530', 0); band(40, 250, '#a8864e', 1); band(250, 450, '#3f4144', 2); band(450, 1550, '#c4a86a', 3)
  // 砂岩的层理：一道道深浅相间的细线
  for (let d = 46; d < 248; d += 6 + r() * 8) { g.strokeStyle = `rgba(${r() < 0.5 ? '120,92,52' : '220,196,140'},${0.25 + r() * 0.3})`; g.lineWidth = 1 + r() * 2; const w = wave(d, 1); g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, w(x)); g.stroke() }
  // 泥岩：很细的水平纹，几乎看不出颗粒
  for (let d = 252; d < 448; d += 3 + r() * 3) { g.strokeStyle = `rgba(${r() < 0.5 ? '30,30,32' : '96,96,98'},${0.2 + r() * 0.25})`; g.lineWidth = 1; const w = wave(d, 2); g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, w(x)); g.stroke() }
  // 储层砂岩：粗一些的层理和孔隙里的小亮点
  for (let d = 460; d < 1550; d += 14 + r() * 18) { g.strokeStyle = `rgba(150,120,70,${0.25 + r() * 0.3})`; g.lineWidth = 1.5 + r() * 2; const w = wave(d, 3); g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, w(x)); g.stroke() }
  for (let i = 0; i < 26000; i++) { const x = r() * W, yy = y(452) + r() * (H - y(452)); g.fillStyle = r() < 0.5 ? 'rgba(120,96,56,0.35)' : 'rgba(250,236,200,0.4)'; g.fillRect(x, yy, 1.5, 1.5) }
  for (let i = 0; i < 9000; i++) { const x = r() * W, yy = y(42) + r() * (y(248) - y(42)); g.fillStyle = r() < 0.5 ? 'rgba(110,84,48,0.3)' : 'rgba(240,220,170,0.3)'; g.fillRect(x, yy, 1.5, 1.5) }
  for (let i = 0; i < 1500; i++) { const x = r() * W, yy = r() * y(38); g.fillStyle = `rgba(${r() < 0.5 ? '40,28,16' : '150,120,80'},0.4)`; g.beginPath(); g.arc(x, yy, 1 + r() * 3, 0, 7); g.fill() }
  const t = tex(c); t.wrapT = THREE.ClampToEdgeWrapping
  return t
})
/** 规整填料：一层层的波纹金属板，斜纹交叉 */
export const packTex = once(() => {
  const S = 256, { c, g } = canvas(S)
  g.fillStyle = '#6f7478'; g.fillRect(0, 0, S, S)
  for (let k = -S; k < S * 2; k += 10) { g.strokeStyle = 'rgba(210,214,216,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(k, 0); g.lineTo(k + S * 0.6, S); g.stroke(); g.strokeStyle = 'rgba(40,44,48,0.6)'; g.beginPath(); g.moveTo(k + 4, 0); g.lineTo(k + 4 + S * 0.6, S); g.stroke() }
  g.fillStyle = 'rgba(30,32,34,0.8)'; for (let y = 0; y < S; y += 64) g.fillRect(0, y, S, 3)
  return tex(c)
})
/** 光伏板：深蓝色的电池片，银色的栅线，一圈铝边框 */
export const pvTex = once(() => {
  const W = 256, H = 512, { c, g } = canvas(W, H), r = rng(5)
  g.fillStyle = '#c9ced2'; g.fillRect(0, 0, W, H)
  const cw = (W - 12) / 6, ch = (H - 12) / 12
  for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) {
    const x = 6 + i * cw, y = 6 + j * ch, v = r() * 10
    g.fillStyle = `rgb(${22 + v},${34 + v},${74 + v})`; g.fillRect(x + 1, y + 1, cw - 2, ch - 2)
    g.fillStyle = 'rgba(200,210,220,0.55)'; for (let k = 1; k < 4; k++) g.fillRect(x + 1, y + k * ch / 4, cw - 2, 0.8)
    g.fillStyle = 'rgba(220,226,232,0.8)'; g.fillRect(x + cw * 0.33, y + 1, 1.2, ch - 2); g.fillRect(x + cw * 0.66, y + 1, 1.2, ch - 2)
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
})
/** 海底的泥沙：灰褐色，带细沙纹 */
export const sandTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(15)
  g.fillStyle = '#8a8168'; g.fillRect(0, 0, S, S)
  blotch(g, S, 90, 20, 80, 'rgba(70,64,50,0.3)', 'rgba(170,160,130,0.25)', r)
  for (let y = 0; y < S; y += 9) { g.strokeStyle = 'rgba(60,56,44,0.18)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2.5); g.stroke() }
  speck(g, S, 14000, '50,46,36', '200,190,160', r)
  return tex(c)
})
/** 年轮：树干横截面，外面一圈树皮；n 圈 */
export function ringTex(n: number) {
  const S = 512, { c, g } = canvas(S), r = rng(3 + n)
  g.fillStyle = '#4a3324'; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.fill()
  const R = S / 2 - 18
  g.fillStyle = '#d9b27c'; g.beginPath(); g.arc(S / 2, S / 2, R, 0, 7); g.fill()
  for (let i = 1; i <= n; i++) { const rr = R * Math.pow(i / n, 0.9); g.strokeStyle = `rgba(120,76,40,${0.55 + r() * 0.2})`; g.lineWidth = 2.5 + (i === n ? 2 : 0); g.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, w = rr * (1 + Math.sin(t * 3 + i) * 0.015); g.lineTo(S / 2 + Math.cos(t) * w, S / 2 + Math.sin(t) * w) } g.stroke() }
  g.fillStyle = '#6a4a30'; g.beginPath(); g.arc(S / 2, S / 2, 5, 0, 7); g.fill()
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
}
/** 画布贴图：给 LED 大屏、显示屏用，返回贴图和画笔，内容由调用的地方画 */
export function screenCanvas(w: number, h: number) {
  const { c, g } = canvas(w, h), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return { c, g, t }
}
