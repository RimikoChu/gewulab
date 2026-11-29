// 圆周运动实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 物理量一律用国际单位；场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/circular.md 里。
export const G = 9.8 // m/s²（N/kg）
/** 赛车连同车手的质量（kg）和重力（N） */
export const CAR_M = 1200
export const CAR_W = CAR_M * G
const TAU = Math.PI * 2
export const deg = (rad: number) => rad * 180 / Math.PI
/** 读数的写法：保留 d 位小数 */
export const fmt = (x: number, d = 0) => x.toFixed(d)
/** 三位有效数字 */
export const sig3 = (x: number) => { const a = Math.abs(x); return a === 0 ? '0' : a >= 100 ? x.toFixed(0) : a >= 10 ? x.toFixed(1) : x.toFixed(2) }

// ---------- 第 1 课：线速度、角速度、周期、转速 ----------
/** 车轮上的两个标记离轴多远（m）：A 在胎面，B 在轮辐 */
export const WHEEL = { rA: 0.3, rB: 0.15 }
/** 卡丁车后桥：小链轮、大链轮、后轮的半径（m），小链轮的转速（r/s） */
export const KART = { r1: 0.04, r2: 0.12, r3: 0.14, n1: 6 }
/** 角速度（rad/s）：ω = 2πn */
export const omegaOf = (n: number) => TAU * n
/** 周期（s）：T = 1 ÷ n */
export const periodOf = (n: number) => 1 / n
/** 离轴 r 处的线速度（m/s）：v = ωr */
export const rimSpeed = (n: number, r: number) => omegaOf(n) * r
/** 链传动：链条上各点线速度相等；后轮和大链轮同轴，角速度相等 */
export function chain(n1 = KART.n1) {
  const w1 = omegaOf(n1), v = w1 * KART.r1, w2 = v / KART.r2
  return { v, w1, w2, n2: w2 / TAU, vWheel: w2 * KART.r3 }
}

// ---------- 第 2 课：向心加速度 ----------
export const PAD = { inner: 25, outer: 50 } as const
export type LaneKey = keyof typeof PAD
/** 向心加速度（m/s²）：a = v² ÷ r */
export const aC = (v: number, r: number) => v * v / r
export const omegaVR = (v: number, r: number) => v / r
export const lapTime = (v: number, r: number) => TAU * r / v

// ---------- 第 3 课：向心力演示器 ----------
export const DEMO = {
  mass: { name: '质量', left: { m: 2, r: 1, w: 1 }, right: { m: 1, r: 1, w: 1 } },
  radius: { name: '半径', left: { m: 2, r: 2, w: 1 }, right: { m: 2, r: 1, w: 1 } },
  omega2: { name: '角速度 2 倍', left: { m: 2, r: 1, w: 2 }, right: { m: 2, r: 1, w: 1 } },
  omega3: { name: '角速度 3 倍', left: { m: 2, r: 1, w: 3 }, right: { m: 2, r: 1, w: 1 } },
} as const
export type DemoKey = keyof typeof DEMO
/** 两边标尺露出的格数：F = mω²r，每种装法都把右边的力记作 1 格 */
export function demoGrids(k: DemoKey) {
  const f = (s: { m: number; r: number; w: number }) => s.m * s.w * s.w * s.r, L = f(DEMO[k].left), R = f(DEMO[k].right)
  return { left: L / R, right: 1 }
}

// ---------- 第 4 课：水平弯道 ----------
export const FLAT = { r: 50, mu: { dry: 0.8, wet: 0.4 } } as const
export type RoadKey = keyof typeof FLAT.mu
/** 需要的向心力（N）：F = mv² ÷ r */
export const needForce = (v: number, r: number, m = CAR_M) => m * v * v / r
/** 最大静摩擦力（N），按 μmg 取 */
export const maxFriction = (mu: number, m = CAR_M) => mu * m * G
/** 水平弯道上不打滑的最大速度（m/s）：√(μgr) */
export const vMaxFlat = (mu: number, r: number) => Math.sqrt(mu * G * r)
/** 以速度 v 过水平弯：需要多大的力、路面最多给多大、过不过得去；过不去时车走的是半径 v²÷(μg) 的更大的圆弧 */
export function flatTurn(v: number, road: RoadKey) {
  const mu = FLAT.mu[road], need = needForce(v, FLAT.r), max = maxFriction(mu)
  return { need, max, ok: need <= max, slideR: v * v / (mu * G) }
}

