// 程序画出来的贴图：压型钢板墙、纸箱、皮带、橡胶衬板、毛毡、牌子上的字。不用下载素材。
import * as THREE from 'three'

const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
function tex(c: HTMLCanvasElement, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
/** 同一张贴图只建一次 */
export function once<T>(f: () => T) { let v: T | undefined; return () => (v ??= f()) }
/** 复制一张贴图并改重复次数 */
export function rep(t: THREE.Texture, x: number, y: number) { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }

/** 压型钢板（竖向的波纹）：颜色图和法线图，一张横向是 1 m */
export const panelTex = once(() => {
  const W = 256, H = 64, a = canvas(W, H), n = canvas(W, H), r = rng(3)
  for (let x = 0; x < W; x++) {
    const u = x / W * 4 % 1, rib = u < 0.18 ? 1 : 0, slope = u < 0.04 ? 1 : u > 0.14 && u < 0.18 ? -1 : 0
    const k = 205 + rib * 12 + (r() - 0.5) * 4
    a.g.fillStyle = `rgb(${k},${k + 3},${k + 6})`; a.g.fillRect(x, 0, 1, H)
    n.g.fillStyle = `rgb(${128 + slope * 90},128,255)`; n.g.fillRect(x, 0, 1, H)
  }
  for (let i = 0; i < 300; i++) { a.g.fillStyle = `rgba(90,96,104,${r() * 0.05})`; a.g.fillRect(r() * W, r() * H, 1, 8 + r() * 30) }
  return { map: tex(a.c), normal: tex(n.c, false) }
})

/** 纸箱：牛皮纸底色，四周略深，正中一道透明胶带，侧面一张白色面单 */
export function makeCarton(seed = 1, label = true) {
  const S = 256, { c, g } = canvas(S), r = rng(seed)
  g.fillStyle = '#b98a57'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 1800; i++) { g.fillStyle = r() < 0.5 ? `rgba(120,80,40,${r() * 0.12})` : `rgba(230,200,150,${r() * 0.12})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1) }
  const q = g.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.75); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(70,40,10,0.22)'); g.fillStyle = q; g.fillRect(0, 0, S, S)
  g.fillStyle = 'rgba(240,220,170,0.35)'; g.fillRect(S * 0.42, 0, S * 0.16, S)
  if (label) { g.fillStyle = '#f2f0ea'; g.fillRect(S * 0.12, S * 0.6, S * 0.26, S * 0.2); g.fillStyle = '#2b2b2b'; for (let i = 0; i < 4; i++) g.fillRect(S * 0.14, S * (0.63 + i * 0.04), S * (0.12 + r() * 0.1), 2); for (let i = 0; i < 18; i++) g.fillRect(S * 0.27 + i * 2.4, S * 0.64, r() < 0.5 ? 1 : 2, S * 0.1) }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return t
}
export const cartonTex = once(() => [1, 2, 3, 4].map(s => makeCarton(s)))

/** 皮带面：深灰的橡胶，横向一道道白线（每 0.5 m 一道） */
export const beltTex = once(() => {
  const W = 128, H = 256, { c, g } = canvas(W, H), r = rng(7)
  g.fillStyle = '#2a2e31'; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() < 0.5 ? `rgba(70,76,80,${r() * 0.4})` : `rgba(10,12,14,${r() * 0.4})`; g.fillRect(r() * W, r() * H, 1, 1 + r() * 2) }
  g.fillStyle = '#e8e6df'; g.fillRect(0, H / 2 - 4, W, 8)
  return tex(c)
})
/** 花纹皮带：人字形的凸棱 */
export const ribTex = once(() => {
  const W = 128, H = 128, { c, g } = canvas(W, H)
  g.fillStyle = '#262a2d'; g.fillRect(0, 0, W, H); g.strokeStyle = '#4a5054'; g.lineWidth = 7
  for (let y = -H; y < H * 2; y += 32) { g.beginPath(); g.moveTo(0, y + 26); g.lineTo(W / 2, y); g.lineTo(W, y + 26); g.stroke() }
  return tex(c)
})
/** 衬板：不锈钢拉丝、橡胶（黑色带细小凸点）、毛毡（灰色绒面） */
export const linerTex = once(() => {
  const S = 256, r = rng(11)
  const rub = canvas(S); rub.g.fillStyle = '#1d2022'; rub.g.fillRect(0, 0, S, S)
  for (let y = 8; y < S; y += 16) for (let x = 8 + (y / 16 % 2) * 8; x < S; x += 16) { rub.g.fillStyle = '#34383b'; rub.g.beginPath(); rub.g.arc(x, y, 3.2, 0, 6.3); rub.g.fill() }
  const felt = canvas(S); felt.g.fillStyle = '#7d8086'; felt.g.fillRect(0, 0, S, S)
  for (let i = 0; i < 16000; i++) { felt.g.fillStyle = r() < 0.5 ? `rgba(160,163,168,${r() * 0.35})` : `rgba(60,62,66,${r() * 0.35})`; felt.g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2) }
  return { rubber: tex(rub.c), felt: tex(felt.c) }
})

/** 牌子上的字：底色 bg、字色 fg，一行或几行居中 */
export function makeSign(lines: string[], bg: string, fg: string, w = 512, h = 160, weight = 700) {
  const { c, g } = canvas(w, h)
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  const fs = Math.min(h / lines.length * 0.62, w / Math.max(...lines.map(l => l.length)) * 1.05)
  g.font = `${weight} ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`
  lines.forEach((l, i) => g.fillText(l, w / 2, h * (i + 0.5) / lines.length + fs * 0.04))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
const signs = new Map<string, THREE.Texture>()
/** 同样的牌子只画一次 */
export function sign(lines: string[], bg: string, fg: string, w = 512, h = 160, weight = 700) {
  const k = `${lines.join('|')}:${bg}:${fg}:${w}:${h}:${weight}`
  let t = signs.get(k); if (!t) { t = makeSign(lines, bg, fg, w, h, weight); signs.set(k, t) }
  return t
}

/** 地面上的刻度带：每 1 m 一道短线、每 4 m 一道长线（第 3 课的地标用） */
export const hazardTex = once(() => {
  const S = 128, { c, g } = canvas(S)
  g.fillStyle = '#e2b52b'; g.fillRect(0, 0, S, S); g.fillStyle = '#1c1d1f'
  for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + S, S); g.lineTo(i * 64 + S, S); g.fill() }
  return tex(c)
})
