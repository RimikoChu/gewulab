// 程序画出来的贴图：化验室的地砖、墙裙和台面，试车站的混凝土、山坡、钢格板，各种牌子、标签和刻度。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
export const clampT = <T extends THREE.Texture>(t: T) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t }
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
export const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif'
export const MONO = 'ui-monospace, Menlo, monospace'
/** 重复铺几次：贴图共用一张，各处只改重复次数 */
export function rep(t: THREE.Texture, x: number, y: number) { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }

/** 地砖：浅灰的 60 cm 方砖 */
export const tileTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(5)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 196 + Math.floor(r() * 12); g.fillStyle = `rgb(${v - 3},${v},${v + 1})`; g.fillRect(i * 256, j * 256, 256, 256) }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,124,126' : '250,252,252'},${0.06 + r() * 0.1})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2) }
  g.fillStyle = '#8c9294'; for (const k of [0, 256]) { g.fillRect(k, 0, 3, S); g.fillRect(0, k, S, 3) }
  return tex(c)
})
/** 墙裙：白色的 10 cm 小方瓷砖 */
export const wallTileTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(13)
  g.fillStyle = '#c4c8c4'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 232 + Math.floor(r() * 10); const q = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64); q.addColorStop(0, `rgb(${v},${v + 1},${v})`); q.addColorStop(1, `rgb(${v - 8},${v - 7},${v - 8})`); g.fillStyle = q; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60) }
  return tex(c)
})
/** 化验台面：深灰的环氧树脂板，细小的斑点 */
export const benchTex = once(() => {
  const S = 256, { c, g } = canvas(S), r = rng(9)
  g.fillStyle = '#3f474b'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 50; i++) { const x = r() * S, y = r() * S, R = 10 + r() * 40; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(30,36,40,0.24)' : 'rgba(110,120,124,0.18)'); q.addColorStop(1, 'rgba(90,100,104,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '24,28,30' : '140,150,154'},${0.12 + r() * 0.15})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})
