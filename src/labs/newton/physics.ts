// 牛顿运动定律实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 物理量一律用国际单位；场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/newton.md 里。
export const G = 9.8 // m/s²

// ---------- 共用 ----------
/** a = (F − f)/m：拉力 F、阻力 f、质量 m */
export const accel = (F: number, m: number, f = 0) => (F - f) / m
/** 从静止匀加速走过 x 时的速度：v² = 2ax */
export const speedAt = (a: number, x: number) => Math.sqrt(Math.max(0, 2 * a * x))
/** 遮光时间（ms）：Δt = d/v */
export const gateMs = (d: number, v: number) => d / v * 1000
/** 由遮光时间反推加速度：v = d/Δt，a = v²/(2x) */
export const accelFromGate = (d: number, ms: number, x: number) => { const v = d / (ms / 1000); return v * v / (2 * x) }
/** 补偿阻力要把轨道一端垫高多少（mm）：mg·h/L = f */
export const tiltRise = (f: number, m: number, L: number) => f / (m * G) * L * 1000
/** 过这些点的直线（最小二乘）：斜率和截距 */
export function fitSlope(pts: [number, number][]) {
  const n = pts.length, sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0)
  const sxx = pts.reduce((s, p) => s + p[0] * p[0], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0)
  const k = (n * sxy - sx * sy) / (n * sxx - sx * sx)
  return { k, b: (sy - k * sx) / n }
}
/** 过原点的直线的斜率（最小二乘） */
export const fitOrigin = (pts: [number, number][]) => pts.reduce((s, p) => s + p[0] * p[1], 0) / pts.reduce((s, p) => s + p[0] * p[0], 0)
/** 匀加速直线运动 x(t)、v(t) */
export const uniform = (v0: number, a: number, t: number) => ({ v: v0 + a * t, x: v0 * t + a * t * t / 2 })

// ---------- 第 1、2 课：调试间的测试轨道 ----------
export const TRACK = { L: 3.0, cart: 20, f: 4, flag: 0.02, gate: 1.0 }
/** 第 1 课的四种拉力 */
export const FORCES = [10, 20, 30, 40] as const
export type ForceN = typeof FORCES[number]
/** 第 2 课：拉力固定 20 N，四种总质量 */
export const PULL = 20
export const MASSES = [20, 40, 50, 80] as const
export type MassKg = typeof MASSES[number]
/** 每种总质量车上放几只大箱（20 kg）、几只小箱（10 kg） */
export const LOADS: Record<MassKg, { big: number; small: number }> = { 20: { big: 0, small: 0 }, 40: { big: 1, small: 0 }, 50: { big: 1, small: 1 }, 80: { big: 3, small: 0 } }
/** 一次拉车：加速度、过光电门的速度、遮光时间。tilt：轨道垫高了没有（垫高了阻力被补偿） */
export function pullRun(F: number, m: number, tilt: boolean) {
  // 阻力跟车重成正比（滚动阻力），20 kg 时 4 N；垫好的角度对任何质量都正好补偿
  const f = TRACK.f * m / TRACK.cart
  const a = accel(F, m, tilt ? 0 : f), v = speedAt(a, TRACK.gate)
  return { a, v, ms: gateMs(TRACK.flag, v), f }
}
/** 第 1 课垫高多少（mm） */
export const RISE = tiltRise(TRACK.f, TRACK.cart, TRACK.L)
/** 补偿以后轻推小车：匀速滑下的速度（m/s，示意） */
export const PUSH_V = 0.4
/** 画面里小车的走法：从静止匀加速，到了离终点不远处由卷线器刹住，停在 s = 2.5 m（刹车段只是画面，不参与读数） */
export const RUN = { end: 2.5, brake: 6 }
export function pullPath(a: number, t: number) {
  const s1 = RUN.end / (1 + a / RUN.brake), t1 = Math.sqrt(2 * s1 / a)
  if (t <= t1) return { s: a * t * t / 2, v: a * t, done: false }
  const v1 = a * t1, tb = v1 / RUN.brake, d = Math.min(t - t1, tb)
  return { s: s1 + v1 * d - RUN.brake * d * d / 2, v: v1 - RUN.brake * d, done: t >= t1 + tb }
}
/** 小车的遮光条走到光电门的时刻 */
export const gateTime = (a: number) => Math.sqrt(2 * TRACK.gate / a)
/** 轻推一下：匀速滑到 1.4 m 处，再被手挡住 */
export function pushPath(t: number) {
  const s1 = 1.4, t1 = s1 / PUSH_V
  if (t <= t1) return { s: PUSH_V * t, v: PUSH_V, done: false }
  const d = Math.min(t - t1, PUSH_V / 2)
  return { s: s1 + PUSH_V * d - d * d, v: Math.max(0, PUSH_V - 2 * d), done: t - t1 >= PUSH_V / 2 }
}

