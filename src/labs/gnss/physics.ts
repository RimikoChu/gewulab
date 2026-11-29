// 卫星定位实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/gnss.md 里：长度用 km、时间用 s（另注的除外），地球按半径 6371 km 的球。
// 地心直角坐标：原点在地心，z 指向北极，x 指向本初子午线和赤道的交点，y 指向东经 90°。

export type V2 = [number, number]
export type V3 = [number, number, number]

/** 光速（km/s） */
export const C = 299792.458
/** 地球半径（km） */
export const R = 6371
/** 恒星日：地球自转一周（s） */
export const SIDEREAL = 86164
/** 北斗三种轨道的离地高度和轨道半径（km），倾角（°） */
export const MEO_H = 21528, GEO_H = 35793
/** 轨道半径：中圆 27899 km，静止和倾斜同步 42164 km（= 6371 + 35793） */
export const MEO_R = R + MEO_H, GEO_R = R + GEO_H
export const INC = 55
/** 引力常量和地球质量的乘积（m³/s²），只在拓展的相对论一项里用 */
export const GM = 3.986e14

const rad = (d: number) => d * Math.PI / 180, deg = (r: number) => r * 180 / Math.PI

// ---------- 第 1 课：用时间量距离 ----------
/** 传播时间（s）→ 距离（km） */
export const range = (dt: number) => C * dt
/** 距离（km）→ 传播时间（s） */
export const travelTime = (d: number) => d / C
/** 卫星离地高度 h（km）、仰角 elev（°）时，手机到卫星的距离（km）：地心、手机、卫星的三角形，余弦定理 */
export function slantRange(h: number, elev: number) {
  const r = R + h, e = rad(elev)
  return -R * Math.sin(e) + Math.sqrt(r * r - (R * Math.cos(e)) ** 2)
}
/** 地心看手机和卫星张开的角（°）：侧视小图里卫星画在哪儿 */
export const centralAngle = (h: number, elev: number) => deg(Math.acos(R * Math.cos(rad(elev)) / (R + h))) - elev
/** 第 1 课的两颗卫星 */
export const SKY = { top: { name: '头顶', elev: 90 }, low: { name: '天边', elev: 0 } } as const
export type SkyKey = keyof typeof SKY
/** 手机的钟可以拨快的几档（s）：准的、1 μs、1 ms */
export const CLOCK_STEPS = [0, 1e-6, 1e-3] as const
/** 钟快了 bias 秒时，量出的距离（km） */
export const measured = (d: number, bias: number) => range(travelTime(d) + bias)

// ---------- 第 2 课：一个距离一个圆 ----------
/** 三座信标（平面坐标，km） */
export const BEACONS: V2[] = [[0, 0], [8, 0], [16, 8]]
export const BEACON_NAMES = ['A', 'B', 'C']
/** 手机的两处位置：先在 (4, 3)，再挪到 (10, 5) */
export const SPOTS: V2[] = [[4, 3], [10, 5]]
export const dist2 = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** 两个圆的交点（没有交点返回空） */
export function circle2(c1: V2, r1: number, c2: V2, r2: number): V2[] {
  const d = dist2(c1, c2)
  if (d < 1e-12 || d > r1 + r2 || d < Math.abs(r1 - r2)) return []
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a))
  const ux = (c2[0] - c1[0]) / d, uy = (c2[1] - c1[1]) / d, mx = c1[0] + a * ux, my = c1[1] + a * uy
  return [[mx - h * uy, my + h * ux], [mx + h * uy, my - h * ux]]
}
/** 两个圆的方程相减得到的直线 ax + by = c（公共弦所在的直线） */
export function chord(c1: V2, r1: number, c2: V2, r2: number) {
  return { a: 2 * (c2[0] - c1[0]), b: 2 * (c2[1] - c1[1]), c: r1 * r1 - r2 * r2 + c2[0] ** 2 + c2[1] ** 2 - c1[0] ** 2 - c1[1] ** 2 }
}
/** 三个距离定一个点：两两相减得两条直线，求交点 */
export function locate2d(b: V2[], d: number[]): V2 {
  const l1 = chord(b[0], d[0], b[1], d[1]), l2 = chord(b[0], d[0], b[2], d[2]), det = l1.a * l2.b - l1.b * l2.a
  return [(l1.c * l2.b - l1.b * l2.c) / det, (l1.a * l2.c - l1.c * l2.a) / det]
}
/** 三个带钟差的距离（伪距）解 x、y 和钟差 δ（km，换成时间要除以 c）：高斯–牛顿迭代 */
export function locate2dBias(b: V2[], rho: number[], guess: V2 = [4, 3.5]) {
  let x = guess[0], y = guess[1], d = 0
  for (let it = 0; it < 30; it++) {
    const J: number[][] = [], f: number[] = []
    for (let i = 0; i < 3; i++) { const r = dist2([x, y], b[i]); J.push([(x - b[i][0]) / r, (y - b[i][1]) / r, 1]); f.push(rho[i] - r - d) }
    const s = solve(J, f); x += s[0]; y += s[1]; d += s[2]
    if (Math.hypot(...s) < 1e-12) break
  }
  return { p: [x, y] as V2, bias: d }
}
/** 第 4 课试验场上手机的钟快了 1 μs */
export const FIELD_BIAS = 1e-6