// ---------- 第 5 课：倾斜弯道 ----------
export const BANK = { r: 100, v0: 20 }
/** 倾角（rad）：tanθ = v₀² ÷ (gr) */
export const bankAngle = () => Math.atan(BANK.v0 * BANK.v0 / (G * BANK.r))
/** 不需要侧向摩擦力的速度（m/s） */
export const vDesign = () => Math.sqrt(G * BANK.r * Math.tan(bankAngle()))
/** 沿坡面的侧向加速度（m/s²）：v² cosθ ÷ r − g sinθ。正值：重力和支持力不够，还要一个沿坡面向下的力 */
export const bankSlip = (v: number) => { const t = bankAngle(); return v * v / BANK.r * Math.cos(t) - G * Math.sin(t) }
/** 需要的侧向摩擦力（N）：正值沿坡面向下（指向弯道内侧），负值沿坡面向上 */
export const bankFriction = (v: number, m = CAR_M) => m * bankSlip(v)
/** 支持力（N）：m(g cosθ + v² sinθ ÷ r) */
export const bankNormal = (v: number, m = CAR_M) => { const t = bankAngle(); return m * (G * Math.cos(t) + v * v / BANK.r * Math.sin(t)) }
/** 重力和支持力的合力在水平方向能提供多少（N）：mg tanθ */
export const bankGive = (m = CAR_M) => m * G * Math.tan(bankAngle())

// ---------- 第 6 课：拱桥和凹形路 ----------
/** 立交的竖曲线：八段圆弧首尾相切，每段转 24°，半径 40 m。依次是 凹、拱、拱、凹、凹、拱、拱、凹 */
export const HUMP = { R: 40, step: 24 * Math.PI / 180 }
const KINDS = [1, -1, -1, 1, 1, -1, -1, 1]          // 1 凹（向上弯），−1 拱（向下弯）
/** 一段圆弧沿路面的长度（m） */
export const HUMP_ARC = HUMP.R * HUMP.step
/** 整段立交沿路面的长度、水平长度、桥顶的高度（m） */
export const HUMP_LEN = 8 * HUMP_ARC
export const HUMP_SPAN = 8 * HUMP.R * Math.sin(HUMP.step)
export const HUMP_TOP = 2 * HUMP.R * (1 - Math.cos(HUMP.step))
/** 第一座桥顶、凹形路最低点、第二座桥顶各在路面上走了多长 */
export const HUMP_AT = { crest1: 2 * HUMP_ARC, dip: 4 * HUMP_ARC, crest2: 6 * HUMP_ARC }
/** 沿立交的路面走了 l 米时：水平走了多远 u、高度 y、坡角 pitch（上坡为正）、这一段是拱（−1）还是凹（1）、平路（0） */
export function humpAt(l: number) {
  if (l <= 0) return { u: l, y: 0, pitch: 0, kind: 0 }
  if (l >= HUMP_LEN) return { u: HUMP_SPAN + (l - HUMP_LEN), y: 0, pitch: 0, kind: 0 }
  let u = 0, y = 0, p = 0
  for (let i = 0; i < 8; i++) {
    const k = KINDS[i] / HUMP.R, t = Math.min(HUMP_ARC, l - i * HUMP_ARC), p1 = p + k * t
    u += (Math.sin(p1) - Math.sin(p)) / k; y -= (Math.cos(p1) - Math.cos(p)) / k; p = p1
    if (l <= (i + 1) * HUMP_ARC) return { u, y, pitch: p, kind: KINDS[i] }
  }
  return { u, y, pitch: 0, kind: 0 }
}
/** 桥顶的支持力（N）：N = mg − mv² ÷ r */
export const crestN = (v: number, m = CAR_M) => m * G - m * v * v / HUMP.R
/** 凹形路最低点的支持力（N）：N = mg + mv² ÷ r */
export const dipN = (v: number, m = CAR_M) => m * G + m * v * v / HUMP.R
/** 立交路面上任一处的支持力（N）：圆弧上 N = m(g cosα ∓ v² ÷ r)，平路上等于 mg */
export function normalOnHump(l: number, v: number, m = CAR_M) {
  const h = humpAt(l)
  return m * (G * Math.cos(h.pitch) + h.kind * v * v / HUMP.R)
}
/** 重力刚好提供向心力时的速度（m/s）：√(gr) */
export const vCritical = (r: number) => Math.sqrt(G * r)

