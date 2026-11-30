// 元素周期律实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/periodic.md 里：原子半径用 nm，相对原子质量按规格卡各课的数据表。

// ---------- 元素表 ----------
/** 1~118 号元素的符号 */
export const SYMBOLS = ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr ' +
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg ' +
  'Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' ')
/** 1~103 号元素的中文名（104 号以后的用字很多系统字体里没有，墙上只写符号） */
export const NAMES = ('氢氦锂铍硼碳氮氧氟氖钠镁铝硅磷硫氯氩钾钙钪钛钒铬锰铁钴镍铜锌镓锗砷硒溴氪铷锶钇锆铌钼锝钌铑钯银镉铟锡锑碲碘氙铯钡镧铈镨钕' +
  '钷钐铕钆铽镝钬铒铥镱镥铪钽钨铼锇铱铂金汞铊铅铋钋砹氡钫镭锕钍镤铀镎钚镅锔锫锎锿镄钔锘铹').split('')
export const sym = (Z: number) => SYMBOLS[Z - 1]
export const cname = (Z: number) => NAMES[Z - 1] ?? ''

/** 各周期末尾的稀有气体的原子序数 */
export const NOBLE = [2, 10, 18, 36, 54, 86, 118]
/** 第 n 周期有几种元素 */
export const periodLength = (n: number) => NOBLE[n - 1] - (n > 1 ? NOBLE[n - 2] : 0)
/** 原子序数在第几周期 */
export const periodOf = (Z: number) => NOBLE.findIndex(n => Z <= n) + 1

/**
 * 元素在墙上的哪一格：row 1~7 是主表的七行，col 1~18 是十八列；
 * 镧系、锕系（第六、七周期第 3 列里的 15 种）放在主表下面单列的两行，row 记 8、9，col 3~17。
 */
export function cellOf(Z: number): { row: number; col: number } {
  const p = periodOf(Z), i = Z - (p > 1 ? NOBLE[p - 2] : 0)
  if (p === 1) return { row: 1, col: Z === 1 ? 1 : 18 }
  if (p <= 3) return { row: p, col: i <= 2 ? i : i + 10 }
  if (p <= 5) return { row: p, col: i }
  if (i <= 2) return { row: p, col: i }
  if (i <= 17) return { row: p + 2, col: i }
  return { row: p, col: i - 14 }
}
/** 主族和 0 族在哪几列 */
export const MAIN_COLS = [1, 2, 13, 14, 15, 16, 17]
export type Kind = 'main' | 'trans' | 'noble' | 'f'
export function kindOf(Z: number): Kind {
  const { row, col } = cellOf(Z)
  if (row > 7) return 'f'
  if (col === 18) return 'noble'
  return MAIN_COLS.includes(col) ? 'main' : 'trans'
}

// ---------- 第 1 课：电子一层层排 ----------
export const SHELL_NAMES = ['K', 'L', 'M', 'N', 'O', 'P']
/** 第 n 层最多容纳的电子数：2n² */
export const capacity = (n: number) => 2 * n * n
/** 21 号以后只预置稀有气体，和第 4、5 课要画的溴、碘、铷、铯 */
const PRESET: Record<number, number[]> = {
  36: [2, 8, 18, 8], 54: [2, 8, 18, 18, 8], 86: [2, 8, 18, 32, 18, 8],
  35: [2, 8, 18, 7], 53: [2, 8, 18, 18, 7], 37: [2, 8, 18, 8, 1], 55: [2, 8, 18, 18, 8, 1],   // 溴、碘、铷、铯：教材里卤素、碱金属原子结构的表
}
/**
 * 各层电子数（1~20 号，以及六种稀有气体）。电子由内向外排，每层不超过 2n²；
 * 排到某一层时如果它就是最外层，又超过 8 个（K 层是 2 个），多出来的放到下一层。
 */
