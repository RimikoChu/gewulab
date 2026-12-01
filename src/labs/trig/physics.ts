// 三角函数实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 角在函数内部一律用弧度，界面要度数时用 toDeg。长度单位 m，时间单位分（摩天轮）或时（潮位）。取值约定见规格卡 docs/specs/trig.md。

export const PI = Math.PI
export const toRad = (deg: number) => deg * PI / 180
export const toDeg = (rad: number) => rad * 180 / PI

// ---------- 摩天轮 ----------
export const WHEELS = {
  big: { name: '大轮', r: 50, hub: 60 },
  small: { name: '小轮', r: 25, hub: 35 },
} as const
export type WheelKey = keyof typeof WHEELS
/** 24 只座舱，相邻两舱 15° */
export const CABINS = 24
export const STEP_DEG = 15
/** 正常转速：24 min 一圈，每分钟 15°，ω = π/12 rad/min */
export const LAP_MIN = 24
export const OMEGA = PI / 12

/** 数字的写法：去掉末尾的 0，负号用“−”，−0 写成 0 */
export function num(v: number, d: number, strip = true) {
  let s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d)
  if (strip && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '')
  return s.replace('-', '−')
}
/** 长度（m）：保留两位 */
export const m2 = (v: number) => num(v, 2, false)
/** 角度：保留两位，整度不写小数 */
export const degText = (deg: number) => (Math.abs(deg - Math.round(deg)) < 1e-9 ? num(Math.round(deg), 0) : num(deg, 2, false)) + '°'
/** 三角函数值：保留三位，0.5、1、0 这样的值不补零 */
export const tv = (v: number) => num(v, 3)

/** 弧度写成 π 的倍数：π/12 的整数倍时写成“5π/6”“−π/2”，否则返回小数 */
export function piText(rad: number) {
  const k = rad / (PI / 12)
  if (Math.abs(k - Math.round(k)) > 1e-9) return num(rad, 3)
  let n = Math.round(k), d = 12
  if (n === 0) return '0'
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const g = gcd(Math.abs(n), d); n /= g; d /= g
  const sign = n < 0 ? '−' : '', a = Math.abs(n)
  return `${sign}${a === 1 ? '' : a}π${d === 1 ? '' : '/' + d}`
}

/** 弧度的读法：整数直接写；π/12 的整数倍写成“π/6 ≈ 0.524”；其余保留三位 */
export function radText(rad: number) {
  if (Math.abs(rad - Math.round(rad)) < 1e-9) return num(Math.round(rad), 0)
  const p = piText(rad)
  return p.includes('π') ? (Math.abs(rad) < 1e-12 ? '0' : `${p} ≈ ${num(rad, 3, false)}`) : num(rad, 3, false)
}
/** 任意角的终边位置：0° ≤ θ < 360°，以及圈数 k（α = θ + k·360°） */
export function normalize(deg: number) {
  const k = Math.floor(deg / 360 + 1e-9), pos = deg - k * 360
  return { pos: Math.abs(pos - 360) < 1e-9 ? 0 : pos, k: Math.abs(pos - 360) < 1e-9 ? k + 1 : k }
}
/** 第几象限：1–4；终边在坐标轴上时是 0 */
export function quadrant(deg: number) {
  const p = normalize(deg).pos
  if (p % 90 < 1e-9 || 90 - (p % 90) < 1e-9) return 0
  return Math.floor(p / 90) + 1
}
export const QUAD_NAME = ['在坐标轴上', '第一象限', '第二象限', '第三象限', '第四象限']
/** 按 24 min 一圈，转过这个角要几分钟 */
export const turnMinutes = (deg: number) => Math.abs(deg) / STEP_DEG
/** n 号舱的位置角（度） */
export const cabinAngle = (n: number) => (n - 1) * STEP_DEG
/** 位置角（度）对应几号舱 */
export const cabinAt = (deg: number) => Math.round(normalize(deg).pos / STEP_DEG) % CABINS + 1