// ---------- 第 3 课：三个球面交出一个点 ----------
/** 纬度、经度（°）、离地高度（km）→ 地心直角坐标（km） */
export function toXYZ(lat: number, lon: number, h = 0): V3 {
  const r = R + h, p = rad(lat), l = rad(lon)
  return [r * Math.cos(p) * Math.cos(l), r * Math.cos(p) * Math.sin(l), r * Math.sin(p)]
}
/** 地心直角坐标 → 纬度、经度（°）、离地高度（km）。地球当作球 */
export function toGeodetic([x, y, z]: V3) {
  const r = Math.hypot(x, y, z)
  return { lat: deg(Math.asin(z / r)), lon: deg(Math.atan2(y, x)), h: r - R, r }
}
export const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const norm3 = (a: V3) => Math.hypot(a[0], a[1], a[2])
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3) => mul(a, 1 / norm3(a))
/** 两点坐标的差（验算时逐项代入用） */
export const delta3 = (a: V3, b: V3) => sub(a, b)

/** 手机所在的地方：北纬 40°、东经 116°、海拔 50 m（示意的地点） */
export const HOME = { lat: 40, lon: 116, h: 0.05 }
export const PHONE = toXYZ(HOME.lat, HOME.lon, HOME.h)
/** 四颗卫星（示意位置）：星下点的纬度、经度，都在中圆轨道的高度上 */
export const SAT_SUB: [number, number][] = [[60, 116], [20, 80], [10, 150], [45, 170]]
export const SATS: V3[] = SAT_SUB.map(([la, lo]) => toXYZ(la, lo, MEO_H))
/** 手机到第 i 颗卫星的真实距离（km） */
export const satRange = (i: number) => dist3(PHONE, SATS[i])
/** 从手机看第 i 颗卫星的仰角（°） */
export function elevation(i: number, at: V3 = PHONE) {
  const up = unit(at), los = unit(sub(SATS[i], at))
  return deg(Math.asin(dot(up, los)))
}
/** 两个球面交出的圆：圆心、所在平面的法向、半径 */
export function sphere2(c1: V3, r1: number, c2: V3, r2: number) {
  const d = dist3(c1, c2), n = unit(sub(c2, c1)), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
  return { center: add(c1, mul(n, a)), normal: n, radius: Math.sqrt(Math.max(0, r1 * r1 - a * a)) }
}
/** 三个球面的两个交点（离地心近的在前） */
export function sphere3(s: V3[], r: number[]): V3[] {
  const ex = unit(sub(s[1], s[0])), i = dot(ex, sub(s[2], s[0])), ey = unit(sub(sub(s[2], s[0]), mul(ex, i))), ez = cross(ex, ey)
  const d = dist3(s[1], s[0]), j = dot(ey, sub(s[2], s[0]))
  const x = (r[0] ** 2 - r[1] ** 2 + d * d) / (2 * d), y = (r[0] ** 2 - r[2] ** 2 + i * i + j * j) / (2 * j) - (i / j) * x
  const z = Math.sqrt(Math.max(0, r[0] ** 2 - x * x - y * y))
  const base = add(s[0], add(mul(ex, x), mul(ey, y)))
  const pts = [add(base, mul(ez, z)), add(base, mul(ez, -z))]
  return pts.sort((a, b) => norm3(a) - norm3(b))
}