export function shells(Z: number): number[] {
  if (PRESET[Z]) return [...PRESET[Z]]
  if (Z < 1 || Z > 20) throw new Error(`shells 只算 1~20 号和稀有气体：${Z}`)
  const out: number[] = []
  let left = Z
  for (let n = 1; left > 0; n++) {
    const cap = capacity(n), max = n === 1 ? 2 : 8
    let put = Math.min(cap, left)
    if (put === left && put > max) put = max            // 这一层会是最外层：不能超过 8 个
    out.push(put); left -= put
  }
  return out
}
export type ShellRule = 'capacity' | 'outer' | 'inner'
/** 一组各层电子数合不合规则：不合时给出违反了哪一条、是哪一层（从 1 数） */
export function validShells(arr: number[]): { ok: true } | { ok: false; rule: ShellRule; layer: number } {
  for (let i = 0; i < arr.length; i++) if (arr[i] > capacity(i + 1)) return { ok: false, rule: 'capacity', layer: i + 1 }
  // 先排里层：K、L 层没排满，外面就不能有电子（前 20 号适用）
  for (let i = 0; i < Math.min(2, arr.length - 1); i++) if (arr[i] < capacity(i + 1)) return { ok: false, rule: 'inner', layer: i + 1 }
  const last = arr.length - 1, max = last === 0 ? 2 : 8
  if (arr[last] > max) return { ok: false, rule: 'outer', layer: last + 1 }
  return { ok: true }
}
/** 第 1 课的五种元素 */
export const L1_ELEMENTS = { na: 11, cl: 17, ar: 18, k: 19, ca: 20 } as const
export type L1Key = keyof typeof L1_ELEMENTS

// ---------- 第 2 课：排进周期表 ----------
export const GROUP_NAMES = ['ⅠA', 'ⅡA', 'ⅢA', 'ⅣA', 'ⅤA', 'ⅥA', 'ⅦA']
const CN_NUM = ['一', '二', '三', '四', '五', '六', '七']
export const periodName = (p: number) => `第${CN_NUM[p - 1]}周期`
/** 族的写法：主族 ⅠA~ⅦA，稀有气体 0 族 */
export const groupName = (g: number) => g === 0 ? '0 族' : `第 ${GROUP_NAMES[g - 1]} 族`
/** 主族和 0 族元素的位置：周期，和族（主族 1~7，0 族记 0）。用它和前后两种稀有气体的差数定族；副族返回 null */
export function locate(Z: number): { period: number; group: number } | null {
  const p = periodOf(Z), next = NOBLE[p - 1], prev = p > 1 ? NOBLE[p - 2] : 0
  if (Z === next) return { period: p, group: 0 }
  if (Z - prev <= 2) return { period: p, group: Z - prev }
  const d = next - Z
  if (d <= 5) return { period: p, group: 8 - d }
  return null
}
/** 由位置推结构：周期序数 = 电子层数，主族序数 = 最外层电子数（前四周期主族） */
export function atPosition(period: number, group: number): { Z: number; shells: number[] } {
  const prev = period > 1 ? NOBLE[period - 2] : 0, next = NOBLE[period - 1]
  const Z = group === 0 ? next : group <= 2 ? prev + group : next - (8 - group)
  return { Z, shells: shells(Z) }
}

// ---------- 第 3 课：核素 ----------
/** 质量数 A = Z + N */
export const massNumber = (Z: number, N: number) => Z + N
/** 元素的相对原子质量：各核素的相对原子质量按丰度加权平均 */
export const averageMass = (isotopes: { mass: number; abundance: number }[]) => isotopes.reduce((s, x) => s + x.mass * x.abundance, 0)
/** 氯的两种核素：相对原子质量和丰度（规格卡第 3 课） */
export const CL_ISOTOPES = [{ A: 35, mass: 34.969, abundance: 0.7577 }, { A: 37, mass: 36.966, abundance: 0.2423 }]
/** 第 3 课的三种元素：质子数、开始时的中子数、最多加到几个中子 */
export const L3_ELEMENTS = { h: { Z: 1, N0: 0, max: 2 }, c: { Z: 6, N0: 6, max: 8 }, cl: { Z: 17, N0: 18, max: 18 } } as const
export type L3Key = keyof typeof L3_ELEMENTS
/** 核素的名字：氢的三种有专名 */
export const nuclideName = (Z: number, A: number) => Z === 1 ? ['氕', '氘', '氚'][A - 1] : `${cname(Z)}-${A}`