// ---------- 第 3 课：搬运机器人 ----------
export const ROBOT = { m: 200, f: 100, aisle: 40 }
/** 一段运动：初速度 v0、动力 F、阻力 f（运动时才有）、质量 m、时长 t。速度到 0 就停住 */
export function segment(v0: number, F: number, f: number, m: number, t: number) {
  const a = (F - (v0 > 0 || F > f ? f : Math.min(f, F))) / m
  if (a < 0 && v0 + a * t < 0) { const ts = -v0 / a; return { a, v: 0, x: v0 * ts / 2, t: ts } }
  const u = uniform(v0, a, t)
  return { a, v: u.v, x: u.x, t }
}
/** 第 3 课的三段：动力 300 N 走 4 s；100 N 走 3 s；断开动力直到停下 */
export const LEGS = [{ F: 300, t: 4 }, { F: 100, t: 3 }, { F: 0, t: 60 }] as const
export function robotTrip() {
  let v = 0, x = 0, t = 0
  return LEGS.map(l => { const s = segment(v, l.F, ROBOT.f, ROBOT.m, l.t); const out = { F: l.F, net: l.F - ROBOT.f, a: s.a, t0: t, t1: t + s.t, v0: v, v1: s.v, x0: x, x1: x + s.x }; v = s.v; x += s.x; t += s.t; return out })
}
/** 第 3 课任意时刻的位置和速度 */
export function robotAt(t: number) {
  const L = robotTrip()
  for (const s of L) if (t <= s.t1) { const u = uniform(s.v0, s.a, t - s.t0); return { x: s.x0 + u.x, v: u.v, leg: L.indexOf(s) } }
  const e = L[L.length - 1]; return { x: e.x1, v: 0, leg: 2 }
}

// ---------- 第 4 课：牵引车和挂车 ----------
export const TRAIN = { F: 800, tug: 400, A: 200, B: 200, Bload: 200, k: 0.05 }
/** 整列车的加速度：a = F/Σm − kg */
export const trainAccel = (F: number, masses: number[], k: number) => F / masses.reduce((s, m) => s + m, 0) - k * G
/** 第 i 只挂钩（1 是牵引车和 A 之间，2 是 A 和 B 之间）的拉力：隔离挂钩后面的车 T = m后(a + kg) */
export function coupling(i: number, F: number, masses: number[], k: number) {
  const behind = masses.slice(i).reduce((s, m) => s + m, 0)
  return behind * (trainAccel(F, masses, k) + k * G)
}
export const trainMasses = (loaded: boolean) => [TRAIN.tug, TRAIN.A, TRAIN.B + (loaded ? TRAIN.Bload : 0)]
export function trainRun(loaded: boolean, k: number) {
  const ms = trainMasses(loaded), sum = ms.reduce((s, m) => s + m, 0)
  return { masses: ms, sum, drag: k * sum * G, a: trainAccel(TRAIN.F, ms, k), T1: coupling(1, TRAIN.F, ms, k), T2: coupling(2, TRAIN.F, ms, k) }
}
/** 起步加速多久（s）；之后司机刹车停下（刹车段只是画面，不参与读数） */
export const TRAIN_T = 2.0
export function trainPath(a: number, t: number) {
  const b = 2, v1 = a * TRAIN_T
  if (t <= TRAIN_T) return { x: a * t * t / 2, v: a * t, acc: true, done: false }
  const d = Math.min(t - TRAIN_T, v1 / b)
  return { x: a * TRAIN_T * TRAIN_T / 2 + v1 * d - b * d * d / 2, v: v1 - b * d, acc: false, done: t - TRAIN_T >= v1 / b }
}