/** 木纹：浅色的榉木 */
export const woodTex = once(() => {
  const { c, g } = canvas(256, 64), r = rng(5)
  g.fillStyle = '#c99a62'; g.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 70; i++) { const y = r() * 64; g.strokeStyle = `rgba(${r() < 0.5 ? '120,78,40' : '230,196,150'},${0.12 + r() * 0.2})`; g.lineWidth = 0.5 + r() * 1.6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 2); g.stroke() }
  return tex(c)
})
/** 外场的混凝土：浅灰，模板的横缝、一点雨水的流痕 */
export const concreteTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(29)
  g.fillStyle = '#b7b4aa'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, R = 20 + r() * 60; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(120,118,108,0.25)' : 'rgba(214,212,202,0.22)'); q.addColorStop(1, 'rgba(160,160,150,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 26; i++) { const x = r() * S, w = 2 + r() * 8; const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(80,78,70,0.22)'); q.addColorStop(1, 'rgba(80,78,70,0)'); g.fillStyle = q; g.fillRect(x, 0, w, S * (0.2 + r() * 0.6)) }
  for (let y = 0; y < S; y += 128) { g.fillStyle = 'rgba(90,88,80,0.35)'; g.fillRect(0, y, S, 2) }
  for (let x = 0; x < S; x += 256) for (let y = 64; y < S; y += 128) { g.fillStyle = 'rgba(80,78,72,0.4)'; g.beginPath(); g.arc(x + 128, y, 3, 0, 7); g.fill() }
  for (let i = 0; i < 8000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,90,84' : '230,230,222'},${0.06 + r() * 0.08})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})
/** 导流槽被燃气熏过的混凝土：越往出口越黑 */
export const scorchTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(57)
  g.fillStyle = '#a9a69c'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 140; i++) { const x = r() * S, y = r() * S, R = 16 + r() * 70; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(40,36,32,${0.12 + r() * 0.22})`); q.addColorStop(1, 'rgba(40,36,32,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.6 ? '50,48,44' : '220,218,210'},${0.06 + r() * 0.1})`; g.fillRect(r() * S, r() * S, 1, 1) }
  return tex(c)
})
/** 钢格板：平台的踏面，一格格的扁钢 */
export const gratingTex = once(() => {
  const S = 128, { c, g } = canvas(S)
  g.fillStyle = '#2a2c2c'; g.fillRect(0, 0, S, S)
  g.fillStyle = '#9a9a92'; for (let x = 0; x < S; x += 8) g.fillRect(x, 0, 3, S)
  g.fillStyle = '#7d7d76'; for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 2)
  return tex(c)
})
/** 山坡：草地和裸露的岩石，用顶点色另外调明暗 */
export const hillTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(3)
  g.fillStyle = '#7b8460'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 160; i++) { const x = r() * S, y = r() * S, R = 20 + r() * 60; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? 'rgba(80,92,56,0.5)' : 'rgba(150,146,112,0.4)'); q.addColorStop(1, 'rgba(110,120,80,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  for (let i = 0; i < 24000; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(58,70,40,0.45)' : v < 0.85 ? 'rgba(140,150,100,0.4)' : 'rgba(176,170,140,0.4)'; g.fillRect(r() * S, r() * S, 1, 2 + r() * 2) }
  return tex(c)
})
/** 远处楼房的立面 */
export const buildingTex = once(() => {
  const W = 512, H = 256, { c, g } = canvas(W, H), r = rng(91)
  g.fillStyle = '#e2ddd2'; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '170,162,150' : '250,248,240'},0.15)`; g.fillRect(r() * W, r() * H, 2, 2) }
  g.fillStyle = 'rgba(150,140,128,0.5)'; g.fillRect(0, H - 10, W, 4)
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
/** 喷管外壁的冷却管：一条条竖着的细管，做成凹凸贴图 */
export const tubesTex = once(() => {
  const { c, g } = canvas(512, 16)
  for (let x = 0; x < 512; x++) { const k = (x % 4) / 4, v = Math.round(255 * Math.sin(k * Math.PI)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 16) }
  const t = tex(c, false); t.repeat.set(1, 1)
  return t
})

/** 一块写字的牌子：底色、字色，lines 每行一句，第一行大 */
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
/** 试剂瓶的标签：白底，一条色带，一行字（可带第二行小字） */
const labelCache = new Map<string, THREE.CanvasTexture>()
export function bottleLabel(text: string, band = '#2f6fb3', sub = '') {
  const k = text + band + sub, hit = labelCache.get(k); if (hit) return hit
  const W = 256, H = 160, { c, g } = canvas(W, H)
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 24); g.fillRect(0, H - 12, W, 12)
  g.fillStyle = '#1e1f21'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${text.length > 4 ? 34 : 44}px ${FONT}`; g.fillText(text, W / 2, sub ? 70 : 84, W - 16)
  if (sub) { g.font = `600 26px ${FONT}`; g.fillStyle = '#4a4c50'; g.fillText(sub, W / 2, 118, W - 16) }
  const t = clampT(tex(c)); labelCache.set(k, t)
  return t
}
/** 贮罐上的标识：罐名、化学式，一道警示色带 */
export function tankLabel(name: string, formula: string, band = '#2a6f9e') {
  const W = 512, H = 256, { c, g } = canvas(W, H)
  g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, W, H)
  g.fillStyle = band; g.fillRect(0, 0, W, 40)
  g.fillStyle = '#1e1f21'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `700 76px ${FONT}`; g.fillText(name, W / 2, 112, W - 30)
  g.font = `600 52px ${FONT}`; g.fillText(formula, W / 2, 196)
  return clampT(tex(c))
}
/** 温度计的刻度：白色衬底上黑线，每 1 ℃ 一短线、每 5 ℃ 长线和数字 */
const scaleCache = new Map<string, THREE.CanvasTexture>()
export function thermoScale(lo: number, hi: number, step = 1, label = 5) {
  const k = `${lo}:${hi}:${step}:${label}`, hit = scaleCache.get(k); if (hit) return hit
  const W = 96, H = 1024, { c, g } = canvas(W, H), n = Math.round((hi - lo) / step)
  g.fillStyle = 'rgba(250,250,246,0.92)'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#16181a'; g.textBaseline = 'middle'; g.font = `700 30px ${MONO}`
  for (let i = 0; i <= n; i++) {
    const v = lo + i * step, y = H - 24 - i / n * (H - 48), big = Math.abs(v / label - Math.round(v / label)) < 1e-6
    g.fillRect(0, y - (big ? 2 : 1), big ? 40 : 24, big ? 4 : 2)
    if (big) g.fillText(String(Math.round(v)), 44, y)
  }
  const t = clampT(tex(c)); scaleCache.set(k, t)
  return t
}
/** 量筒的刻度：50 mL，每 1 mL 一短线、每 10 mL 一个数 */
export const cylinderScale = once(() => {
  const W = 96, H = 1024, { c, g } = canvas(W, H)
  g.clearRect(0, 0, W, H); g.fillStyle = '#1a2030'; g.textBaseline = 'middle'; g.font = `700 34px ${MONO}`
  for (let i = 0; i <= 50; i++) { const y = H - 20 - i / 50 * (H - 40), big = i % 10 === 0; g.fillRect(0, y - (big ? 2 : 1), big ? 42 : i % 5 === 0 ? 30 : 18, big ? 4 : 2); if (big && i) g.fillText(String(i), 46, y) }
  return clampT(tex(c))
})
