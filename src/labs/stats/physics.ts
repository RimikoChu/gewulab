// 统计和概率分布实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 场景单位 1 = 1 m。直径用 mm，偏差、方差、标准差用 μm。取值约定、随机数的用法写在规格卡 docs/specs/stats.md 里。

// ---------- 随机数：全部用固定种子，每次做、自动演示、测试结果都一样 ----------
/** 固定种子的伪随机数（mulberry32）：返回一个函数，每调用一次给出 [0, 1) 里的下一个数 */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** 一个标准正态随机数：先取 u₁ 再取 u₂，z = √(−2 ln(1 − u₁)) × cos(2πu₂) */
export function normal(r: () => number) {
  const u1 = r(), u2 = r()
  return Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2)
}
/** 取整一律四舍五入到最近的整数（.5 往上） */
export const round = (x: number) => Math.floor(x + 0.5)

// ---------- 零件 ----------
/** 标称直径和图纸公差（mm） */
export const NOMINAL = 10, TOL = 0.06
export const LOW = NOMINAL - TOL, HIGH = NOMINAL + TOL
export type Mc = 'A' | 'B' | 'C'
export const MACHINES: Record<Mc, { mu: number; ids: [number, number]; boxes: [number, number] }> = {
  A: { mu: 0, ids: [1, 1000], boxes: [1, 10] },
  B: { mu: 10, ids: [1001, 1600], boxes: [11, 16] },
  C: { mu: 30, ids: [1601, 2000], boxes: [17, 20] },
}
/** 一件零件：编号、机床、箱号、偏差（μm）、直径（mm） */
export interface Pin { id: number; mc: Mc; box: number; dev: number; d: number }
const mcOf = (id: number): Mc => (id <= 1000 ? 'A' : id <= 1600 ? 'B' : 'C')
/** 偏差（μm，整数）换成直径（mm）：先在整数上算再除，免得出现 10.009999 */
export const toMM = (dev: number) => (10000 + dev) / 1000
let POP: Pin[] | null = null
/** 第 1、2 课的总体：rng(2026) 依次生成编号 1–2000，偏差 = 取整(μ + 20z) μm */
export function population(): Pin[] {
  if (POP) return POP
  const r = rng(2026), out: Pin[] = []
  for (let id = 1; id <= 2000; id++) { const mc = mcOf(id), dev = round(MACHINES[mc].mu + 20 * normal(r)); out.push({ id, mc, box: Math.ceil(id / 100), dev, d: toMM(dev) }) }
  return (POP = out)
}
/** 不放回地抽 k 个：j 从 0 到 k − 1，t = j + floor(r() × (n − j))，交换第 j、t 个，取第 j 个 */
export function pick(r: () => number, ids: number[], k: number) {
  const a = ids.slice(), n = a.length, out: number[] = []
  for (let j = 0; j < k; j++) { const t = j + Math.floor(r() * (n - j)); [a[j], a[t]] = [a[t], a[j]]; out.push(a[j]) }
  return out
}
const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const pins = (ids: number[]) => { const P = population(); return ids.map(i => P[i - 1]) }
/** 只拿最上面一箱：编号 1–100 */
export const sampleTopBox = () => pins(span(1, 100))
/** 简单随机抽样：第 n 次用 rng(10 + n)，从 2000 件里不放回抽 100 件 */
export const sampleSimple = (n: number) => pins(pick(rng(10 + n), span(1, 2000), 100))
/** 按比例分配样本量：各层件数 × k ÷ 总数，四舍五入 */
export function allocate(sizes: number[], k: number) { const N = sizes.reduce((a, b) => a + b, 0); return sizes.map(s => round(s * k / N)) }
/** 分层抽样：第 n 次用 rng(20 + n)，同一个随机数发生器依次抽 A 层、B 层、C 层 */
export function sampleStratified(n: number) {
  const r = rng(20 + n), ks = allocate([1000, 600, 400], 100), out: number[] = []
  ;(['A', 'B', 'C'] as Mc[]).forEach((m, i) => out.push(...pick(r, span(...MACHINES[m].ids), ks[i])))
  return pins(out)
}
/** 样本里各机床几件 */
export const countBy = (s: Pin[]) => ({ A: s.filter(p => p.mc === 'A').length, B: s.filter(p => p.mc === 'B').length, C: s.filter(p => p.mc === 'C').length })
/** 第 1 课的抽法 */
export type Method = 'top' | 'simple' | 'strat'
/** 第几次抽样的结果：最上面一箱每次都一样 */
export const sampleOf = (m: Method, n: number) => (m === 'top' ? sampleTopBox() : m === 'simple' ? sampleSimple(n) : sampleStratified(n))
/** 一箱 100 件的平均直径（mm） */
export const boxMean = (box: number) => mean(population().filter(p => p.box === box).map(p => p.d))
/** 一台机床做的零件的平均直径（mm） */
export const machineMean = (m: Mc) => mean(population().filter(p => p.mc === m).map(p => p.d))