// ---------- 第 4、6、7 课：原子半径 ----------
/** 原子半径（nm），教材表里的数；稀有气体不列 */
export const RADIUS: Record<number, number> = {
  1: 0.037, 3: 0.152, 4: 0.089, 5: 0.082, 6: 0.077, 7: 0.075, 8: 0.074, 9: 0.071,
  11: 0.186, 12: 0.160, 13: 0.143, 14: 0.117, 15: 0.110, 16: 0.102, 17: 0.099,
  19: 0.227, 37: 0.248, 55: 0.265,
}
export const radius = (Z: number) => RADIUS[Z]
/** 一串数是递增、递减还是不单调；不单调时指出哪几处反过来了（下标从 1 起，指后一个） */
export function trend(values: number[]): { dir: 'up' | 'down' | 'mixed'; except: number[] } {
  let up = 0, down = 0
  for (let i = 1; i < values.length; i++) { if (values[i] > values[i - 1]) up++; else if (values[i] < values[i - 1]) down++ }
  const dir = down === 0 ? 'up' : up === 0 ? 'down' : 'mixed'
  const major = up >= down ? 1 : -1
  const except = dir === 'mixed' ? values.flatMap((v, i) => i > 0 && Math.sign(v - values[i - 1]) === -major ? [i] : []) : []
  return { dir, except }
}

// ---------- 第 4 课：碱金属 ----------
/** 锂、钠、钾和水反应：剧烈程度的档位（1 较慢、2 剧烈、3 更剧烈）和方程式 */
export const ALKALI = {
  li: { Z: 3, level: 1, eq: '2Li + 2H₂O = 2LiOH + H₂↑' },
  na: { Z: 11, level: 2, eq: '2Na + 2H₂O = 2NaOH + H₂↑' },
  k: { Z: 19, level: 3, eq: '2K + 2H₂O = 2KOH + H₂↑' },
} as const
export type AlkaliKey = keyof typeof ALKALI
/** 金属性由强到弱的顺序（原子序数）：同主族从上到下增强，同周期从左到右减弱 */
export function metallicRank(Zs: number[]): number[] {
  const same = Zs.every(z => cellOf(z).col === cellOf(Zs[0]).col)
  return [...Zs].sort((a, b) => same ? b - a : a - b)
}

// ---------- 第 5 课：卤素 ----------
export const HALOGENS = { F: 9, Cl: 17, Br: 35, I: 53 } as const
export type Halogen = keyof typeof HALOGENS
/** 卤素单质 X₂ 能不能把 Y 从它的盐溶液里置换出来：周期表里靠上的能置换靠下的 */
export const displaces = (x: Halogen, y: Halogen) => HALOGENS[x] < HALOGENS[y]
/** 第 5 课的三支试管 */
export const TUBES = {
  clbr: { x: 'Cl' as Halogen, y: 'Br' as Halogen, name: '氯水 + 溴化钾', eq: 'Cl₂ + 2Br⁻ = Br₂ + 2Cl⁻', to: '橙黄色' },
  cli: { x: 'Cl' as Halogen, y: 'I' as Halogen, name: '氯水 + 碘化钾', eq: 'Cl₂ + 2I⁻ = I₂ + 2Cl⁻', to: '棕黄色' },
  bri: { x: 'Br' as Halogen, y: 'I' as Halogen, name: '溴水 + 碘化钾', eq: 'Br₂ + 2I⁻ = I₂ + 2Br⁻', to: '棕黄色' },
}
export type TubeKey = keyof typeof TUBES
/** 卤素单质和氢气化合的条件、氢化物的稳定性（规格卡第 5 课的表） */
export const H2_COND: Record<Halogen, { cond: string; hx: string; look: string }> = {
  F: { cond: '暗处剧烈化合并爆炸', hx: 'HF 很稳定', look: '淡黄绿色气体' },
  Cl: { cond: '光照或点燃', hx: 'HCl 较稳定', look: '黄绿色气体' },
  Br: { cond: '加热至一定温度', hx: 'HBr 不如 HCl 稳定', look: '深红棕色液体' },
  I: { cond: '不断加热才缓慢反应', hx: 'HI 不稳定', look: '紫黑色固体' },
}

