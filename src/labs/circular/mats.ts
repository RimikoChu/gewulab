// 圆周运动实验室用到的程序贴图和拼模型的小函数：沥青、草地、砂石、路肩、护栏、看台座椅、文字牌。不用下载素材。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Part } from '@/lab-kit'

export type V3 = [number, number, number]
export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export const FONT = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! } }
export function tex(c: HTMLCanvasElement, wrap = false) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const cache = new Map<string, THREE.Texture>()
export const once = (key: string, f: () => THREE.Texture) => { let t = cache.get(key); if (!t) { t = f(); cache.set(key, t) } return t }
export const rep = (t: THREE.Texture, rx: number, ry: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); c.needsUpdate = true; return c }

/** 按底面放的方块、立着的圆柱 */
export const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
export const cyl = (x: number, y0: number, z: number, r: number, h: number, c: string, rot?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [r, h, 0], c, cyl: true, r: rot })
/** 两点之间的一根方杆 */
export function beam(a: V3, b: V3, t: number, c: string): Part {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length()
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
  return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [t, len, t], c, r: [e.x, e.y, e.z] }
}
/** 整个模型刷一种顶点色，去掉索引和贴图坐标（方便合并） */
export function tint(g: THREE.BufferGeometry, color: string) {
  const n = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), k = n.attributes.position.count, a = new Float32Array(k * 3)
  for (let i = 0; i < k; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3))
  for (const key of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(key)) n.deleteAttribute(key)
  return n
}
export const fuse = (list: THREE.BufferGeometry[]) => mergeGeometries(list)