// ---------- 数字特征 ----------
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const mean = (xs: number[]) => sum(xs) / xs.length
const sorted = (xs: number[]) => xs.slice().sort((a, b) => a - b)
export function median(xs: number[]) { const s = sorted(xs), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }
/** 方差按教材必修第二册：除以 n */
export function variance(xs: number[]) { const m = mean(xs); return sum(xs.map(x => (x - m) ** 2)) / xs.length }
export const sd = (xs: number[]) => Math.sqrt(variance(xs))
export const range = (xs: number[]) => Math.max(...xs) - Math.min(...xs)
/** 第 p 百分位数：i = n × p%，不是整数取第 ⌈i⌉ 项，是整数取第 i 项和第 i + 1 项的平均 */
export function percentile(xs: number[], p: number) {
  const s = sorted(xs), i = s.length * p / 100, k = Math.round(i)
  if (Math.abs(i - k) < 1e-9) return (s[k - 1] + s[k]) / 2
  return s[Math.ceil(i) - 1]
}

// ---------- 频率分布直方图 ----------
export interface Hist { start: number; width: number; count: number[]; freq: number[]; dens: number[]; n: number }
/** 左闭右开分组：各组的频数、频率、频率 ÷ 组距 */
export function histogram(xs: number[], start: number, width: number, groups: number): Hist {
  const count = Array(groups).fill(0) as number[]
  for (const x of xs) { const i = Math.floor((x - start) / width + 1e-7); if (i >= 0 && i < groups) count[i]++ }
  const n = xs.length
  return { start, width, count, n, freq: count.map(c => c / n), dens: count.map(c => c / n / width) }
}
/** 第 i 组的左端 */
export const edge = (h: Hist, i: number) => h.start + i * h.width
/** 众数的估计：最高矩形的中点 */
export function histMode(h: Hist) { const i = h.freq.indexOf(Math.max(...h.freq)); return edge(h, i) + h.width / 2 }
/** 平均数的估计：Σ 组中值 × 频率 */
export const histMean = (h: Hist) => sum(h.freq.map((f, i) => (edge(h, i) + h.width / 2) * f))
/** 左边面积为 q（0–1）的位置 */
export function histQuantile(h: Hist, q: number) {
  let acc = 0
  for (let i = 0; i < h.freq.length; i++) { if (acc + h.freq[i] >= q - 1e-12) return edge(h, i) + h.width * (q - acc) / h.freq[i]; acc += h.freq[i] }
  return edge(h, h.freq.length)
}
export const histMedian = (h: Hist) => histQuantile(h, 0.5)
export const histPercentile = (h: Hist, p: number) => histQuantile(h, p / 100)
/** 某个位置左边的面积（直方图里） */
export function areaLeft(h: Hist, x: number) {
  let a = 0
  h.freq.forEach((f, i) => { const l = edge(h, i), r = l + h.width; if (x >= r) a += f; else if (x > l) a += f * (x - l) / h.width })
  return a
}
/** 第 2 课的三种组距（mm）：起点都是 9.940 */
export const WIDTHS = { w20: { w: 0.02, n: 7, label: '0.020 mm' }, w40: { w: 0.04, n: 4, label: '0.040 mm' }, w10: { w: 0.01, n: 14, label: '0.010 mm' } } as const
export type WidthKey = keyof typeof WIDTHS
export const HIST_START = 9.94
/** 第 2 课用的数据：第 1 课分层第一次抽到的 100 件 */
export const lesson2Data = () => sampleStratified(1)
export const histOf = (k: WidthKey) => histogram(lesson2Data().map(p => p.d), HIST_START, WIDTHS[k].w, WIDTHS[k].n)

