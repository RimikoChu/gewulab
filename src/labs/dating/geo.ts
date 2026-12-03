// 峡谷的形状：岩层怎样叠、岩脉和断层在哪里、岩壁被冲刷成什么样子。都是纯计算，长度按米。
// 岩层的规则和 rock.ts 里着色器的规则是同一套：断层右边（东盘）的岩石沿断层面向右下方滑了一段。
import * as THREE from 'three'
import { FAULT_DROP, TOP } from './physics'

export type V3 = [number, number, number]
/** 峡谷按 40 m 画成 1 个单位 */
export const S = 1 / 40
export const COT = 0.577, XC = 250          // 断层面的倾斜；断层和岩脉在 250 m 高处相交
export const DYKE_W = 8, DYKE_LEAN = 0.05, ASH_T = 7

export const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
const fr = (x: number) => x - Math.floor(x)
const h2 = (x: number, y: number) => { let a = fr(x * 0.1031), b = fr(y * 0.103); const d = a * (b + 33.33) + b * (a + 33.33); a += d; b += d; return fr((a + b) * a * 43.7 + b) }
/** 平滑的噪声，0–1 */
export function vn(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v }
export const fbm = (x: number, y: number, o = 4) => { let s = 0, a = 0.5, n = 0; for (let k = 0; k < o; k++) { s += a * vn(x, y); n += a; a *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1 } return s / n }
export const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 山沟：一条条窄的槽，0–1 */
const gully = (x: number, y: number) => { const v = 1 - Math.abs(2 * vn(x, y) - 1); return v * v * v }

/** 层面轻微的起伏；不整合面起伏大一些 */
export const wav = (x: number) => 3 * Math.sin(x * 0.011 + 1) + 2 * Math.sin(x * 0.023)
export const uncon = (x: number) => 100 + 9 * Math.sin(x * 0.013 + 0.6) + 6 * Math.sin(x * 0.031 + 2)
/** 断层面在高度 y 处的 x */
export const faultX = (y: number) => -COT * (y - XC)

export type Rock = 'base' | 'l1' | 'ashA' | 'l2' | 'l3' | 'l4' | 'ashB' | 'l5' | 'dyke' | 'fault'
/** 岩壁上一点（x、高度 y）是什么岩石；o 是它滑动以前的高度 */
export function rockAt(x: number, y: number): { r: Rock; o: number } {
  if (y > 420 + wav(x) * 0.5) { const o = y; return { r: o > 540 + wav(x + 300) ? 'l5' : o > 480 && o < 480 + ASH_T ? 'ashB' : 'l4', o } }
  const d = x - faultX(y)
  if (Math.abs(d) < 8) return { r: 'fault', o: y }
  let ox = x, o = y
  if (d > 0) { ox = x - COT * FAULT_DROP; o = y + FAULT_DROP }
  if (Math.abs(ox - DYKE_LEAN * (o - XC)) < DYKE_W) return { r: 'dyke', o }
  if (o < uncon(ox)) return { r: 'base', o }
  const b = o - wav(ox)
  return { r: b < 220 ? 'l1' : b < 220 + ASH_T ? 'ashA' : b < 330 ? 'l2' : 'l3', o }
}
/** 往上每 1 m，坡面往后退多少米：硬的岩层成陡崖，软的成缓坡 */
function slope({ r, o }: { r: Rock; o: number }, n: number) {
  switch (r) {
    case 'base': return 0.3 + 0.45 * n
    case 'l1': return fr(o / 24) < 0.36 ? 0.1 : 0.95
    case 'ashA': return 1.5
    case 'l2': return (o > 262 && o < 268) || (o > 300 && o < 305) ? 1.7 : 0.09
    case 'l3': return fr(o / 30 + 0.1) < 0.4 ? 0.12 : 1.05
    case 'l4': return (o > 452 && o < 456) || (o > 512 && o < 517) ? 1.8 : 0.08
    case 'ashB': return 1.6
    case 'l5': return fr(o / 17) < 0.4 ? 0.2 : 1.0
    case 'dyke': return 0.35
    default: return 0.7
  }
}
/** 岩壁的一列：从谷底到崖顶每个高度的 z（往后为负） */
export function column(x: number, NV: number, out: Float32Array, cov: Float32Array) {
  const dy = TOP / NV, sc = [0, 0, 0]
  let z = 0, s = 0.4
  const big = gully(x / 330 + 3.3, 0.5), wide = 190 * (fbm(x / 460 + 1.7, 2.2, 2) - 0.5)
  for (let j = 0; j <= NV; j++) {
    const y = j * dy, R = rockAt(x, y), k = slope(R, vn(x / 40, y / 26)); s += (k - s) * 0.75
    if (j) z -= s * dy
    const up = y / TOP, dk = R.r === 'dyke' ? 7 : R.r === 'fault' ? -9 : R.r === 'ashA' || R.r === 'ashB' ? -2 : 0
    sc[0] = -(130 * gully(x / 330 + 3.3 + 0.16 * vn(y / 190, 4), 0.5 + y / 2600) + 40 * big) * (0.2 + 0.8 * up) + wide
    sc[1] = -62 * gully(x / 118 + 0.14 * vn(y / 60, 8), 7 + y / 600) * (0.35 + 0.65 * up) + 26 * (fbm(x / 64, y / 80, 3) - 0.5)
    sc[2] = (s < 0.4 ? 6 * (vn(x / 12, y / 30) - 0.5) + 3 * (vn(x / 4.6, y / 22) - 0.5) : 2.4 * (vn(x / 9, y / 9) - 0.5)) + dk
    out[j] = z + sc[0] + sc[1] + sc[2]; cov[j] = sm(0.35, 0.85, s)
  }
}

