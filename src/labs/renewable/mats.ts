// 程序画出来的贴图：戈壁砾石、沥青、混凝土地坪、光伏电池片、压型钢板、预制舱外壳、农田、楼房的窗、写字的牌子。不用下载素材。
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
function blotch(g: CanvasRenderingContext2D, S: number, n: number, r0: number, r1: number, a: string, b: string, r: () => number) {
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, R = r0 + r() * (r1 - r0), q = g.createRadialGradient(x, y, 0, x, y, R)
    q.addColorStop(0, r() < 0.5 ? a : b); q.addColorStop(1, 'rgba(128,128,128,0)')
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.fillStyle = q; g.save(); g.translate(ox, oy); g.fillRect(x - R, y - R, R * 2, R * 2); g.restore() }
  }
}

/** 戈壁的砾石地：浅褐色的砂上铺满大大小小的卵石，带一点阴影。白底，颜色交给顶点色 */
export const gravelTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(11)
  g.fillStyle = '#cdc4b2'; g.fillRect(0, 0, S, S)
  blotch(g, S, 40, 60, 160, 'rgba(150,138,118,0.1)', 'rgba(226,218,202,0.1)', r)
  speck(g, S, 40000, '110,98,82', '232,226,214', r, 1, [0.06, 0.12])
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, rad = 0.6 + r() * r() * 2.4, v = 160 + Math.floor(r() * 50), tone = r()
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      g.fillStyle = 'rgba(70,60,48,0.14)'; g.beginPath(); g.ellipse(x + ox + rad * 0.4, y + oy + rad * 0.4, rad * 1.1, rad * 0.8, 0, 0, 7); g.fill()
      g.fillStyle = tone < 0.4 ? `rgb(${v},${v - 10},${v - 24})` : tone < 0.75 ? `rgb(${v - 16},${v - 18},${v - 20})` : `rgb(${v - 30},${v - 38},${v - 44})`; g.beginPath(); g.ellipse(x + ox, y + oy, rad * 1.1, rad * 0.8, r() * 3, 0, 7); g.fill()
    }
  }
  return tex(c)
})
/** 沥青路：深灰带斑驳 */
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
  blotch(g, S, 70, 30, 110, 'rgba(84,80,74,0.2)', 'rgba(200,198,190,0.18)', r)
  speck(g, S, 16000, '90,88,84', '220,218,210', r)
  g.fillStyle = 'rgba(60,58,54,0.55)'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S)
  return tex(c)
})
/** 一块光伏组件的正面：6 列 × 12 行单晶电池片（切角），细栅线和主栅线，片与片之间露出白色背板。整块 2 m × 1 m 一张 */
function cells(back: string) {
  const W = 512, H = 1024, { c, g } = canvas(W, H), r = rng(23)
  g.fillStyle = back; g.fillRect(0, 0, W, H)
  const cols = 6, rows = 12, m = 10, gap = 4, cw = (W - 2 * m - gap * (cols - 1)) / cols, ch = (H - 2 * m - gap * (rows - 1)) / rows, cut = cw * 0.12
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = m + i * (cw + gap), y = m + j * (ch + gap), v = r() * 10
    g.fillStyle = `rgb(${18 + v},${30 + v},${62 + v * 1.4})`
    g.beginPath(); g.moveTo(x + cut, y); g.lineTo(x + cw - cut, y); g.lineTo(x + cw, y + cut); g.lineTo(x + cw, y + ch - cut); g.lineTo(x + cw - cut, y + ch); g.lineTo(x + cut, y + ch); g.lineTo(x, y + ch - cut); g.lineTo(x, y + cut); g.closePath(); g.fill()
    g.fillStyle = 'rgba(200,210,225,0.16)'; for (let k = 3; k < ch; k += 4) g.fillRect(x + 1, y + k, cw - 2, 0.7)
    g.fillStyle = 'rgba(214,220,228,0.85)'; for (const k of [0.2, 0.4, 0.6, 0.8]) g.fillRect(x + cw * k - 0.8, y, 1.6, ch)
  }
  return tex(c)
}
export const cellTex = once(() => cells('#e8ebee'))
/** 园区里远看的组件：背板缝暗一些，远看是深蓝的一片 */
export const parkCellTex = once(() => cells('#5d6670'))
/** 组件的粗糙度：电池片光滑，栅线和背板缝稍毛 */
export const cellRough = once(() => {
  const W = 128, H = 256, { c, g } = canvas(W, H)
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, W, H)
  return tex(c, false)
})
/** 压型钢板（阀厅、厂房的外墙）：浅灰，一道道竖肋，雨水留下的污渍 */
export const cladTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(43)
  for (let x = 0; x < S; x++) { const k = (x % 32) / 32, v = k < 0.1 ? 0.78 : k < 0.18 ? 1.08 : 0.95; g.fillStyle = `rgb(${Math.round(200 * v)},${Math.round(204 * v)},${Math.round(206 * v)})`; g.fillRect(x, 0, 1, S) }
  for (let i = 0; i < 26; i++) { const x = r() * S, w = 4 + r() * 18, q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(90,80,66,0.18)'); q.addColorStop(1, 'rgba(90,80,66,0)'); g.fillStyle = q; g.fillRect(x, 0, w, S * (0.3 + r() * 0.6)) }
  return tex(c)
})
/** 预制舱的外壳：白色瓦楞板，中间一扇门、两组百叶，右上角一盏指示灯的位置留空。整只舱一侧一张 */
export const cabinTex = once(() => {
  const W = 1024, H = 256, { c, g } = canvas(W, H), r = rng(31)
  for (let x = 0; x < W; x++) { const k = (x % 24) / 24, v = k < 0.12 ? 0.86 : k < 0.2 ? 1.04 : 0.97; g.fillStyle = `rgb(${Math.round(238 * v)},${Math.round(240 * v)},${Math.round(240 * v)})`; g.fillRect(x, 0, 1, H) }
  g.fillStyle = 'rgba(60,64,70,0.5)'; g.fillRect(0, 0, W, 6); g.fillRect(0, H - 8, W, 8)
  for (const x0 of [140, 600]) { g.fillStyle = '#d6d9dc'; g.fillRect(x0, 50, 150, 190); g.strokeStyle = 'rgba(70,74,80,0.7)'; g.lineWidth = 3; g.strokeRect(x0, 50, 150, 190); g.fillStyle = '#9aa0a6'; g.fillRect(x0 + 128, 140, 8, 26) }
  for (const x0 of [360, 820]) { g.fillStyle = '#c7cbcf'; g.fillRect(x0, 60, 110, 90); g.fillStyle = 'rgba(60,64,70,0.75)'; for (let y = 66; y < 146; y += 9) g.fillRect(x0 + 6, y, 98, 4) }
  for (let i = 0; i < 12; i++) { const x = r() * W, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(120,110,90,0.12)'); q.addColorStop(1, 'rgba(120,110,90,0)'); g.fillStyle = q; g.fillRect(x, 0, 3 + r() * 10, H) }
  return tex(c)
})
/** 电池架的正面：一层层黑色电池模组，模组上一排排小方块和铜排 */
export const rackTex = once(() => {
  const W = 256, H = 512, { c, g } = canvas(W, H)
  g.fillStyle = '#2a2d31'; g.fillRect(0, 0, W, H)
  for (let j = 0; j < 8; j++) {
    const y = 8 + j * 62
    g.fillStyle = '#16181b'; g.fillRect(8, y, W - 16, 54)
    g.fillStyle = '#3b4046'; for (let i = 0; i < 6; i++) g.fillRect(16 + i * 38, y + 8, 30, 20)
    g.fillStyle = '#c58a52'; g.fillRect(16, y + 34, W - 32, 5)
    g.fillStyle = '#e44d3a'; g.fillRect(16, y + 44, 10, 5); g.fillStyle = '#3b9be0'; g.fillRect(W - 26, y + 44, 10, 5)
  }
  return tex(c)
})
/** 河谷里的农田：一条条青绿、黄绿的地块，田埂是浅土色 */
export const fieldTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(57)
  g.fillStyle = '#b8a77e'; g.fillRect(0, 0, S, S)
  let y = 0
  while (y < S) { const h = 26 + r() * 40, k = r(); g.fillStyle = k < 0.4 ? '#7d9a4c' : k < 0.7 ? '#9aae55' : k < 0.85 ? '#c2b25c' : '#a08f62'; g.fillRect(3, y + 3, S - 6, h - 4); for (let x = 6; x < S; x += 5) { g.fillStyle = 'rgba(40,60,20,0.12)'; g.fillRect(x, y + 3, 1.5, h - 4) } y += h }
  speck(g, S, 6000, '60,70,30', '220,210,160', r, 1, [0.06, 0.1])
  return tex(c)
})
/** 屋顶的防水层：浅灰绿，一块块卷材的搭接缝 */
export const roofTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(61)
  g.fillStyle = '#9ea39d'; g.fillRect(0, 0, S, S)
  blotch(g, S, 50, 20, 90, 'rgba(80,84,80,0.2)', 'rgba(200,204,198,0.16)', r)
  speck(g, S, 12000, '80,82,78', '200,204,200', r)
  g.fillStyle = 'rgba(70,72,68,0.5)'; for (let y = 0; y < S; y += 128) g.fillRect(0, y, S, 3)
  return tex(c)
})
/** 楼房的立面：一格格窗户。lit 是亮着的窗户的比例，night 为真时窗是黄的、墙是暗的 */
export function facadeTex(seed: number, lit: number, night: boolean) {
  const W = 256, H = 512, { c, g } = canvas(W, H), r = rng(seed)
  g.fillStyle = night ? '#1b2026' : '#b9bec2'; g.fillRect(0, 0, W, H)
  for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) {
    const on = r() < lit
    g.fillStyle = night ? (on ? `rgb(255,${200 + Math.floor(r() * 40)},${120 + Math.floor(r() * 60)})` : '#0d1014') : (on ? '#6d8295' : '#55687a')
    g.fillRect(6 + i * 31, 6 + j * 16, 22, 10)
  }
  return tex(c)
}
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
/** 剖面：浅灰底上 45° 的细斜线（混凝土剖面） */
export const hatchTex = once(() => {
  const S = 128, { c, g } = canvas(S), r = rng(5)
  g.fillStyle = '#b2aea4'; g.fillRect(0, 0, S, S)
  speck(g, S, 1500, '90,86,80', '220,216,208', r, 1.5, [0.1, 0.2])
  g.strokeStyle = 'rgba(70,68,62,0.4)'; g.lineWidth = 2
  for (let k = -S; k < S * 2; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + S, S); g.stroke() }
  return tex(c)
})
/** 坝面的混凝土：一层层浇筑留下的水平缝，一道道竖向的分缝，往下流的水渍。一张代表 14 m × 14 m */
export const damTex = once(() => {
  const S = 512, { c, g } = canvas(S), r = rng(83)
  g.fillStyle = '#aaa69c'; g.fillRect(0, 0, S, S)
  blotch(g, S, 80, 20, 90, 'rgba(120,116,106,0.2)', 'rgba(214,210,200,0.18)', r)
  speck(g, S, 20000, '100,98,92', '220,218,210', r, 1, [0.06, 0.12])
  g.fillStyle = 'rgba(80,78,72,0.45)'; for (let y = 0; y < S; y += S / 5) g.fillRect(0, y, S, 2)
  g.fillStyle = 'rgba(70,68,62,0.6)'; g.fillRect(0, 0, 3, S)
  for (let i = 0; i < 30; i++) { const x = r() * S, y0 = r() * S, q = g.createLinearGradient(0, y0, 0, y0 + 160); q.addColorStop(0, 'rgba(70,66,58,0.22)'); q.addColorStop(1, 'rgba(70,66,58,0)'); g.fillStyle = q; g.fillRect(x, y0, 2 + r() * 8, 160) }
  return tex(c)
})