// ---------- 第 3 课：两台机床的首件 ----------
export const FIRST = { A: [9.99, 10.0, 10.0, 10.0, 10.01], C: [9.97, 9.99, 10.0, 10.01, 10.03] } as const
export type FirstKey = keyof typeof FIRST
export const BLANK = 10.2
/** mm 换成和标称值的偏差（μm），算到整数微米附近免得出现 9.999999 */
export const um = (mm: number) => Math.round((mm - NOMINAL) * 1e6) / 1000
/** 一组直径（mm）的方差（μm²）、标准差（μm） */
export const varUm = (xs: readonly number[]) => variance(xs.map(um))
export const sdUm = (xs: readonly number[]) => Math.sqrt(varUm(xs))

// ---------- 第 4 课：二项分布、超几何分布 ----------
export function comb(n: number, k: number) { if (k < 0 || k > n) return 0; let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return Math.round(c) }
export const binomPmf = (n: number, p: number, k: number) => comb(n, k) * p ** k * (1 - p) ** (n - k)
export const binomMean = (n: number, p: number) => n * p
export const binomVar = (n: number, p: number) => n * p * (1 - p)
export const binomCdf = (n: number, p: number, k: number) => sum(Array.from({ length: k + 1 }, (_, i) => binomPmf(n, p, i)))
/** 超几何分布：N 件里 M 件次品，不放回抽 n 件，恰有 k 件次品 */
export const hyperPmf = (N: number, M: number, n: number, k: number) => comb(M, k) * comb(N - M, n - k) / comb(N, n)
export const P_BAD = 0.1
/** 每盒 10 件，每件一个随机数，小于 0.1 是次品：rng(41) 连续 count 盒，返回每盒的次品数和每件是不是次品 */
export function boxes(count: number) {
  const r = rng(41), out: { bad: number; each: boolean[] }[] = []
  for (let b = 0; b < count; b++) { const each = Array.from({ length: 10 }, () => r() < P_BAD); out.push({ bad: each.filter(Boolean).length, each }) }
  return out
}
/** 分布里概率最大的那个 k（最可能的值） */
export const argmax = (xs: number[]) => xs.indexOf(Math.max(...xs))
/** 一串次品数里，次品数为 0、1、…、top 的各有几盒 */
export const tally = (xs: number[], top: number) => Array.from({ length: top + 1 }, (_, k) => xs.filter(x => x === k).length)
/** 第 4 课的三种情形 */
export const CASES = {
  b10: { label: '一盒 10 件', n: 10, kind: 'binom' as const },
  b20: { label: '一盒 20 件', n: 20, kind: 'binom' as const },
  h20: { label: '20 件里抽 10 件', n: 10, kind: 'hyper' as const },
}
export type CaseKey = keyof typeof CASES
/** 情形的理论分布：k = 0…n 的概率 */
export function caseDist(c: CaseKey) {
  const C = CASES[c]
  return Array.from({ length: C.n + 1 }, (_, k) => (C.kind === 'binom' ? binomPmf(C.n, P_BAD, k) : hyperPmf(20, 2, 10, k)))
}

