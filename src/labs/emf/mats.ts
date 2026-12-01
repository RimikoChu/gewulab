// 程序画出来的贴图：铭牌和印字、自流平地面、防静电台垫、洞洞板、墙漆、电池标签、坐标纸、表盘、电阻丝绕组、屏幕。不用下载素材。
import * as THREE from 'three'

export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, srgb = true, wrap = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
const cache = new Map<string, THREE.Texture>()
const once = (key: string, f: () => THREE.Texture) => { let t = cache.get(key); if (!t) { t = f(); cache.set(key, t) } return t }
/** 换重复次数：复制一份贴图 */
export const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }

/** 一行或几行字：铭牌、印字、招牌 */
export function makeText(lines: string[], { w = 512, h = 128, bg = '#ffffff', fg = '#222', size = 56, weight = 600, align = 'center' as CanvasTextAlign } = {}) {
  return once(`t${lines.join('|')}${w}${h}${bg}${fg}${size}${weight}${align}`, () => {
    const { c, g } = canvas(w, h)
    if (bg !== 'transparent') { g.fillStyle = bg; g.fillRect(0, 0, w, h) }
    g.fillStyle = fg; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'
    const x = align === 'left' ? size * 0.4 : align === 'right' ? w - size * 0.4 : w / 2
    lines.forEach((l, i) => g.fillText(l, x, h / 2 + (i - (lines.length - 1) / 2) * size * 1.25))
    return tex(c, true, false)
  })
}

/** 一张带颗粒的底：base 底色，再撒深浅两种细点和几团很淡的斑 */
function speckle(key: string, base: string, n: number, alpha: number, S = 512, seed = 5, blot = 0.04) {
  return once(key, () => {
    const { c, g } = canvas(S), r = rng(seed)
    g.fillStyle = base; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, rr = 20 + r() * 90, v = r() < 0.5 ? '255,255,255' : '0,0,0'; for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr); q.addColorStop(0, `rgba(${v},${blot})`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x + ox - rr, y + oy - rr, rr * 2, rr * 2) } }
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '10,10,10'},${alpha * (0.4 + r() * 0.6)})`; g.fillRect(r() * S, r() * S, 1 + r() * 1.5, 1 + r() * 1.5) }
    return tex(c)
  })
}
/** 自流平地面：浅灰，带细颗粒和淡淡的斑 */
export const makeFloor = () => speckle('floor', '#8c8f8c', 12000, 0.08, 512, 5, 0.05)
/** 防静电台垫：灰蓝，细颗粒 */
export const makeMat = () => speckle('mat', '#4d6772', 16000, 0.07, 512, 11, 0.025)
/** 墙面乳胶漆 */
export const makeWall = (base = '#d9dbd6') => speckle(`wall${base}`, base, 6000, 0.05, 512, 3, 0.03)

/** 洞洞板：浅灰的板上一排排圆孔 */
export function makePegboard() {
  return once('peg', () => {
    const { c, g } = canvas(256)
    g.fillStyle = '#c9cdcb'; g.fillRect(0, 0, 256, 256)
    for (let y = 16; y < 256; y += 32) for (let x = 16; x < 256; x += 32) { g.fillStyle = '#4a4f50'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x + 1, y + 2, 5, 0.2, 2.9); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,0.4)'; g.stroke() }
    return tex(c)
  })
}
/** 黄黑相间的警示条 */
export function makeHazard() {
  return once('hazard', () => {
    const { c, g } = canvas(256, 64)
    g.fillStyle = '#e8b81e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1a1a1a'
    for (let x = -64; x < 320; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill() }
    return tex(c)
  })
}
/** 一排窗：磨砂玻璃透进来的天光 */
export function makeWindows() {
  return once('windows', () => {
    const { c, g } = canvas(256, 128)
    g.fillStyle = '#c4c9cb'; g.fillRect(0, 0, 256, 128)
    for (let i = 0; i < 2; i++) { const q = g.createLinearGradient(0, 8, 0, 120); q.addColorStop(0, '#eef3f6'); q.addColorStop(1, '#b9c8d2'); g.fillStyle = q; g.fillRect(i * 128 + 7, 7, 114, 114); g.fillStyle = '#c4c9cb'; g.fillRect(i * 128 + 62, 7, 4, 114) }
    return tex(c)
  })
}

/** 铅酸电池侧面的标签。worn：旧电池，印字磨花、边上发黄；blank：第 4 课没有标签的电池 */
export function makeBatteryLabel(kind: 'new' | 'old' | 'blank') {
  return once(`bat${kind}`, () => {
    const W = 512, H = 288, { c, g } = canvas(W, H), r = rng(kind === 'old' ? 31 : 7)
    g.fillStyle = kind === 'blank' ? '#2a2d31' : '#24272b'; g.fillRect(0, 0, W, H)
    if (kind !== 'blank') {
      g.fillStyle = kind === 'old' ? '#b8892d' : '#e3a21a'; g.fillRect(0, 34, W, 64)
      g.fillStyle = '#16181a'; g.font = `800 50px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('6-DZF-20', 26, 67)
      g.fillStyle = kind === 'old' ? '#9a9c9a' : '#f1f1ee'; g.font = `700 58px ${FONT}`; g.fillText('12V 20Ah', 26, 150)
      g.font = `500 28px ${FONT}`; g.fillStyle = kind === 'old' ? '#77797a' : '#c9cbcc'; g.fillText('电动助力车用 · 密封铅酸蓄电池', 26, 206)
      g.fillStyle = '#c63a2e'; g.fillRect(W - 120, 236, 30, 30); g.fillStyle = '#d9d9d9'; g.fillRect(W - 70, 236, 30, 30)
    } else {
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(30, 40, W - 60, 6)
    }
    if (kind === 'old') {   // 磨花：一道道划痕和斑点
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,40,40' : '150,140,120'},${0.15 + r() * 0.3})`; g.fillRect(r() * W, r() * H, 2 + r() * 30, 1 + r() * 2) }
      const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(120,100,60,0.25)'); q.addColorStop(0.3, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(120,100,60,0.18)'); g.fillStyle = q; g.fillRect(0, 0, W, H)
    }
    return tex(c, true, false)
  })
}