/** 崖顶的边沿：山沟的沟头低一些，边线不是一条直线 */
export const rimY = (x: number) => TOP - 46 * gully(x / 330 + 3.36, 0.73) - 26 * gully(x / 118 + 0.05, 7.8) - 12 * fbm(x / 40, 3, 3)
export interface Wall { geo: THREE.BufferGeometry; x0: number; x1: number; nx: number; nv: number; z: Float32Array; rim: Float32Array }
/** 一段岩壁的网格：x 从 x0 到 x1（m）。位置按画面单位，flat 里是没有被切开时的平面 */
export function* makeWall(x0: number, x1: number, step: number, nv: number): Generator<void, Wall> {
  const nx = Math.round((x1 - x0) / step), W = nx + 1, H = nv + 1
  const pos = new Float32Array(W * H * 3), cov = new Float32Array(W * H), full = new Float32Array(W * H), z = new Float32Array(W * H), rim = new Float32Array(W), zc = new Float32Array(H), cc = new Float32Array(H)
  for (let i = 0; i < W; i++) {
    const x = x0 + i * step, hy = rimY(x); column(x, nv, zc, cc); const jr = Math.floor(hy / TOP * nv); rim[i] = zc[jr]; for (let j = jr + 1; j <= nv; j++) zc[j] = zc[jr]
    for (let j = 0; j < H; j++) { const q = j * W + i; z[q] = zc[j]; cov[q] = cc[j]; pos[q * 3] = x * S; full[q] = j * TOP / nv * S; pos[q * 3 + 1] = Math.min(hy * S, full[q]); pos[q * 3 + 2] = zc[j] * S }
    if (i % 2) yield
  }
  const nor = new Float32Array(W * H * 3), dy = TOP / nv
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const q = j * W + i, l = i ? q - 1 : q, r = i < nx ? q + 1 : q, b = j ? q - W : q, t = j < nv ? q + W : q
      const zx = (z[r] - z[l]) / ((r - l) * step), zy = (z[t] - z[b]) / ((t - b) / W * dy), m = Math.hypot(zx, zy, 1)
      nor[q * 3] = -zx / m; nor[q * 3 + 1] = -zy / m; nor[q * 3 + 2] = 1 / m
    }
    if (j % 4 === 0) yield
  }
  const idx = new Uint32Array(nx * nv * 6); let k = 0
  for (let j = 0; j < nv; j++) { for (let i = 0; i < nx; i++) { const a = j * W + i; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + W; idx[k++] = a + 1; idx[k++] = a + W + 1; idx[k++] = a + W } if (j % 20 === 0) yield }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aCov', new THREE.BufferAttribute(cov, 1)); geo.setAttribute('aFull', new THREE.BufferAttribute(full, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1))
  geo.computeBoundingSphere()
  return { geo, x0, x1, nx, nv, z, rim }
}
/** 岩壁表面上一点的 z（画面单位）：给标签、连线、牌子定位用 */
const one = new Map<number, Float32Array>()
export function wallZ(x: number, y: number) {
  const k = Math.round(x / 4) * 4; let c = one.get(k)
  if (!c) { c = new Float32Array(241); column(k, 240, c, new Float32Array(241)); one.set(k, c) }
  return c[Math.round(Math.min(TOP, Math.max(0, y)) / 2.5)] * S
}
/** 岩壁上一点（m）在画面里的坐标，out 是往外浮出多少 */
export const onWall = (x: number, y: number, out = 0.15): V3 => [x * S, y * S, wallZ(x, y) + out]

/** 河岸和河床：x、z 按画面单位，返回高度。岩壁脚在 z ≈ 0，河在 3.2 到 8.6 之间，再往前是南岸 */
export function bankY(x: number, z: number) {
  const m = 0.5 * Math.sin(x * 0.16) + 0.3 * Math.sin(x * 0.37 + 1), a = z - m
  const n = fbm(x * 0.6, z * 0.6, 5) - 0.5, talus = 0.75 * sm(2.2, -1.2, a) * (0.3 + 1.2 * fbm(x * 0.6 + 5, 2, 4))
  const river = sm(2.6, 4.2, a) * sm(9.6, 8, a)
  return 0.34 + talus + n * 0.5 * (1 - river) - river * 0.95 + sm(9, 15, a) * 0.25 + sm(16, 34, a) * 1.2 * fbm(x * 0.12, z * 0.12, 3)
}
export const WATER = 0.1