// ---------- 第 5 课：正态分布 ----------
export const normPdf = (x: number, mu: number, s: number) => Math.exp(-(((x - mu) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI))
/** 误差函数：Abramowitz–Stegun 7.1.26，误差小于 1.5 × 10⁻⁷ */
export function erf(x: number) {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a)
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)
  return s * y
}
export const normCdf = (x: number, mu: number, s: number) => 0.5 * (1 + erf((x - mu) / (s * Math.SQRT2)))
export const normBetween = (a: number, b: number, mu: number, s: number) => normCdf(b, mu, s) - normCdf(a, mu, s)
let ZS: number[] | null = null
/** rng(51) 连续生成的 2000 个 z：四种情形共用同一串 */
export function zs() { if (ZS) return ZS; const r = rng(51); return (ZS = Array.from({ length: 2000 }, () => normal(r))) }
/** 一批 2000 件的直径（mm）：μ + σz，不取整 */
export const lot = (mu: number, s: number) => zs().map(z => mu + s * z)
/** 落在 [a, b] 里的件数和比例 */
export function within(xs: number[], a: number, b: number) { const n = xs.filter(x => x >= a && x <= b).length; return { n, p: n / xs.length } }
export const LOTS = {
  normal: { label: '正常', mu: 10, s: 0.02 },
  worn: { label: '刀具磨损', mu: 10.02, s: 0.02 },
  loose: { label: '机床松动', mu: 10, s: 0.03 },
  fresh: { label: '新机床', mu: 10, s: 0.01 },
} as const
export type LotKey = keyof typeof LOTS
/** 全检线的 14 只料槽：9.930 起，每槽 0.010 mm */
export const BIN_START = 9.93, BIN_W = 0.01, BINS = 14
export const lotBins = (k: LotKey) => histogram(lot(LOTS[k].mu, LOTS[k].s), BIN_START, BIN_W, BINS)
/** 三个范围：μ ± σ、± 2σ、± 3σ 里的件数，以及理论概率 */
export function sigmaCounts(k: LotKey) {
  const { mu, s } = LOTS[k], xs = lot(mu, s)
  return [1, 2, 3].map(m => ({ m, ...within(xs, mu - m * s, mu + m * s), theory: normBetween(mu - m * s, mu + m * s, mu, s) }))
}
/** 合格（9.940–10.060）件数、合格率和理论合格率 */
export function passOf(k: LotKey) { const { mu, s } = LOTS[k]; return { ...within(lot(mu, s), LOW, HIGH), theory: normBetween(LOW, HIGH, mu, s) } }

// ---------- 第 6 课：回归直线 ----------
/** 五组数据：x 已加工（百件），y 直径偏大（μm） */
export const PAIRS: [number, number][] = [[2, 3], [4, 6], [6, 8], [8, 13], [10, 15]]
export function corr(p: [number, number][]) {
  const mx = mean(p.map(q => q[0])), my = mean(p.map(q => q[1]))
  const sxy = sum(p.map(([x, y]) => (x - mx) * (y - my))), sxx = sum(p.map(([x]) => (x - mx) ** 2)), syy = sum(p.map(([, y]) => (y - my) ** 2))
  return sxy / Math.sqrt(sxx * syy)
}
export function leastSquares(p: [number, number][]) {
  const mx = mean(p.map(q => q[0])), my = mean(p.map(q => q[1]))
  const b = sum(p.map(([x, y]) => (x - mx) * (y - my))) / sum(p.map(([x]) => (x - mx) ** 2))
  return { b, a: my - b * mx, mx, my }
}
export const residuals = (p: [number, number][], b: number, a: number) => p.map(([x, y]) => y - (b * x + a))
export const sse = (p: [number, number][], b: number, a: number) => sum(residuals(p, b, a).map(e => e * e))
const LS = leastSquares(PAIRS)
export const LINES = {
  l1: { label: 'y = x + 3', b: 1, a: 3 },
  l2: { label: 'y = 1.5x', b: 1.5, a: 0 },
  ls: { label: '最小二乘线', b: LS.b, a: LS.a },
} as const
export type LineKey = keyof typeof LINES
/** 换刀线（μm）和对应的 x */
export const CHANGE_AT = 20
export const changeX = () => (CHANGE_AT - LS.a) / LS.b
/** 直线方程写成字：y = bx + a */
export function lineText(b: number, a: number, hat = false) {
  const y = hat ? 'ŷ' : 'y', bs = Math.abs(b - 1) < 1e-9 ? '' : num(b, 2), as = Math.abs(a) < 1e-9 ? '' : a > 0 ? ` + ${num(a, 2)}` : ` − ${num(-a, 2)}`
  return `${y} = ${bs}x${as}`
}

