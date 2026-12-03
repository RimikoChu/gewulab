// 沙盘的布局：河流、地形高度、各处的位置。只管“东西在哪里、地面多高”，不画任何东西。
// 沙盘放大建：场景里 6 个单位是沙盘上的 1 m，也就是实地的 10 km。沿江从西往东，x 由千米数换算；北在 −z，上游在西。
// 竖直方向放大了约十倍，山才看得出高低；海拔 900 m 的山在场景里高约 5.3。
import { KM, type PlotKey } from './physics'

export const X = (km: number) => km * 0.6 - 30
export const kmAt = (x: number) => (x + 30) / 0.6
export const alt = (m: number) => 0.16 + m * 0.0057
/** 沙盘的边界 */
export const TB = { x0: -36, x1: 38, z0: -13, z1: 13, bottom: -1.7, floor: -6.4 }

// ---------- 噪声 ----------
const hash = (i: number, j: number) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
}
export const fbm = (x: number, y: number, o = 4) => { let s = 0, a = 0.5, k = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); k += a; a *= 0.5; const t = x * 1.62 + y * 1.18 + 17; y = -x * 1.18 + y * 1.62 + 5; x = t } return s / k }
const ridge = (x: number, y: number) => { let s = 0, a = 0.55, w = 1; for (let i = 0; i < 4; i++) { let n = 1 - Math.abs(2 * noise(x, y) - 1); n *= n * w; w = Math.min(1, n * 1.8); s += a * n; a *= 0.5; const t = x * 1.7 + y * 1.1 + 9; y = -x * 1.1 + y * 1.7 + 3; x = t } return s }
export const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 一串控制点之间平滑地插值 */
const curve = (pts: [number, number][]) => (x: number) => {
  if (x <= pts[0][0]) return pts[0][1]
  const n = pts.length; if (x >= pts[n - 1][0]) return pts[n - 1][1]
  let i = 0; while (x > pts[i + 1][0]) i++
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = (x - x0) / h
  const m0 = i ? (y1 - pts[i - 1][1]) / (x1 - pts[i - 1][0]) : (y1 - y0) / h, m1 = i < n - 2 ? (pts[i + 2][1] - y0) / (pts[i + 2][0] - x0) : (y1 - y0) / h
  const t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1
}

// ---------- 江 ----------
export const riverZ = curve([[-36, -1.2], [-30, 0], [-24, 1.3], [-18, 0.7], [-11, -1.0], [-4, 0.3], [4, 2.3], [11, 3.0], [18, 4.5], [24, 4.2], [30, 2.6], [38, 2.2]])
export const riverW = curve([[-36, 0.5], [-30, 0.24], [-20, 0.32], [-6, 0.42], [8, 0.58], [20, 0.82], [28, 1.15], [31, 1.9], [38, 2.4]])
/** 江边平地（河谷底）的高度 */
export const floorY = curve([[-36, 0.95], [-30, 0.9], [-18, 0.66], [-6, 0.46], [6, 0.28], [18, 0.2], [30, 0.16], [38, 0.16]])
/** 江面的高度，比岸低一点 */
export const waterY = (x: number) => floorY(x) - 0.13 - 0.03 * ss(10, 30, x)

// ---------- 几条路、摆工厂的位置 ----------
/** 南岸的沿江公路 */
export const roadZ = (x: number) => riverZ(x) + riverW(x) + 0.46
/** 沿江摆工厂的地方：公路南侧的一条平地 */
export const siteZ = (x: number) => roadZ(x) + 1.95
/** 高速公路：工厂带的南边 */
export const hwZ = (x: number) => roadZ(x) + 4.35
/** 把工厂放在 km 处时，模型的中心 x：太靠两头的往里收一点，免得伸进坝里或海里 */
export const siteX = (km: number) => X(Math.min(95, Math.max(6.5, km)))

export const CITY = { x: X(KM.city), z: -2.3 }
export const COUNTY = { x: X(KM.county), z: 8.2 }
export const PARK = { x: 27, z: -8.2, w: 8.6, d: 7.2 }
export const COAL = { x: X(KM.coal), z: -3.2 }
export const IRON = { x: X(KM.iron), z: -5 }
export const DAMX = X(KM.dam)
export const AIR = { x: 12.4, z: -10.2 }
/** 码头前沿的 x，和南北两头的 z */
export const QUAY = { x: 31.6, z0: 5.4, z1: 12.2 }
export const coastX = (z: number) => z > 4.6 ? QUAY.x : 31.9 + 0.5 * Math.sin(z * 0.55 + 1) + 0.35 * Math.sin(z * 1.3)

/** 第 1 课的四块地：中心、半宽、半深 */
export const PLOT_AT: Record<PlotKey, { x: number; z: number; hw: number; hd: number }> = {
  plain: { x: 25.5, z: 9.4, hw: 2.9, hd: 2.1 },
  terrace: { x: 3.2, z: 7.6, hw: 2.7, hd: 1.9 },
  hill: { x: -11.6, z: -6.6, hw: 2.6, hd: 2.2 },
  steep: { x: -24.1, z: -5.2, hw: 2.4, hd: 2.3 },
}