// ---------- 第 2 课：弧度 ----------
export const arcLen = (rad: number, r: number) => Math.abs(rad) * r
export const sectorArea = (rad: number, r: number) => 0.5 * arcLen(rad, r) * r
/** 一段长 len 的灯带贴在半径 r 的轮缘上，对着的圆心角（rad） */
export const stripAngle = (len: number, r: number) => len / r
/** 第 2 课分段选择的四种贴法：长度是“几根辐条长”，cabin 表示贴到 3 号舱为止 */
export const STRIPS = {
  one: { name: '1 根', len: (r: number) => r },
  three: { name: '3 根', len: (r: number) => 3 * r },
  full: { name: '一整圈', len: (r: number) => 2 * PI * r },
  cab3: { name: '1 到 3 号舱', len: (r: number) => toRad(cabinAngle(3)) * r },
} as const
export type StripKey = keyof typeof STRIPS

// ---------- 第 3 课：单位圆 ----------
/** 座舱到竖直基准线、水平基准线的有向距离 */
export const pos = (rad: number, r: number) => ({ x: r * Math.cos(rad), y: r * Math.sin(rad) })
const EXACT: Record<number, [string, string]> = {   // 位置角 → [sin 的写法, cos 的写法]
  0: ['0', '1'], 30: ['1/2', '√3/2'], 45: ['√2/2', '√2/2'], 60: ['√3/2', '1/2'], 90: ['1', '0'],
  120: ['√3/2', '−1/2'], 135: ['√2/2', '−√2/2'], 150: ['1/2', '−√3/2'], 180: ['0', '−1'],
  210: ['−1/2', '−√3/2'], 225: ['−√2/2', '−√2/2'], 240: ['−√3/2', '−1/2'], 270: ['−1', '0'],
  300: ['−√3/2', '1/2'], 315: ['−√2/2', '√2/2'], 330: ['−1/2', '√3/2'],
}
const TAN_EXACT: Record<number, string> = { 0: '0', 30: '√3/3', 45: '1', 60: '√3', 120: '−√3', 135: '−1', 150: '−√3/3', 180: '0', 210: '√3/3', 225: '1', 240: '√3', 300: '−√3', 315: '−1', 330: '−√3/3' }
/** sin、cos、tan（cos 为 0 时 tan 为 null，即“不存在”），以及特殊角的根式写法 */
export function trigOf(rad: number) {
  const s = Math.sin(rad), c = Math.cos(rad), axisY = Math.abs(c) < 1e-12
  const d = Math.round(normalize(toDeg(rad)).pos * 1e6) / 1e6
  const ex = EXACT[d]
  return { sin: Math.abs(s) < 1e-12 ? 0 : s, cos: axisY ? 0 : c, tan: axisY ? null : s / c, sinExact: ex?.[0], cosExact: ex?.[1], tanExact: TAN_EXACT[d] }
}
/** 离地高度 = 轴心高 + r sin α */
export const groundHeight = (rad: number, wheel: WheelKey) => WHEELS[wheel].hub + WHEELS[wheel].r * Math.sin(rad)
export const LESSON3_ANGLES = [30, 150, 210, 330, 90] as const

// ---------- 第 4 课：诱导公式 ----------
export type Rel = 'eq' | 'neg' | 'swap'
export const MIRRORS = {
  vert: { name: '竖直线', formula: 'π − α', of: (a: number) => PI - a, sin: 'eq' as Rel, cos: 'neg' as Rel, what: '关于竖直基准线对称' },
  center: { name: '轴心', formula: 'π + α', of: (a: number) => PI + a, sin: 'neg' as Rel, cos: 'neg' as Rel, what: '关于轴心对称' },
  horiz: { name: '水平线', formula: '−α', of: (a: number) => -a, sin: 'neg' as Rel, cos: 'eq' as Rel, what: '关于水平基准线对称' },
  diag: { name: '45° 斜线', formula: 'π/2 − α', of: (a: number) => PI / 2 - a, sin: 'swap' as Rel, cos: 'swap' as Rel, what: '关于 45° 斜线对称' },
} as const
export type MirrorKey = keyof typeof MIRRORS
/** 对称舱：位置角（rad）、舱号，以及 sin、cos 各自和基准舱的关系 */
export function mirror(kind: MirrorKey, rad: number) {
  const m = MIRRORS[kind], r2 = m.of(rad)
  return { rad: r2, cabin: cabinAt(toDeg(r2)), sin: m.sin, cos: m.cos }
}