// ---------- 第 5 课：滑槽 ----------
export const CHUTE = { h: 3.0, b: 4.0, L: 5.0, sin: 0.6, cos: 0.8 }
export const LINERS = { steel: { name: '不锈钢', mu: 0.25 }, rubber: { name: '橡胶', mu: 0.5 }, felt: { name: '毛毡', mu: 0.8 } } as const
export type LinerKey = keyof typeof LINERS
export const PARCELS = [2, 10] as const
/** 沿滑槽的加速度；摩擦因数 ≥ 0.75 时滑不下来，返回 0 */
export const chuteAccel = (mu: number) => Math.max(0, G * (CHUTE.sin - mu * CHUTE.cos))
/** 正交分解：重力沿斜面的分力、支持力、摩擦力（滑不动时是静摩擦力）、最大静摩擦力、合力 */
export function chuteForces(m: number, mu: number) {
  const along = m * G * CHUTE.sin, N = m * G * CHUTE.cos, max = mu * N
  const f = Math.min(along, max)
  return { along, N, f, max, net: along - f, stuck: max >= along }
}
/** 由到底的速度反推摩擦因数：a = v²/(2L)，μ = (g sinθ − a)/(g cosθ) */
export const muFromSpeed = (v: number, L = CHUTE.L) => (G * CHUTE.sin - v * v / (2 * L)) / (G * CHUTE.cos)
export const chuteAFromV = (v: number, L = CHUTE.L) => v * v / (2 * L)
/** 水平缓冲段上滑多远：x = v²/(2μg) */
export const runout = (v: number, mu: number) => v * v / (2 * mu * G)
export function chuteRun(mu: number) {
  const a = chuteAccel(mu), v = speedAt(a, CHUTE.L), t = a > 0 ? v / a : 0
  return { a, v, t, run: a > 0 ? runout(v, mu) : 0, tStop: a > 0 ? v / (mu * G) : 0 }
}
/** 包裹从槽顶由静止滑下：先在斜槽上走 s（从槽顶量），再在缓冲段上走 x（从槽底量），速度 v */
export function chutePath(mu: number, t: number) {
  const r = chuteRun(mu)
  if (r.a <= 0) return { s: 0, x: 0, v: 0, on: 'slope' as const, done: true }
  if (t <= r.t) return { s: r.a * t * t / 2, x: 0, v: r.a * t, on: 'slope' as const, done: false }
  const d = Math.min(t - r.t, r.tStop), b = mu * G
  return { s: CHUTE.L, x: r.v * d - b * d * d / 2, v: r.v - b * d, on: 'run' as const, done: t - r.t >= r.tStop }
}
/** 橡胶衬板那一次光电门量到的速度（保留两位） */
export const RUBBER_V = Math.round(chuteRun(LINERS.rubber.mu).v * 100) / 100