// ---------- 第 7 课：竖直环道 ----------
export const LOOP = { r: 10 }
export type LoopModel = 'rope' | 'rod'
/** 到环顶时的三档速度（m/s）：中间一档就是临界速度 */
export const LOOP_V = { fast: 14, crit: vCritical(LOOP.r), slow: 7 }
export type LoopKey = keyof typeof LOOP_V
/** 环顶：mg + N = mv² ÷ r。N 是轨道对车的力，向下（指向圆心）为正；绳模型里 N 不能是负的 */
export function loopTop(v: number, model: LoopModel, m = CAR_M) {
  const N = m * v * v / LOOP.r - m * G, ok = model === 'rod' || N > -1e-6
  return { N: Math.abs(N) < 1e-6 ? 0 : N, ok }
}
/** 从最低点转过 phi（rad）时的速度（m/s）：机械能守恒，不计阻力 */
export const loopSpeed = (vTop: number, phi: number) => Math.sqrt(vTop * vTop + 2 * G * LOOP.r * (1 + Math.cos(phi)))
/** 绳模型里到不了顶时，在离最高点多少角度（rad）处脱离轨道：那里 N = 0，v² = gr cosα */
export const loopLeave = (vTop: number) => Math.acos(Math.min(1, (vTop * vTop + 2 * G * LOOP.r) / (3 * G * LOOP.r)))

// ---------- 拓展：圆锥摆、火车转弯 ----------
export const CONE = { L: 0.5, m: 0.1 }
/** 摆角 theta（rad）时的角速度（rad/s）：ω² = g ÷ (L cosθ) */
export const coneOmega = (theta: number) => Math.sqrt(G / (CONE.L * Math.cos(theta)))
/** 摆线的拉力（N）：mg ÷ cosθ */
export const coneTension = (theta: number) => CONE.m * G / Math.cos(theta)
export const CONE_SET = { slow: Math.PI / 6, fast: Math.PI / 3 }
export type ConeKey = keyof typeof CONE_SET

export const TRAIN = { gauge: 1.435, h: 0.1, r: 800, m: 50000 }
/** 轨面的倾角（rad）：sinθ = 超高 ÷ 轨距 */
export const trainTilt = () => Math.asin(TRAIN.h / TRAIN.gauge)
/** 规定速度（m/s）：v₀ = √(gr tanθ) */
export const trainDesign = () => Math.sqrt(G * TRAIN.r * Math.tan(trainTilt()))
/** 列车以 v 过弯：需要的向心力、重力和支持力的合力、两者的差（正：外轨挤压轮缘；负：内轨）。单位 N */
export function trainTurn(v: number) {
  const need = TRAIN.m * v * v / TRAIN.r, give = TRAIN.m * G * Math.tan(trainTilt()), gap = need - give
  return { need, give, gap, rail: Math.abs(gap) < 500 ? 'none' as const : gap > 0 ? 'outer' as const : 'inner' as const }
}
export const TRAIN_V = { low: 15, design: trainDesign(), high: 30 }
export type TrainKey = keyof typeof TRAIN_V