const speck = (g: CanvasRenderingContext2D, S: number, r: () => number, n: number, cols: string[], a0: number, a1: number, max = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${cols[Math.floor(r() * cols.length)]},${a0 + r() * a1})`; g.fillRect(r() * S, r() * S, 1 + r() * max, 1 + r() * max) } }
/** 沥青：深灰底上细碎的石子；wet 时更深 */
export function makeAsphalt(plain = false) {
  return once(`asphalt${plain}`, () => {
    const S = 512, { c, g } = canvas(S), r = rng(11)
    g.fillStyle = '#3a3c40'; g.fillRect(0, 0, S, S)
    speck(g, S, r, 26000, ['20,20,22', '90,92,96', '120,120,118'], 0.08, 0.2)
    // 走线上磨出来的深色胶痕：两道很淡的竖带
    if (!plain) for (const x of [S * 0.3, S * 0.62]) { const q = g.createLinearGradient(x - 60, 0, x + 60, 0); q.addColorStop(0, 'rgba(10,10,12,0)'); q.addColorStop(0.5, 'rgba(10,10,12,0.22)'); q.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = q; g.fillRect(x - 60, 0, 120, S) }
    return tex(c, true)
  })
}
/** 草地 */
export function makeGrass() {
  return once('grass', () => {
    const S = 512, { c, g } = canvas(S), r = rng(5)
    g.fillStyle = '#58803f'; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 220; i++) {
      const x = r() * S, y = r() * S, rad = 18 + r() * 60, col = r() < 0.5 ? '120,160,80' : '50,90,50'
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); q.addColorStop(0, `rgba(${col},0.4)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2) }
    }
    g.fillStyle = 'rgba(255,255,210,0.09)'; g.fillRect(0, 0, S / 4, S); g.fillRect(S / 2, 0, S / 4, S); g.fillStyle = 'rgba(0,30,0,0.08)'; g.fillRect(S / 4, 0, S / 4, S); g.fillRect(S * 3 / 4, 0, S / 4, S)
    for (let i = 0; i < 24000; i++) { const x = r() * S, y = r() * S, l = 2 + r() * 4; g.strokeStyle = r() < 0.5 ? `rgba(150,190,100,${0.2 + r() * 0.3})` : `rgba(35,70,35,${0.2 + r() * 0.3})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y - l); g.stroke() }
    return tex(c, true)
  })
}
/** 大片草地上的明暗斑 */
export function makeBlotch() {
  return once('blotch', () => {
    const S = 512, { c, g } = canvas(S), r = rng(41)
    for (let i = 0; i < 46; i++) {
      const x = r() * S, y = r() * S, rad = 40 + r() * 110, col = r() < 0.55 ? '20,50,20' : '225,235,150', al = 0.1 + r() * 0.14
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2) }
    }
    return tex(c, true)
  })
}
/** 砂石缓冲区：米黄色的碎石 */
export function makeGravel() {
  return once('gravel', () => {
    const S = 256, { c, g } = canvas(S), r = rng(9)
    g.fillStyle = '#b9a988'; g.fillRect(0, 0, S, S)
    speck(g, S, r, 9000, ['90,75,50', '240,230,205', '150,135,105'], 0.15, 0.3, 3)
    return tex(c, true)
  })
}
/** 道砟：灰色碎石 */
export function makeBallast() {
  return once('ballast', () => {
    const S = 256, { c, g } = canvas(S), r = rng(19)
    g.fillStyle = '#77736c'; g.fillRect(0, 0, S, S)
    speck(g, S, r, 9000, ['50,48,45', '170,165,155', '110,105,98'], 0.2, 0.35, 4)
    return tex(c, true)
  })
}
/** 路肩：红白相间，沿路的方向一格红一格白 */
export function makeKerb() {
  return once('kerb', () => {
    const { c, g } = canvas(32, 128)
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 32, 128); g.fillStyle = '#c4322a'; g.fillRect(0, 0, 32, 64)
    for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, 32, 2) }
    return tex(c, true)
  })
}
/** 波形护栏：两道鼓起来的波，横着的明暗 */
export function makeArmco() {
  return once('armco', () => {
    const { c, g } = canvas(64, 64)
    const q = g.createLinearGradient(0, 0, 0, 64)
    for (const [t, v] of [[0, 120], [0.12, 205], [0.25, 150], [0.38, 95], [0.5, 120], [0.62, 205], [0.75, 150], [0.88, 95], [1, 120]] as [number, number][]) q.addColorStop(t, `rgb(${v},${v + 2},${v + 5})`)
    g.fillStyle = q; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(40,40,40,0.5)'; g.fillRect(0, 0, 1.5, 64)
    return tex(c, true)
  })
}
/** 防护网：透明底上的斜格铁丝网 */
export function makeFence() {
  return once('fence', () => {
    const S = 128, { c, g } = canvas(S)
    g.clearRect(0, 0, S, S); g.strokeStyle = 'rgba(205,210,215,0.85)'; g.lineWidth = 2
    for (let i = -S; i < S * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); g.beginPath(); g.moveTo(i, S); g.lineTo(i + S, 0); g.stroke() }
    return tex(c, true)
  })
}
/** 看台座椅：一排排的椅背，零星坐着人 */
export function makeSeats(color: string) {
  return once(`seats${color}`, () => {
    const { c, g } = canvas(256, 64), r = rng(color.length * 7 + 3)
    g.fillStyle = '#6d6f72'; g.fillRect(0, 0, 256, 64)
    for (let i = 0; i < 16; i++) { g.fillStyle = color; g.fillRect(i * 16 + 2, 14, 12, 40); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(i * 16 + 2, 46, 12, 8); if (r() < 0.35) { g.fillStyle = ['#e8d9c0', '#2f4f6a', '#c8372d', '#f2f2f2', '#3d3d3d'][Math.floor(r() * 5)]; g.fillRect(i * 16 + 4, 4, 8, 22); g.fillStyle = '#d9b08c'; g.beginPath(); g.arc(i * 16 + 8, 4, 4, 0, 7); g.fill() } }
    return tex(c, true)
  })
}
/** 玻璃幕墙：深色玻璃和窗框 */
export function makeGlazing() {
  return once('glazing', () => {
    const { c, g } = canvas(128, 128)
    const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#5f86a0'); q.addColorStop(1, '#1e3442'); g.fillStyle = q; g.fillRect(0, 0, 128, 128)
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.moveTo(20, 0); g.lineTo(60, 0); g.lineTo(20, 128); g.lineTo(-20, 128); g.fill()
    g.fillStyle = '#d5d8da'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 0, 5, 128)
    return tex(c, true)
  })
}
/** 文字牌 */
export function makeSign(lines: string[], bg: string, fg: string, w = 512, h = 128) {
  return once(`sign${lines.join('|')}${bg}${fg}${w}x${h}`, () => {
    const { c, g } = canvas(w, h)
    g.fillStyle = bg; g.fillRect(0, 0, w, h)
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
    const size = Math.min(h / lines.length * 0.62, w / Math.max(...lines.map(l => l.length)) * 0.9)
    g.font = `700 ${size}px ${FONT}`
    lines.forEach((l, i) => g.fillText(l, w / 2, h * (i + 0.5) / lines.length + size * 0.04))
    return tex(c)
  })
}
/** 车门上的号码：白色圆底、黑字 */
export function makeNumber(n: string) {
  return once(`num${n}`, () => {
    const { c, g } = canvas(128)
    g.clearRect(0, 0, 128, 128); g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill()
    g.fillStyle = '#15171a'; g.font = '800 78px Geist, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 68)
    return tex(c)
  })
}
/** 起跑线的黑白格 */
export function makeChecker() {
  return once('checker', () => { const { c, g } = canvas(64); g.fillStyle = '#f2f0e8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#17181a'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); return tex(c, true) })
}
/** 红白相间的标尺（向心力演示器的测力套筒）：n 格 */
export function makeGrid(n: number) {
  return once(`grid${n}`, () => { const { c, g } = canvas(32, 32 * n); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#f1eee4' : '#c8322b'; g.fillRect(0, i * 32, 32, 32); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, i * 32, 32, 1.5) } return tex(c) })
}
/** 混凝土挡墙：一块块预制板的拼缝、板上的对拉螺栓孔、往下淌的水渍 */
export function makePanels() {
  return once('panels', () => {
    const { c, g } = canvas(256, 256), r = rng(23)
    g.fillStyle = '#e4e2da'; g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 40; i++) { const x = r() * 256, w = 3 + r() * 10, q = g.createLinearGradient(0, 0, 60 + r() * 120, 0); q.addColorStop(0, 'rgba(70,66,58,0.18)'); q.addColorStop(1, 'rgba(70,66,58,0)'); g.fillStyle = q; g.save(); g.translate(256, x); g.scale(-1, 1); g.fillRect(0, 0, 200, w); g.restore() }
    g.fillStyle = 'rgba(40,38,34,0.55)'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 126, 256, 3)
    g.fillStyle = 'rgba(40,38,34,0.4)'; for (const u of [0.25, 0.5, 0.75]) g.fillRect(u * 256, 0, 2, 256)
    g.fillStyle = 'rgba(30,28,25,0.6)'; for (const y of [32, 96, 160, 224]) for (const x of [32, 96, 160, 224]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill() }
    return tex(c, true)
  })
}