// ---------- 第 6、7 课：化合价 ----------
/** 最高正化合价和最低负化合价（3~17 号的主族元素，稀有气体返回 null）。最高正价 = 最外层电子数（O、F 没有）；非金属的最低负价 = 最外层电子数 − 8 */
export function valence(Z: number): { max: number | null; min: number | null } | null {
  if (Z < 3 || Z > 17 || NOBLE.includes(Z)) return null
  const s = shells(Z), outer = s[s.length - 1]
  return { max: Z === 8 || Z === 9 ? null : outer, min: outer >= 4 ? outer - 8 : null }
}
/** 第三周期各元素最高价氧化物对应的水化物（规格卡第 6 课） */
export const HYDROXIDE: Record<number, { f: string; kind: string }> = {
  11: { f: 'NaOH', kind: '强碱' }, 12: { f: 'Mg(OH)₂', kind: '中强碱' }, 13: { f: 'Al(OH)₃', kind: '两性' },
  14: { f: 'H₂SiO₃', kind: '弱酸' }, 15: { f: 'H₃PO₄', kind: '中强酸' }, 16: { f: 'H₂SO₄', kind: '强酸' }, 17: { f: 'HClO₄', kind: '比 H₂SO₄ 强' },
}
/** 四种酸按酸性从弱到强（原子序数从小到大就是从弱到强） */
export const ACIDS = [14, 15, 16, 17]
/** 第 6 课的四个实验 */
export const L6_EXP = { mg: '镁和水', al: '氢氧化铝', mgoh: '氢氧化镁', acid: '四种酸' } as const
export type L6Key = keyof typeof L6_EXP
/** 两种氢氧化物遇酸、遇碱溶不溶：氢氧化铝是两性氢氧化物，都溶；氢氧化镁只溶于酸 */
export const dissolves = (k: 'al' | 'mgoh', reagent: 'acid' | 'base') => reagent === 'acid' || k === 'al'

// ---------- 第 7 课：用邻居预测 ----------
/** 用上、下、左、右四个邻居的某个量求平均 */
export const predictByNeighbors = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length
/** 32 号锗的四个邻居和锗本身（规格卡第 7 课的表）：相对原子质量、密度 g/cm³ */
export const GE = {
  Z: 32,
  neighbors: [
    { Z: 14, at: '上', mass: 28.1, rho: 2.33 }, { Z: 50, at: '下', mass: 118.7, rho: 7.31 },
    { Z: 31, at: '左', mass: 69.7, rho: 5.91 }, { Z: 33, at: '右', mass: 74.9, rho: 5.73 },
  ],
  mass: 72.6, rho: 5.32,
}
export const gePredict = () => ({ mass: predictByNeighbors(GE.neighbors.map(n => n.mass)), rho: predictByNeighbors(GE.neighbors.map(n => n.rho)) })
/** 四舍五入到 d 位小数（先加一点点，免得 72.85 这种数被二进制误差舍成 72.8） */
export const fix = (v: number, d: number) => (Math.round(v * 10 ** d + 1e-9 * Math.sign(v)) / 10 ** d).toFixed(d)

/** 曲线屏上的两条曲线：1~18 号的原子半径（稀有气体不画），3~17 号的最高正价、最低负价 */
export function radiusSeries() { return Object.keys(RADIUS).map(Number).filter(z => z <= 18).map(z => [z, RADIUS[z]] as [number, number]) }
export function valenceSeries() {
  const max: [number, number][] = [], min: [number, number][] = []
  for (let z = 3; z <= 17; z++) { const v = valence(z); if (!v) continue; if (v.max !== null) max.push([z, v.max]); if (v.min !== null) min.push([z, v.min]) }
  return { max, min }
}

// ---------- 拓展 ----------
/** 七个周期的元素种数累加 */
export const cumulative = (n: number) => Array.from({ length: n }, (_, i) => periodLength(i + 1)).reduce((s, v) => s + v, 0)
/** 金属和非金属分界线：沿着这几种元素的格子描（B、Si、As、Te、At 一侧和 Al、Ge、Sb、Po 一侧之间） */
export const BORDER_LEFT = [13, 32, 51, 84]
export const BORDER_RIGHT = [5, 14, 33, 52, 85]
/** 导电性的定性比较（示意） */
export const CONDUCT = { cu: { name: '铜片', glow: 1, word: '灯亮' }, si: { name: '硅片', glow: 0.25, word: '灯微亮' }, s: { name: '硫块', glow: 0, word: '灯不亮' } } as const
export type ConductKey = keyof typeof CONDUCT
