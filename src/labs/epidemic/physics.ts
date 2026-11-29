// 传染病和数学模型实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 模型一律按天递推（步长 1 天），取值约定写在规格卡 docs/specs/epidemic.md 的总览里。病原体是虚构的，全部是示意值。

// ---------- 取值约定 ----------
/** 全城人数、第 0 天的感染者 */
export const N = 100000
export const I0 = 10
/** 每天接触人数、每次接触的传染概率、传染期（天） */
export const BASE = { c: 10, p: 0.04, D: 5 } as const
/** 一扇窗代表多少人 */
export const PER_WINDOW = 100
export const WINDOWS = N / PER_WINDOW

// ---------- 一个人传给几个人 ----------
/** 基本传染数：周围都是易感者时，一位感染者在传染期里平均传给几个人 */
export const r0 = (c: number, p: number, D: number) => c * p * D
/** 每天的传染率、每天的康复率 */
export const beta = (c: number, p: number) => c * p
export const gamma = (D: number) => 1 / D

// ---------- 流行早期 ----------
/** 流行早期 S ≈ N 时，感染人数每天乘的数 */
export const dailyRatio = (b: number, g: number) => 1 + b - g
/** 等比数列的通项 I₀qⁿ */
export const early = (i0: number, q: number, n: number) => i0 * q ** n
/** 倍增时间：解 qⁿ = 2 */
export const doublingDays = (q: number) => Math.log10(2) / Math.log10(q)

// ---------- 三个仓的递推 ----------
export interface State { S: number; I: number; R: number; E?: number }
export interface Row extends State { day: number; E: number; inf: number; rec: number }
/** 过一天：今天新感染 = β·S·I/N，今天康复 = γ·I。sigma 不为 0 时多一只“潜伏”仓：新感染的先进潜伏，每天有 sigma 的比例变成感染者（拓展课） */
export function step(s: State, b: number, g: number, n = N, sigma = 0) {
  const inf = b * s.S * s.I / n, rec = g * s.I
  if (sigma > 0) {
    const E = s.E ?? 0, on = sigma * E
    return { S: s.S - inf, E: E + inf - on, I: s.I + on - rec, R: s.R + rec, inf, rec }
  }
  return { S: s.S - inf, E: 0, I: s.I + inf - rec, R: s.R + rec, inf, rec }
}
export interface Params { n?: number; i0?: number; b: number; g: number; V?: number; from?: number; b2?: number; sigma?: number }
/** 逐天的表：第 0 天到第 days 天。V 是第 0 天已经有免疫的人（接种），直接算进康复一仓；from、b2：从第 from 天起每天的传染率改成 b2 */
export function run(p: Params, days: number): Row[] {
  const n = p.n ?? N, i0 = p.i0 ?? I0, V = p.V ?? 0
  let s: State = { S: n - i0 - V, I: i0, R: V, E: 0 }
  const out: Row[] = [{ day: 0, S: s.S, I: s.I, R: s.R, E: 0, inf: 0, rec: 0 }]
  for (let d = 1; d <= days; d++) {
    const b = p.from !== undefined && p.b2 !== undefined && d - 1 >= p.from ? p.b2 : p.b
    const x = step(s, b, p.g, n, p.sigma ?? 0)
    s = x; out.push({ day: d, S: x.S, I: x.I, R: x.R, E: x.E, inf: x.inf, rec: x.rec })
  }
  return out
}
/** 现有感染最多的那一天和人数；每日新增最多的那一天和人数。day 为 0 说明一开始就在下降，没有高峰 */
export function peak(t: Row[]) {
  let a = t[0], b = t[1] ?? t[0]
  for (const r of t) if (r.I > a.I) a = r
  for (const r of t.slice(1)) if (r.inf > b.inf) b = r
  return { day: a.day, I: a.I, newDay: b.day, newMax: b.inf, has: a.day > 0 }
}
/** 累计感染：最后的 R + I（+ 潜伏），去掉第 0 天就有免疫的 V 人 */
export const total = (t: Row[], V = 0) => { const l = t[t.length - 1]; return l.R + l.I + l.E - V }
/** 推到没有感染者为止的累计感染（推很多天，直到几乎没有感染者） */
export const finalSize = (p: Params) => total(run(p, 5000), p.V ?? 0)
/** 有效传染数：易感者只剩一部分时，一位感染者实际传给的人数 */
export const rt = (R0: number, S: number, n = N) => R0 * S / n
/** 群体免疫的阈值：令 R₀(1 − x) < 1 */
export const threshold = (R0: number) => 1 - 1 / R0
/** 疫苗的保护效力是 e 时要接种的比例 */
export const coverageNeeded = (R0: number, e: number) => threshold(R0) / e
/** 现有感染超过容量的天数 */
export const daysOver = (t: Row[], cap: number) => t.filter(r => r.I > cap).length

// ---------- 由数据反推 ----------
/** 两天的病例数、相隔天数 → 每天的倍数 */
export const ratioFromData = (i1: number, i2: number, days: number) => (i2 / i1) ** (1 / days)
/** 由每天的倍数和传染期反推 R₀：q = 1 + β − γ、R₀ = β/γ 联立。只对本实验室的模型成立 */
export const r0FromRatio = (q: number, D: number) => 1 + (q - 1) * D
/** 一条传播链自己断掉的概率：dist[k] 是“一个人传给 k 个人”的概率，解 x = Σ pₖ xᵏ 的最小正根 */
export function extinction(dist: Record<number, number>) {
  let x = 0
  for (let i = 0; i < 2000; i++) { let y = 0; for (const [k, pk] of Object.entries(dist)) y += pk * x ** Number(k); x = y }
  return x
}