// ---------- 第 4 课：手机的钟不准 ----------
/** 太空里手机的钟快了 0.1 ms */
export const SPACE_BIAS = 1e-4
/** 带钟差的距离（伪距） */
export const pseudo = (i: number, bias = SPACE_BIAS) => satRange(i) + range(bias)
/** 四颗（或更多）卫星的伪距解 x、y、z 和钟差（km）：高斯–牛顿迭代，从地心出发 */
export function locate4(s: V3[], rho: number[]) {
  let p: V3 = [0, 0, 0], b = 0
  for (let it = 0; it < 40; it++) {
    const J: number[][] = [], f: number[] = []
    s.forEach((si, k) => { const r = dist3(p, si), u = mul(sub(p, si), 1 / r); J.push([u[0], u[1], u[2], 1]); f.push(rho[k] - r - b) })
    // 正规方程 JᵀJ Δ = Jᵀf（四颗星时就是直接解）
    const JT = J[0].map((_, c) => J.map(row => row[c]))
    const A = JT.map(row => JT.map(col => row.reduce((acc, v, k) => acc + v * col[k], 0))), g = JT.map(row => row.reduce((acc, v, k) => acc + v * f[k], 0))
    const dx = solve(A, g); p = add(p, [dx[0], dx[1], dx[2]]); b += dx[3]
    if (Math.hypot(...dx) < 1e-9) break
  }
  return { p, bias: b }
}
/** 只用前三颗星、拿伪距当真距离去解：在地面附近的那个交点 */
export const threeSatFix = (bias = SPACE_BIAS) => sphere3(SATS.slice(0, 3), [0, 1, 2].map(i => pseudo(i, bias)))[0]
/** 加上第四颗星的过程中，假定钟差是 guess（s）时，前三颗星的球面交在哪儿：guess 从 0 到真钟差，交点从地下升到手机 */
export const shrinkFix = (guess: number) => sphere3(SATS.slice(0, 3), [0, 1, 2].map(i => pseudo(i) - range(guess)))[0]
/** 一点在手机处的“东、北、天”局部坐标（km） */
export function toENU(p: V3, at: V3 = PHONE) {
  const g = toGeodetic(at), la = rad(g.lat), lo = rad(g.lon)
  const e: V3 = [-Math.sin(lo), Math.cos(lo), 0], n: V3 = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)], u: V3 = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]
  const d = sub(p, at)
  return { e: dot(d, e), n: dot(d, n), u: dot(d, u) }
}

/**
 * 手机脚下的竖直剖面（第 4 课的放大图）：横轴沿“只用三颗星解出的点”偏开的水平方向，纵轴朝天，单位 km，手机在原点。
 * guess 是假定的钟差（s）：返回前三颗星的球面交点，以及四个球面在剖面上的切线（过 p、法向 n）。第 4 颗星的球面按 guess 收缩，没对准时不过交点。
 */
export function section(guess: number) {
  const base = toENU(threeSatFix()), hl = Math.hypot(base.e, base.n), ue = base.e / hl, un = base.n / hl
  const to2 = (v: { e: number; n: number; u: number }): V2 => [v.e * ue + v.n * un, v.u]
  const f = shrinkFix(guess), fp = to2(toENU(f))
  const lines = SATS.map((s, i) => {
    const los = unit(sub(s, f)), d = to2(toENU(add(PHONE, los))), l = Math.hypot(d[0], d[1]) || 1, nrm: V2 = [d[0] / l, d[1] / l]
    const off = i < 3 ? 0 : dist3(f, s) - (pseudo(i) - range(guess))   // 第 4 个球面离交点还差多远
    return { p: [fp[0] + nrm[0] * off, fp[1] + nrm[1] * off] as V2, n: nrm }
  })
  return { p: fp, lines, depth: norm3(f) - R - HOME.h }
}

