// 气体和热力学定律实验室用到的贴图：全部用程序画，不下载素材。
// 泳池瓷砖、池边防滑地砖、刷漆的砌块墙、表盘、刻度尺、标牌、实验台面。
import * as THREE from 'three'

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
const done = (c: HTMLCanvasElement, wrap = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t }
/** 复制一张贴图并设重复次数 */
export const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }
const seeded = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296

const cache = new Map<string, THREE.Texture>()
const once = (key: string, make: () => THREE.Texture) => { let t = cache.get(key); if (!t) { t = make(); cache.set(key, t) } return t }

/** 泳池瓷砖：8 × 8 块浅蓝色小方砖，每块颜色略有深浅，白色勾缝。一张贴图代表 1 m 见方 */
export const tileTex = () => once('tile', () => {
  const { c, g } = canvas(512, 512), rnd = seeded(5), n = 8, s = 512 / n
  g.fillStyle = '#e8f1f2'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = rnd() * 18 - 9
    g.fillStyle = `rgb(${120 + k},${190 + k},${214 + k * 0.6})`; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6)
    const q = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s); q.addColorStop(0, 'rgba(255,255,255,0.18)'); q.addColorStop(1, 'rgba(0,40,60,0.08)')
    g.fillStyle = q; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6)
  }
  return done(c)
})

/** 池边的防滑地砖：30 cm 见方的灰白砖，表面一层细小的凸点。一张贴图代表 1.2 m 见方 */
export const floorTex = () => once('floor', () => {
  const { c, g } = canvas(512, 512), rnd = seeded(11), n = 4, s = 512 / n
  g.fillStyle = '#8f9496'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = rnd() * 12 - 6; g.fillStyle = `rgb(${196 + k},${198 + k},${192 + k})`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4) }
  for (let i = 0; i < 9000; i++) { const x = rnd() * 512, y = rnd() * 512; g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(60,60,58,0.14)'; g.fillRect(x, y, 2, 2) }
  for (let i = 0; i < 60; i++) { const x = rnd() * 512, y = rnd() * 512, r = 10 + rnd() * 40, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(90,96,98,0.12)'); q.addColorStop(1, 'rgba(90,96,98,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
  return done(c)
})

/** 刷了漆的砌块墙：40 × 20 cm 的砌块，错缝；下半截一道深色墙裙由场景另画。一张贴图代表 2 m 见方 */
export const wallTex = (base: [number, number, number] = [206, 210, 208], seed = 3) => once(`wall${base}${seed}`, () => {
  const { c, g } = canvas(512, 512), rnd = seeded(seed), bw = 512 / 5, bh = 512 / 10
  g.fillStyle = `rgb(${base[0] - 30},${base[1] - 30},${base[2] - 30})`; g.fillRect(0, 0, 512, 512)
  for (let r = 0; r < 10; r++) for (let k = -1; k < 6; k++) {
    const x = k * bw + (r % 2) * bw / 2, v = rnd() * 10 - 5
    g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4)
  }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,40,40'},0.06)`; g.fillRect(rnd() * 512, rnd() * 512, 2, 2) }
  return done(c)
})