// ---------- 地面的高度 ----------
const ampN = curve([[-36, 5.2], [-21, 5.6], [-12, 3.2], [-5, 2.5], [2, 1.7], [8, 0.8], [12, 0], [38, 0]])
const ampS = curve([[-36, 4.6], [-26, 3.6], [-15, 2.2], [-6, 1.5], [3, 0.7], [9, 0], [38, 0]])
const valN = curve([[-36, 0.6], [-30, 0.28], [-24, 1.0], [-18, 2.2], [-11, 2.0], [-5, 2.4], [3, 3.6], [10, 8], [14, 40], [38, 40]])
const valS = curve([[-36, 0.6], [-30.6, 0.28], [-28.4, 4.2], [-18, 5.2], [-6, 5.4], [3, 6.2], [10, 12], [14, 40], [38, 40]])
interface Pad { x: number; z: number; rx: number; rz: number; y: number; soft: number }
const PADS: Pad[] = [
  { x: COAL.x, z: COAL.z, rx: 2.0, rz: 1.6, y: 0.74, soft: 1.0 },
  { x: COUNTY.x, z: COUNTY.z + 0.2, rx: 3.6, rz: 2.4, y: 0.68, soft: 1.6 },
  { x: AIR.x, z: AIR.z + 1.2, rx: 4.6, rz: 2.8, y: 0.24, soft: 1.4 },
  { x: PLOT_AT.terrace.x, z: PLOT_AT.terrace.z, rx: 3.4, rz: 2.1, y: alt(50), soft: 1.0 },
]
/** 一块斜坡：中心高 y，往北每单位升高 k */
const SLOPES = [
  { ...PLOT_AT.hill, y: alt(300), k: 0.3 },
  { ...PLOT_AT.steep, y: alt(900) - 1.6, k: 0.86 },
]
export function ground(x: number, z: number): number {
  const rz = riverZ(x), rw = riverW(x), F = floorY(x), south = z > rz
  const d = Math.abs(z - rz) - rw - (south ? valS(x) : valN(x)), A = south ? ampS(x) : ampN(x)
  let h = F
  if (d > 0 && A > 0.001) {
    const t = ss(0, south ? 5.5 : 4.6, d), r = ridge(x * 0.17 + 3.1, z * 0.17 + 8.3), n = fbm(x * 0.5, z * 0.5)
    h += A * t * (0.32 + 0.95 * r + 0.16 * n)
  }
  // 峡口：坝两头的山壁又陡又高，把坝夹住
  if (x < -27.4) {
    const g = ss(-27.4, -29.6, x) * ss(0, 0.5, Math.abs(z - rz) - rw + 0.1), wall = F + 3.9 * ss(0.05, 2.3, Math.abs(z - rz) - rw + 0.1) + 0.5 * fbm(x * 0.8, z * 0.8)
    if (wall > h) h += (wall - h) * g
  }
  for (const s of SLOPES) {
    const dx = Math.max(0, Math.abs(x - s.x) - s.hw - 0.3) / 2.4, dz = Math.max(0, Math.abs(z - s.z) - s.hd - 0.2) / 2.0, k = ss(1, 0, Math.hypot(dx, dz))
    if (k > 0) h += (s.y + (s.z - z) * s.k + 0.05 * (fbm(x, z) - 0.5) - h) * k
  }
  for (const p of PADS) {
    const e = Math.hypot(Math.max(0, Math.abs(x - p.x) - p.rx), Math.max(0, Math.abs(z - p.z) - p.rz)) / p.soft, k = ss(1, 0, e)
    if (k > 0) h += (p.y - h) * k
  }
  // 露天铁矿：一圈圈往下的台阶
  const ir = Math.hypot((x - IRON.x) / 1.25, z - IRON.z) * (1 + 0.06 * Math.sin(Math.atan2(z - IRON.z, x - IRON.x) * 3 + 1))
  if (ir < 3.4) {
    const rim = 1.25, kk = ss(3.4, 2.5, ir); h += (rim - h) * kk
    if (ir < 2.3) { const q = (2.3 - ir) / 0.42, st = Math.min(4, Math.floor(q)), fr = q - Math.floor(q); h = rim - 0.27 * (Math.min(st, 3.999) + (q < 4 ? ss(0, 0.45, fr) : 0)) }
  }
  // 江：岸边陡一点，江底平
  const b = Math.abs(z - rz)
  if (b < rw + 0.12) h += (waterY(x) - 0.42 - h) * ss(rw + 0.12, rw - 0.12, b)
  // 坝上游的水库把峡谷淹成宽水面：地形不动，水面抬高
  // 海
  const cx = coastX(z)
  if (x > cx - 0.25) { const deep = -0.75 - 0.4 * ss(cx, cx + 4, x), k = z > 4.6 && z < 12.6 ? ss(cx - 0.02, cx + 0.05, x) : ss(cx - 0.25, cx + 1.4, x); h += (deep - h) * k }
  return h
}
/** 这一点能不能长树：山坡上、不在各处工地和田里 */
export function forest(x: number, z: number) {
  const rz = riverZ(x), rw = riverW(x), south = z > rz
  const d = Math.abs(z - rz) - rw - (south ? valS(x) : valN(x)), A = south ? ampS(x) : ampN(x)
  if (d < 0.5 || A < 0.5) return 0
  for (const k of ['hill', 'steep', 'terrace'] as PlotKey[]) { const p = PLOT_AT[k]; if (Math.abs(x - p.x) < p.hw + 0.2 && Math.abs(z - p.z) < p.hd + 0.2) return 0 }
  for (const p of PADS) if (Math.abs(x - p.x) < p.rx + 0.5 && Math.abs(z - p.z) < p.rz + 0.5) return 0
  if (Math.hypot((x - IRON.x) / 1.25, z - IRON.z) < 3.5) return 0
  return ss(0.3, 0.55, fbm(x * 0.35 + 4, z * 0.35 - 7)) * ss(0.5, 1.5, d)
}

/** 第 2 课把农场放在离城 d km 处：从城市往西，过了江就沿着南岸走 */
export const farmX = (d: number) => CITY.x - d * 0.6
export const farmZ = (x: number) => { const k = ss(9.5, 2.5, x); return CITY.z * (1 - k) + siteZ(x) * k }