// ---------- 第 5 课：卫星在哪儿 ----------
/** 开普勒第三定律：绕同一中心天体，T = T₀ (r / r₀)^(3/2) */
export const periodByKepler = (r: number, r0 = GEO_R, T0 = SIDEREAL) => T0 * Math.pow(r / r0, 1.5)
/** 匀速圆周运动的速度（km/s） */
export const orbitSpeed = (r: number, T: number) => 2 * Math.PI * r / T
/** 地球自转的角速度（rad/s） */
export const OMEGA_E = 2 * Math.PI / SIDEREAL
export interface Orbit { r: number; inc: number; node: number; u0: number }
/** 三种轨道：静止轨道定在东经 116° 的赤道上空（示意），倾斜同步轨道的升交点在东经 116°，中圆轨道从东经 116° 的赤道上空出发 */
export const ORBITS = {
  geo: { name: '静止', full: '地球静止轨道', orbit: { r: GEO_R, inc: 0, node: 116, u0: 0 } as Orbit, color: '#ffd27a' },
  igso: { name: '倾斜同步', full: '倾斜地球同步轨道', orbit: { r: GEO_R, inc: INC, node: 116, u0: 0 } as Orbit, color: '#ff9fb6' },
  meo: { name: '中圆', full: '中圆地球轨道', orbit: { r: MEO_R, inc: INC, node: 116, u0: 0 } as Orbit, color: '#9ec5ff' },
} as const
export type OrbitKey = keyof typeof ORBITS
export const periodOf = (o: Orbit) => periodByKepler(o.r)
/** t 秒时卫星在惯性空间里的位置（km；t = 0 时惯性系和地心直角坐标重合） */
export function inertial(o: Orbit, t: number): V3 {
  const u = rad(o.u0) + 2 * Math.PI * t / periodOf(o), i = rad(o.inc), W = rad(o.node)
  const x = Math.cos(u), y = Math.sin(u) * Math.cos(i), z = Math.sin(u) * Math.sin(i)
  return [o.r * (x * Math.cos(W) - y * Math.sin(W)), o.r * (x * Math.sin(W) + y * Math.cos(W)), o.r * z]
}
/** 轨道面的法向（地心直角坐标里的单位向量） */
export function orbitNormal(o: Orbit): V3 {
  const i = rad(o.inc), W = rad(o.node)
  return [Math.sin(i) * Math.sin(W), -Math.sin(i) * Math.cos(W), Math.cos(i)]
}
/** t 秒时的星下点（纬度、经度 °）：卫星在惯性空间里转，地球同时自西向东转了 ω t */
export function groundTrack(o: Orbit, t: number) {
  const p = inertial(o, t), a = -OMEGA_E * t
  const q: V3 = [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]
  const g = toGeodetic(q)
  return { lat: g.lat, lon: ((g.lon + 540) % 360) - 180 }
}
/** 中圆轨道卫星转一圈回来，星下点往西挪了多少度 */
export const westShift = (T: number) => T / SIDEREAL * 360
/** 在纬度 lat 处看同一经度上的静止卫星，仰角（°） */
export const elevationGEO = (lat: number) => deg(Math.atan((Math.cos(rad(lat)) - R / GEO_R) / Math.sin(rad(lat))))
/** 北斗三号的星座：24 颗中圆、3 颗静止、3 颗倾斜同步 */
export const CONSTELLATION = { meo: 24, geo: 3, igso: 3 }
/** 星座里每颗卫星的轨道（示意的排布：中圆 3 个轨道面各 8 颗；静止东经 80°、110.5°、140°；倾斜同步升交点相隔 120°） */
export function constellation(): { kind: OrbitKey; orbit: Orbit }[] {
  const out: { kind: OrbitKey; orbit: Orbit }[] = []
  for (let p = 0; p < 3; p++) for (let k = 0; k < 8; k++) out.push({ kind: 'meo', orbit: { r: MEO_R, inc: INC, node: 116 + p * 120, u0: k * 45 + p * 15 } })
  for (const lon of [80, 110.5, 140]) out.push({ kind: 'geo', orbit: { r: GEO_R, inc: 0, node: lon, u0: 0 } })
  for (let k = 0; k < 3; k++) out.push({ kind: 'igso', orbit: { r: GEO_R, inc: INC, node: 116 + k * 120, u0: -k * 120 } })
  return out
}