/** 环氧树脂实验台面：深灰带极细的杂点 */
export const benchTex = () => once('bench', () => {
  const { c, g } = canvas(256, 256), rnd = seeded(17)
  g.fillStyle = '#2c3135'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '200,205,210' : '10,12,14'},${0.06 + rnd() * 0.08})`; g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5) }
  return done(c)
})

/** 标牌：一两行字 */
export function signTex(lines: string[], bg: string, fg: string, w = 512, h = 128) {
  return once(`sign${lines.join('|')}${bg}${fg}${w}${h}`, () => {
    const { c, g } = canvas(w, h)
    g.fillStyle = bg; g.fillRect(0, 0, w, h)
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
    const fs = Math.min(h / (lines.length + 0.6), w / (Math.max(...lines.map(l => l.length)) * 1.15))
    lines.forEach((l, i) => { g.font = `700 ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`; g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.2) })
    return done(c, false)
  })
}

/** 指针式表盘：白底黑字，从 −135° 到 +135° 共 270° 的刻度。max 满刻度，major 每多少一个数字，unit 写在表盘下方，red 从哪里起涂红 */
export function dialTex(max: number, major: number, unit: string, minor = 5, red?: number, label = '') {
  return once(`dial${max}${major}${unit}${minor}${red}${label}`, () => {
    const S = 512, { c, g } = canvas(S, S), cx = S / 2, R = S * 0.42
    const grd = g.createRadialGradient(cx, cx * 0.8, 10, cx, cx, S / 2); grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#e6e8e6')
    g.fillStyle = grd; g.beginPath(); g.arc(cx, cx, S / 2, 0, Math.PI * 2); g.fill()
    const ang = (v: number) => (-135 + 270 * v / max - 90) * Math.PI / 180
    if (red != null) { g.strokeStyle = '#d23a2f'; g.lineWidth = 14; g.beginPath(); g.arc(cx, cx, R - 8, ang(red), ang(max)); g.stroke() }
    g.strokeStyle = '#1b1e20'; g.fillStyle = '#1b1e20'
    const n = Math.round(max / major) * minor
    for (let i = 0; i <= n; i++) {
      const a = ang(max * i / n), big = i % minor === 0, r0 = big ? R - 34 : R - 18
      g.lineWidth = big ? 6 : 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R, cx + Math.sin(a) * R); g.stroke()
      if (big) { g.font = '700 44px ui-sans-serif, "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const v = max * i / n; g.fillText(Number.isInteger(v) ? String(v) : v.toFixed(1), cx + Math.cos(a) * (R - 70), cx + Math.sin(a) * (R - 70)) }
    }
    g.font = '600 38px ui-sans-serif, "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.fillText(unit, cx, cx + R * 0.52)
    if (label) { g.font = '500 28px "PingFang SC", sans-serif'; g.fillStyle = '#5a6066'; g.fillText(label, cx, cx - R * 0.36) }
    return done(c, false)
  })
}

/** 立式钢尺：0 到 len 厘米，每厘米一小格，每 5 cm 一中格，每 10 cm 一个数。贴图从下往上读 */
export function rulerTex(len: number) {
  return once(`ruler${len}`, () => {
    const per = 40, { c, g } = canvas(128, len * per + 40)
    g.fillStyle = '#dfe2e3'; g.fillRect(0, 0, 128, c.height)
    g.fillStyle = '#16191b'
    for (let i = 0; i <= len; i++) {
      const y = c.height - 20 - i * per, w = i % 10 === 0 ? 70 : i % 5 === 0 ? 50 : 30
      g.fillRect(0, y - 2, w, 4)
      if (i % 10 === 0) { g.font = '700 34px ui-sans-serif, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(String(i), 78, y) }
    }
    for (let i = 0; i < len * 10; i++) { const y = c.height - 20 - i * per / 10; if (i % 10) g.fillRect(0, y - 0.6, 14, 1.2) }
    return done(c, false)
  })
}

/** 井壁上的深度标记：深色底、白字 */
export const depthTex = (text: string) => once(`depth${text}`, () => {
  const { c, g } = canvas(256, 128)
  g.fillStyle = '#183447'; g.fillRect(0, 0, 256, 128)
  g.fillStyle = '#f2f6f7'; g.font = '800 82px ui-sans-serif, "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 68)
  return done(c, false)
})

/** 测温贴：一条五格的色带，从左到右 25、35、45、55、65 ℃；温度到了哪一格，那一格就亮。这里只画底色，亮的那一格由场景盖一层 */
export const stripTex = () => once('strip', () => {
  const { c, g } = canvas(320, 80)
  g.fillStyle = '#1e2326'; g.fillRect(0, 0, 320, 80)
  ;[25, 35, 45, 55, 65].forEach((t, i) => { g.fillStyle = '#3a4146'; g.fillRect(8 + i * 62, 8, 56, 44); g.fillStyle = '#e8ecee'; g.font = '700 22px ui-sans-serif, Arial'; g.textAlign = 'center'; g.fillText(`${t}`, 36 + i * 62, 70) })
  return done(c, false)
})