// ---------- 各课的数据 ----------
/** 第 1 课：四种做法 */
export const MEASURES = {
  none: { name: '不采取', c: 10, p: 0.04, D: 5, reds: [13, 37] },
  mask: { name: '戴口罩', c: 10, p: 0.02, D: 5, reds: [37] },
  fewer: { name: '少聚集', c: 5, p: 0.04, D: 5, reds: [13] },
  isolate: { name: '及早隔离', c: 10, p: 0.04, D: 2.5, reds: [13] },
} as const
export type MeasureKey = keyof typeof MEASURES
/** 第 1 课：接触人次 = 每天接触人数 × 传染天数 */
export const contacts = (k: MeasureKey) => MEASURES[k].c * MEASURES[k].D
export const r0Of = (k: MeasureKey) => r0(MEASURES[k].c, MEASURES[k].p, MEASURES[k].D)
/** 三种措施各对应哪一个环节 */
export const LINKS = { source: '传染源', route: '传播途径', host: '易感人群' } as const
export type LinkKey = keyof typeof LINKS
export const LINK_OF: Record<Exclude<MeasureKey, 'none'>, LinkKey> = { mask: 'route', fewer: 'route', isolate: 'source' }

/** 第 2 课：四种病原体，γ 都是 0.2 */
export const G0 = gamma(BASE.D)
export const PATHOGENS = { r2: { R0: 2, b: 0.4 }, r4: { R0: 4, b: 0.8 }, r1: { R0: 1, b: 0.2 }, rh: { R0: 0.5, b: 0.1 } } as const
export type PathKey = keyof typeof PATHOGENS
export const qOf = (k: PathKey) => dailyRatio(PATHOGENS[k].b, G0)
/** 第 2 课：早期模型的人数 */
export const earlyOf = (k: PathKey, n: number) => early(I0, qOf(k), n)

/** 第 3、4 课：R₀ = 2 和 R₀ = 4 的完整模型 */
export const B2: Params = { b: 0.4, g: G0 }
export const B4: Params = { b: 0.8, g: G0 }
export const DAYS3 = 150
/** 一个数四舍五入到一位小数 */
export const r1 = (v: number) => Math.round(v * 10) / 10

/** 第 5 课：接种率和病原体 */
export const COVERS = [0, 0.3, 0.5, 0.75] as const
export const vacParams = (cover: number, R0: 2 | 4): Params => ({ b: R0 === 2 ? 0.4 : 0.8, g: G0, V: cover * N })
/** 没接种的人里被感染的比例 */
export const hitUnvaccinated = (cover: number, R0: 2 | 4) => finalSize(vacParams(cover, R0)) / (N * (1 - cover))
export const EFFICACY = 0.9

/** 第 6 课：四种情况。口罩把 p 降到 0.03、少聚集把 c 降到 8、隔离把 D 缩到 2.5 天，都是示意值 */
export const FLATS = {
  none: { name: '不采取', c: 10, p: 0.04, D: 5 },
  mask: { name: '戴口罩', c: 10, p: 0.03, D: 5 },
  both: { name: '口罩加少聚集', c: 8, p: 0.03, D: 5 },
  isolate: { name: '及早隔离', c: 10, p: 0.04, D: 2.5 },
} as const
export type FlatKey = keyof typeof FLATS
export const flatParams = (k: FlatKey, from?: number): Params => {
  const F = FLATS[k], b = beta(F.c, F.p), g = gamma(F.D)
  return from === undefined ? { b, g } : { b: B2.b, g: G0, from, b2: b }
}
export const CAPACITY = 8000
export const LATE = 35, EARLY_START = 20
export const DAYS6 = 240

/** 第 7 课：两座城的早期病例数（由模型生成的示意数据），后来报告的两个数是自定的示意值 */
export const DATA_DAYS = [0, 5, 10, 15, 20] as const
export const CITY = { a: { name: '甲城', b: 0.4 }, b: { name: '乙城', b: 0.3 } } as const
export type CityKey = keyof typeof CITY
export const cityData = (k: CityKey) => { const t = run({ b: CITY[k].b, g: G0 }, 30); return DATA_DAYS.map(d => Math.round(t[d].I)) }
export const predictA = () => { const t = run(B2, 30); return [Math.round(t[25].I), Math.round(t[30].I)] }
export const LATER = [[25, 700], [30, 1150]] as const

/** 拓展：潜伏期平均 3 天；“十个人里八个谁也没传、两个各传 10 个” */
export const SIGMA = 1 / 3
export const SPREAD = { even: { 2: 1 }, burst: { 0: 0.8, 10: 0.2 } } as const
/** 20 辆大巴的一次结果（固定的示意结果，和断链概率相符）：true 是这条链自己断了 */
export const BUSES = { even: Array.from({ length: 20 }, () => false), burst: [true, true, false, true, true, true, true, true, false, true, true, true, true, true, true, false, true, true, true, true] }

/** 界面上的人数：四舍五入成整数，加千位分隔 */
export const fmt = (v: number) => Math.round(v).toLocaleString('en-US')
export const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`
