// 程序画出来的贴图：铭牌和印字、车间的环氧地坪、彩钢墙板、沥青路面和标线、电芯顶盖、漆包线绕组。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
function tex(c: HTMLCanvasElement, srgb = true, wrap = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
const cache = new Map<string, THREE.Texture>()
const once = (key: string, f: () => THREE.Texture) => { let t = cache.get(key); if (!t) { t = f(); cache.set(key, t) } return t }
/** 换重复次数：复制一份贴图 */
export const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }

/** 一行或几行字：铭牌、印字、招牌 */
export function makeText(lines: string[], { w = 512, h = 128, bg = '#ffffff', fg = '#222', size = 56, weight = 600 } = {}) {
  return once(`t${lines.join('|')}${w}${h}${bg}${fg}${size}${weight}`, () => {
    const { c, g } = canvas(w, h)
    if (bg !== 'transparent') { g.fillStyle = bg; g.fillRect(0, 0, w, h) }
    g.fillStyle = fg; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.25))
    return tex(c, true, false)
  })
}

/** 一张带颗粒的底：base 底色，再撒深浅两种细点和几团很淡的斑 */
function speckle(key: string, base: string, n: number, alpha: number, S = 512, seed = 5) {
  return once(key, () => {
    const { c, g } = canvas(S), r = rng(seed)
    g.fillStyle = base; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, rr = 20 + r() * 90, v = r() < 0.5 ? '255,255,255' : '0,0,0'; for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr); q.addColorStop(0, `rgba(${v},0.04)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x + ox - rr, y + oy - rr, rr * 2, rr * 2) } }
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '10,10,10'},${alpha * (0.4 + r() * 0.6)})`; g.fillRect(r() * S, r() * S, 1 + r() * 1.5, 1 + r() * 1.5) }
    return tex(c)
  })
}
/** 车间的环氧地坪：灰绿色，带一点颗粒 */
export const makeFloor = () => speckle('floor', '#6d7673', 9000, 0.09)
/** 沥青：深灰，颗粒粗 */
export const makeAsphalt = () => speckle('asphalt', '#3d3f42', 30000, 0.085, 512, 9)
/** 黄黑相间的警示条 */
export function makeHazard() {
  return once('hazard', () => {
    const { c, g } = canvas(256, 64)
    g.fillStyle = '#e8b81e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1a1a1a'
    for (let x = -64; x < 320; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill() }
    return tex(c)
  })
}
/** 彩钢墙板：竖向的压型肋 */
export function makeCladding(base = '#aab4ba') {
  return once(`clad${base}`, () => {
    const { c, g } = canvas(256, 64)
    g.fillStyle = base; g.fillRect(0, 0, 256, 64)
    for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x, 0, 4, 64); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 4, 0, 3, 64); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x + 18, 0, 10, 64) }
    return tex(c)
  })
}
/** 一排窗：深色玻璃、浅色窗框，n 格一组 */
export function makeWindows() {
  return once('windows', () => {
    const { c, g } = canvas(256, 128)
    g.fillStyle = '#d9dee1'; g.fillRect(0, 0, 256, 128)
    for (let i = 0; i < 4; i++) { const q = g.createLinearGradient(0, 8, 0, 120); q.addColorStop(0, '#5f7f95'); q.addColorStop(1, '#22313c'); g.fillStyle = q; g.fillRect(i * 64 + 5, 8, 54, 112); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(i * 64 + 10, 120); g.lineTo(i * 64 + 34, 8); g.lineTo(i * 64 + 46, 8); g.lineTo(i * 64 + 22, 120); g.fill() }
    return tex(c)
  })
}
/** 漆包线绕组：一圈圈并排的铜线，每根中间亮两边暗 */
export function makeWinding(turns = 40) {
  return once(`wind${turns}`, () => {
    const W = 64, H = 512, { c, g } = canvas(W, H), r = rng(11), per = H / turns, base = [196, 104, 50]
    for (let i = 0; i < turns; i++) {
      const k = 0.9 + r() * 0.16
      for (let y = 0; y < per; y++) {
        const u = y / per, l = Math.pow(Math.sin(u * Math.PI), 0.7), hi = Math.exp(-Math.pow((u - 0.35) / 0.09, 2)) * 0.6
        const col = base.map(v => Math.min(255, Math.round(v * k * (0.35 + 0.75 * l) + 255 * hi * 0.5)))
        g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; g.fillRect(0, i * per + y, W, 1)
      }
    }
    return tex(c)
  })
}
/** 一道道平行的细肋（电池包盖板、散热片、硅钢片叠层）：n 条，明暗交替 */
export function makeRibs(n = 16, base = '#8d959b') {
  return once(`ribs${n}${base}`, () => {
    const { c, g } = canvas(64, 256)
    g.fillStyle = base; g.fillRect(0, 0, 64, 256)
    const per = 256 / n
    for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, i * per, 64, per * 0.18); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, i * per + per * 0.72, 64, per * 0.28) }
    return tex(c)
  })
}
/** 屏幕：深色底上几行亮字。lines 的每一项是 [文字, 颜色]；每次内容变了就重画（不进缓存） */
export function drawScreen(t: THREE.CanvasTexture, lines: [string, string?][], size = 56) {
  const c = t.image as HTMLCanvasElement, g = c.getContext('2d')!
  g.fillStyle = '#0b1411'; g.fillRect(0, 0, c.width, c.height)
  g.font = `700 ${size}px ui-monospace, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'
  lines.forEach(([s, col], i) => { g.fillStyle = col ?? '#7dffb0'; g.fillText(s, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.2) })
  t.needsUpdate = true
}
export function newScreen(w = 384, h = 192) { const { c } = canvas(w, h); return tex(c, true, false) }