// ---------- 第 7 课：列联表和独立性检验 ----------
export const chi2 = (a: number, b: number, c: number, d: number) => { const n = a + b + c + d; return n * (a * d - b * c) ** 2 / ((a + b) * (c + d) * (a + c) * (b + d)) }
/** 教材临界值表：α 和 x_α */
export const CRITICAL: [number, number][] = [[0.1, 2.706], [0.05, 3.841], [0.01, 6.635], [0.005, 7.879], [0.001, 10.828]]
/** 看板上只画这三道 */
export const SHOWN: [number, number][] = [[0.05, 3.841], [0.01, 6.635], [0.001, 10.828]]
/** 每班抽 n 件：白班次品率 5%，夜班 13% */
export function table(n: number) { const b = n * 0.05, d = n * 0.13; return { a: n - Math.round(b), b: Math.round(b), c: n - Math.round(d), d: Math.round(d) } }
export const SIZES = { n100: 100, n200: 200, n400: 400 } as const
export type SizeKey = keyof typeof SIZES
/** “假如无关”时四格的件数：行合计 × 列合计 ÷ 总数 */
export function expected(t: { a: number; b: number; c: number; d: number }) {
  const n = t.a + t.b + t.c + t.d, r1 = t.a + t.b, r2 = t.c + t.d, c1 = t.a + t.c, c2 = t.b + t.d
  return { a: r1 * c1 / n, b: r1 * c2 / n, c: r2 * c1 / n, d: r2 * c2 / n }
}
/** 越过了哪一道（看板上的三道里最严的那一道）：返回 α，一道都没过返回 null */
export function passed(x: number) { const hit = SHOWN.filter(([, c]) => x >= c); return hit.length ? hit[hit.length - 1][0] : null }
/** 分拣顺序：n 件里 bad 件次品，次品均匀地夹在合格品中间。返回每一件是不是次品 */
export function sortOrder(n: number, bad: number) { return Array.from({ length: n }, (_, i) => Math.floor((i + 1) * bad / n) > Math.floor(i * bad / n)) }

// ---------- 拓展：全概率、贝叶斯、钉板 ----------
export const SHARES = [0.5, 0.3, 0.2], RATES = [0.01, 0.02, 0.05]
export const totalProb = (sh: number[], ra: number[]) => sum(sh.map((s, i) => s * ra[i]))
export const bayes = (sh: number[], ra: number[], i: number) => sh[i] * ra[i] / totalProb(sh, ra)
/** 钉板：rng(61)，每颗钢珠碰 rows 次钉，随机数小于 0.5 往右一格。返回每颗落进第几格 */
export function galtonBalls(rows: number, balls: number) {
  const r = rng(61)
  return Array.from({ length: balls }, () => { let k = 0; for (let j = 0; j < rows; j++) if (r() < 0.5) k++; return k })
}
export const galton = (rows: number, balls: number) => tally(galtonBalls(rows, balls), rows)
/** 每颗钢珠碰过每一排钉以后，往右走了几格（和 galtonBalls 用同一串随机数）：画钢珠下落的路径用 */
export function galtonPaths(rows: number, balls: number) {
  const r = rng(61)
  return Array.from({ length: balls }, () => { let k = 0; const path = [0]; for (let j = 0; j < rows; j++) { if (r() < 0.5) k++; path.push(k) } return path })
}
/** 钉板盖上的曲线：N(5, 2.5) 的密度乘颗数 */
export const galtonCurve = (x: number, balls: number) => balls * normPdf(x, 5, Math.sqrt(2.5))
/** 1000 颗的理论值：1000 × C(10, k) ÷ 1024 */
export const galtonTheory = (balls: number) => Array.from({ length: 11 }, (_, k) => balls * binomPmf(10, 0.5, k))

// ---------- 显示 ----------
/** 保留 d 位小数 */
export const fmt = (x: number, d: number) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d)
/** 最多保留 d 位小数，去掉末尾的 0：1.55、0.3 */
export const num = (x: number, d: number) => String(+fmt(x, d))
/** 带正负号的数：+3、−2 */
export const sgn = (x: number, d = 0) => (x > 0.5 * 10 ** -d ? '+' : x < -0.5 * 10 ** -d ? '−' : '') + fmt(Math.abs(x), d)
/** 百分数，保留两位 */
export const pct = (p: number) => `${(p * 100).toFixed(2)}%`