// ---------- 第 6 课：把坐标变成经纬度 ----------
/** 纬度 lat 处：纬度 1°、1″ 和经度 1°、1″ 的长度（km） */
export function arcLength(lat: number) {
  const latDeg = 2 * Math.PI * R / 360, lonDeg = latDeg * Math.cos(rad(lat))
  return { latDeg, latSec: latDeg / 3600, lonDeg, lonSec: lonDeg / 3600 }
}
/** 从手机所在的地方往东挪 e、往北挪 n（km）以后的经纬度（地球当作球） */
export function moved(e: number, n: number) {
  const a = arcLength(HOME.lat)
  return { lat: HOME.lat + n / a.latDeg, lon: HOME.lon + e / a.lonDeg, h: HOME.h }
}
/** 经度（或纬度）的变化（°）→ 角秒 */
export const toSec = (d: number) => d * 3600

// ---------- 第 7 课：为什么有时不准 ----------
/** 每个距离的误差带宽度（m，示意） */
export const BAND = 10
/** 三处地点：定位线的交角（°）、看得见的卫星数（示意） */
export const PLACES = {
  plaza: { name: '广场', angle: 90, sats: 10 },
  street: { name: '窄街', angle: 30, sats: 5 },
  canyon: { name: '深谷', angle: 10, sats: 4 },
} as const
export type PlaceKey = keyof typeof PLACES
/** 两条宽 w 的带子以交角 deg 斜交，重叠的菱形的长、短对角线（m） */
export function errorDiamond(w: number, d: number) {
  const h = rad(d) / 2
  return { long: w / Math.sin(h), short: w / Math.cos(h) }
}
/** 50 次定位落在菱形里的点（写死的一组：按菱形均匀撒）。长对角线沿 x，短的沿 y（m） */
export function fixes(w: number, d: number, n = 50): V2[] {
  const h = rad(d) / 2, out: V2[] = []
  // 两条带子的方向是 ±h，法向 n1、n2；带内的点满足 |n·p| ≤ w/2
  const n1: V2 = [-Math.sin(h), Math.cos(h)], n2: V2 = [Math.sin(h), Math.cos(h)], det = n1[0] * n2[1] - n1[1] * n2[0]
  const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
  for (let i = 1; i <= n; i++) {
    // 偏向中间：多次定位的点在中间密、边上稀
    const s = (halton(i, 2) + halton(i + 17, 2) - 1) * w / 2, t = (halton(i, 3) + halton(i + 11, 3) - 1) * w / 2
    out.push([(s * n2[1] - n1[1] * t) / det, (n1[0] * t - s * n2[0]) / det])
  }
  return out
}
/** 天上的 12 颗卫星（方位角、仰角 °，示意），以及三处地点各看得见哪几颗：广场 10 颗、窄街 5 颗、深谷 4 颗。街和谷都是南北走向 */
export const SKY_SATS: [number, number][] = [[10, 72], [170, 64], [355, 38], [185, 30], [80, 50], [260, 46], [120, 25], [300, 22], [40, 18], [220, 15], [5, 12], [150, 8]]
export const VISIBLE: Record<PlaceKey, boolean[]> = {
  plaza: [true, true, true, true, true, true, true, true, true, true, false, false],
  street: [true, true, true, true, false, false, false, false, false, false, true, false],
  canyon: [true, true, true, true, false, false, false, false, false, false, false, false],
}
/** 打开电离层延迟时整团点偏开的距离（m，示意） */
export const ION_SHIFT = 5

// ---------- 拓展 ----------
/** 星上的钟每天比地面快多少（μs）：狭义相对论一项（慢，负号）、引力一项（快）、合计 */
export function clockDrift(r = MEO_R) {
  const c = C * 1e3, v = orbitSpeed(r, periodByKepler(r)) * 1e3, day = 86400
  const sr = -v * v / (2 * c * c) * day * 1e6
  const gr = GM / (c * c) * (1 / (R * 1e3) - 1 / (r * 1e3)) * day * 1e6
  return { sr, gr, net: sr + gr }
}
/** 差分：基准站算出的这一刻的距离多算了多少（m，示意） */
export const DIFF = 4.2

// ---------- 随堂检测要用的数 ----------
/** 北纬 lat 的纬线上，经度相差 1° 的两点东西相距（km） */
export const lonDegAt = (lat: number) => arcLength(lat).lonDeg

// ---------- 小工具 ----------
/** 解线性方程组（高斯消元，选主元） */
export function solve(A: number[][], b: number[]) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j] }
  }
  return M.map((r, i) => r[n] / r[i])
}