// ---------- 第 6 课：货梯 ----------
export const LIFT = { m: 50, a: 1.0, ta: 2, tc: 3, h: 10 }
/** 秤的示数：N − mg = ma（向上为正） */
export const scale = (m: number, a: number) => m * (G + a)
export type Dir = 'up' | 'down'
/** 一趟：三段的时长、加速度（向上为正）、秤的示数 */
export function liftTrip(dir: Dir) {
  const s = dir === 'up' ? 1 : -1, { a, ta, tc, m } = LIFT, vmax = a * ta
  const legs = [{ t: ta, a: s * a }, { t: tc, a: 0 }, { t: ta, a: -s * a }].map(l => ({ ...l, N: scale(m, l.a) }))
  return { legs, T: ta * 2 + tc, vmax, h: vmax * ta / 2 * 2 + vmax * tc }
}
/** 一趟里任意时刻的速度、相对出发点的高度（向上为正）、加速度、示数 */
export function liftAt(dir: Dir, t: number) {
  const { legs } = liftTrip(dir); let v = 0, h = 0, t0 = 0
  for (const l of legs) {
    const dt = Math.min(Math.max(0, t - t0), l.t), u = uniform(v, l.a, dt)
    if (t <= t0 + l.t) return { v: u.v, h: h + u.x, a: l.a, N: l.N }
    v = u.v; h += u.x; t0 += l.t
  }
  return { v: 0, h, a: 0, N: scale(LIFT.m, 0) }
}
/** 由秤的示数反推加速度 */
export const accelFromScale = (N: number, m: number) => (N - m * G) / m

// ---------- 第 7 课：传送带 ----------
export const BELT = { L: 5.0, m: 5, mu: 0.2 }
export const SPEEDS = [2, 4, 6] as const
export type BeltV = typeof SPEEDS[number]
/** 包裹放上皮带：加速时间、加速段位移、总时间、出口速度、划痕长度 */
export function beltRide(vBelt: number, mu = BELT.mu, L = BELT.L) {
  const a = mu * G, x1 = vBelt * vBelt / (2 * a)
  if (x1 >= L) { const t = Math.sqrt(2 * L / a), v = a * t; return { a, t1: t, x1: L, t, vOut: v, scratch: vBelt * t - L, full: true } }
  const t1 = vBelt / a
  return { a, t1, x1, t: t1 + (L - x1) / vBelt, vOut: vBelt, scratch: vBelt * t1 - x1, full: false }
}
/** 带速超过多少，包裹就全程加速：√(2μgL) */
export const beltLimit = (mu = BELT.mu, L = BELT.L) => Math.sqrt(2 * mu * G * L)
/** 包裹在皮带上的位置和速度 */
export function beltAt(vBelt: number, t: number) {
  const r = beltRide(vBelt)
  if (t <= r.t1) return { x: r.a * t * t / 2, v: r.a * t, slip: true }
  return { x: r.x1 + vBelt * (t - r.t1), v: vBelt, slip: false }
}

// ---------- 拓展 ----------
/** 拓展 1：槽码拉小车。T = Mmg/(M + m)，a = mg/(M + m) */
export const stringTension = (M: number, m: number) => ({ T: M * m * G / (M + m), a: m * G / (M + m), W: m * G })
export const HANGER = { M: 0.4, light: 0.02, heavy: 0.2 }
/** 拓展 2：自由下落 */
export const fallTime = (h: number) => { const t = Math.sqrt(2 * h / G); return { t, v: G * t } }
export const DROP = { m: 2, h: 0.8 }
/** 拓展 3：爬坡皮带，沿斜面向上为正：a = g(μcosα − sinα) */
export const RAMP = { sin: 0.28, cos: 0.96, run: 24, rise: 7, v: 1.0, smooth: 0.2, ribbed: 0.5 }
export const rampBelt = (mu: number) => G * (mu * RAMP.cos - RAMP.sin)
/** 包裹放上爬坡皮带后的位置（沿斜面向上为正）和速度：μ 够大就先加速到带速、再随皮带匀速上坡；不够大就一直向下加速 */
export function rampAt(mu: number, t: number) {
  const a = rampBelt(mu)
  if (a <= 0) return { s: a * t * t / 2, v: a * t, slip: true }
  const t1 = RAMP.v / a
  if (t <= t1) return { s: a * t * t / 2, v: a * t, slip: true }
  return { s: a * t1 * t1 / 2 + RAMP.v * (t - t1), v: RAMP.v, slip: false }
}
/** 槽码拉小车：小车走过 x 时的时间 */
export const hangTime = (M: number, m: number, x: number) => Math.sqrt(2 * x / stringTension(M, m).a)