// ---------- 第 5 课：正弦曲线 ----------
export type Fn = 'sin' | 'cos'
/** 一个周期里的五个关键点 [x, y] */
export const fivePoints = (fn: Fn): [number, number][] =>
  [0, PI / 2, PI, 3 * PI / 2, 2 * PI].map(x => [x, (fn === "sin" ? Math.round(Math.sin(x)) : Math.round(Math.cos(x))) + 0])
/** 转过的角 x（rad）用了几分钟 */
export const xMinutes = (x: number) => x / OMEGA

// ---------- 第 6 课：A、ω、φ ----------
export const wave = (A: number, w: number, phi: number, b = 0) => (t: number) => A * Math.sin(w * t + phi) + b
export const period = (w: number) => 2 * PI / Math.abs(w)
/** 相对 y = A sin ωt 向左平移的量 φ/ω（负数是向右） */
export const shift = (w: number, phi: number) => phi / w
export interface Curve { name: string; wheel: WheelKey; A: number; w: number; phi: number; b: number; cabin: number; speed: 1 | 2; formula: string }
export const CURVES = {
  base: { name: '基准', wheel: 'big', A: 50, w: PI / 12, phi: 0, b: 0, cabin: 1, speed: 1, formula: 'y = 50 sin(πt/12)' },
  small: { name: '小轮', wheel: 'small', A: 25, w: PI / 12, phi: 0, b: 0, cabin: 1, speed: 1, formula: 'y = 25 sin(πt/12)' },
  fast: { name: '快一倍', wheel: 'big', A: 50, w: PI / 6, phi: 0, b: 0, cabin: 1, speed: 2, formula: 'y = 50 sin(πt/6)' },
  c3: { name: '3 号舱', wheel: 'big', A: 50, w: PI / 12, phi: PI / 6, b: 0, cabin: 3, speed: 1, formula: 'y = 50 sin(πt/12 + π/6)' },
  fast3: { name: '快一倍的 3 号舱', wheel: 'big', A: 50, w: PI / 6, phi: PI / 6, b: 0, cabin: 3, speed: 2, formula: 'y = 50 sin(πt/6 + π/6)' },
  c19: { name: '19 号舱', wheel: 'big', A: 50, w: PI / 12, phi: -PI / 2, b: 0, cabin: 19, speed: 1, formula: 'y = 50 sin(πt/12 − π/2)' },
} satisfies Record<string, Curve>
export type CurveKey = keyof typeof CURVES
/** 19 号舱的离地高度：b = 轴心高 60 m */
export const HEIGHT19 = { ...CURVES.c19, b: WHEELS.big.hub, formula: 'h = 50 sin(πt/12 − π/2) + 60' }
/** 第一次到最高点的时刻（t ≥ 0） */
export function firstPeak(c: { w: number; phi: number }) {
  const T = period(c.w); let t = (PI / 2 - c.phi) / c.w
  while (t < -1e-9) t += T
  while (t >= T - 1e-9) t -= T
  return t
}
/** 任意一只舱（舱号 n）在给定转速下的曲线参数：φ 就是它的位置角 */
export const cabinCurve = (n: number, speed: 1 | 2 = 1, wheel: WheelKey = 'big') => ({ A: WHEELS[wheel].r, w: OMEGA * speed, phi: toRad(cabinAngle(n) > 180 ? cabinAngle(n) - 360 : cabinAngle(n)), b: 0 })

/** 函数值不低于 level 的各个时间段：解 A sin(ωt + φ) + b ≥ level，t 在 [t0, t1] 里 */
export function aboveSpan(level: number, A: number, w: number, phi: number, b: number, t0: number, t1: number): [number, number][] {
  const f = wave(A, w, phi, b), g = (t: number) => f(t) - level
  const N = 2000, out: [number, number][] = []
  const root = (a: number, c: number) => { let lo = a, hi = c; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if ((g(lo) >= 0) === (g(m) >= 0)) lo = m; else hi = m } return (lo + hi) / 2 }
  let start: number | null = g(t0) >= 0 ? t0 : null, prev = t0
  for (let i = 1; i <= N; i++) {
    const t = t0 + (t1 - t0) * i / N
    if ((g(prev) >= 0) !== (g(t) >= 0)) { const r = root(prev, t); if (start === null) start = r; else { out.push([start, r]); start = null } }
    prev = t
  }
  if (start !== null) out.push([start, t1])
  return out
}