/** 电阻丝绕组：一圈圈并排的细丝，每根中间亮两边暗 */
export function makeWinding(turns = 60, base = [176, 170, 160]) {
  return once(`wind${turns}${base}`, () => {
    const W = 64, H = 512, { c, g } = canvas(W, H), r = rng(11), per = H / turns
    for (let i = 0; i < turns; i++) {
      const k = 0.9 + r() * 0.16
      for (let y = 0; y < per; y++) {
        const u = y / per, l = Math.pow(Math.sin(u * Math.PI), 0.7), hi = Math.exp(-Math.pow((u - 0.35) / 0.09, 2)) * 0.6
        const col = base.map(v => Math.min(255, Math.round(v * k * (0.3 + 0.75 * l) + 255 * hi * 0.4)))
        g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; g.fillRect(0, i * per + y, W, 1)
      }
    }
    return tex(c)
  })
}
/** 一道道平行的细肋（散热片）：n 条，明暗交替 */
export function makeRibs(n = 16, base = '#8d959b') {
  return once(`ribs${n}${base}`, () => {
    const { c, g } = canvas(64, 256)
    g.fillStyle = base; g.fillRect(0, 0, 64, 256)
    const per = 256 / n
    for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, i * per, 64, per * 0.18); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, i * per + per * 0.72, 64, per * 0.28) }
    return tex(c)
  })
}
/** 车轮胎面：横向的花纹块 */
export function makeTread() {
  return once('tread', () => {
    const { c, g } = canvas(64, 512)
    g.fillStyle = '#1d1e20'; g.fillRect(0, 0, 64, 512)
    for (let y = 0; y < 512; y += 16) { g.fillStyle = '#0d0e0f'; g.fillRect(6, y, 20, 6); g.fillRect(38, y + 8, 20, 6) }
    return tex(c)
  })
}

/** 屏幕：深色底上几行亮字。lines 的每一项是 [文字, 颜色]；每次内容变了就重画（不进缓存） */
export function drawScreen(t: THREE.CanvasTexture, lines: [string, string?][], size = 56, bg = '#0b1411') {
  const c = t.image as HTMLCanvasElement, g = c.getContext('2d')!
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height)
  g.font = `700 ${size}px ui-monospace, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'
  lines.forEach(([s, col], i) => { g.fillStyle = col ?? '#7dffb0'; g.fillText(s, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.2) })
  t.needsUpdate = true
}
export function newScreen(w = 384, h = 192) { const { c } = canvas(w, h); return tex(c, true, false) }