// ---------- 第 7 课：潮位 ----------
/** 模型水深（m）：1.8 sin(5πt/31 − π/6) + 4.0，t 是当天的时刻（h） */
export const TIDE = { A: 1.8, w: 5 * PI / 31, phi: -PI / 6, b: 4.0 }
export const tide = (t: number) => wave(TIDE.A, TIDE.w, TIDE.phi, TIDE.b)(t)
/** 第一次高潮的时刻：62/15 h ≈ 4:08 */
export const T_HIGH = (PI / 2 - TIDE.phi) / TIDE.w
/** 半个周期（高潮到低潮）6.2 h */
const HALF = PI / TIDE.w
/** “实测”水深：模型加一个绝对值不超过 0.05 m 的固定偏差；高潮、低潮时刻偏差为 0（简化，见规格卡） */
export const tideDev = (t: number) => 0.034 * Math.sin(2 * PI * (t - T_HIGH) / HALF) + 0.013 * Math.sin(3 * PI * (t - T_HIGH) / HALF)
export const tideObserved = (t: number) => tide(t) + tideDev(t)
/** 一天里的高潮、低潮时刻 */
export const HIGHS = [T_HIGH, T_HIGH + 2 * HALF]
export const LOWS = [T_HIGH + HALF, T_HIGH + 3 * HALF]
/** 由数据定参数：A、b、T、ω、φ */
export function fitTide(high: number, low: number, tHigh1: number, tHigh2: number) {
  const A = (high - low) / 2, b = (high + low) / 2, T = tHigh2 - tHigh1, w = 2 * PI / T
  return { A, b, T, w, phi: PI / 2 - w * tHigh1 }
}
/** 货轮吃水 3.4 m，船底留 1.5 m：水深不低于 4.9 m 才能进港 */
export const DRAFT = 3.4, CLEAR = 1.5, NEED = DRAFT + CLEAR
export const portSpans = () => aboveSpan(NEED, TIDE.A, TIDE.w, TIDE.phi, TIDE.b, 0, 24)
/** 时刻（h）写成“时:分” */
export function clock(t: number) {
  let m = Math.round(t * 60); const h = Math.floor(m / 60); m -= h * 60
  return `${h}:${String(m).padStart(2, '0')}`
}
/** 时长（h）写成“4 h 08 min” */
export function hm(t: number) { const m = Math.round(t * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` }

// ---------- 拓展 1：大潮小潮 ----------
export const MOON = { A: 1.8, T: 12.42 }, SUN_TIDE = { A: 0.6, T: 12 }
/** 两个分潮相加的水深（t 单位 h） */
export const springNeap = (t: number) => MOON.A * Math.sin(2 * PI * t / MOON.T) + SUN_TIDE.A * Math.sin(2 * PI * t / SUN_TIDE.T) + 4.0
/** 大潮小潮一轮回的天数：T1·T2/|T1 − T2|，单位从 h 换成天 */
export const beatDays = (T1: number, T2: number) => T1 * T2 / Math.abs(T1 - T2) / 24
export const SPRING_RANGE = 2 * (MOON.A + SUN_TIDE.A), NEAP_RANGE = 2 * (MOON.A - SUN_TIDE.A)

// ---------- 拓展 2：三个座舱 ----------
/** 几只舱离地高度的平均数：轮子转过 rad 以后，n 号舱在 cabinAngle(n) + rad */
export const meanHeight = (cabins: number[], rad: number) => cabins.reduce((s, n) => s + groundHeight(rad + toRad(cabinAngle(n)), 'big'), 0) / cabins.length
export const TRIO = { apart: [1, 9, 17], near: [1, 2, 3] }
export const TRIO_STOPS = [0, 75, 165]
/** 相邻三只舱平均高度的振幅：(1 + 2cos 15°) ÷ 3 × 50 */
export const NEAR_AMP = (1 + 2 * Math.cos(toRad(15))) / 3 * WHEELS.big.r
