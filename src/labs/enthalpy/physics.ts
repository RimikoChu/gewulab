// 化学反应与热能实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/enthalpy.md 里：25 ℃、101 kPa；ΔH 单位 kJ/mol，放热为负；稀溶液密度 1 g/cm³、比热容 4.18 J/(g·℃)。

/** 稀溶液（和水）的比热容，J/(g·℃) */
export const C_W = 4.18
/** 相对原子质量 */
export const AR = { H: 1, C: 12, O: 16, Mg: 24 } as const

/** Q = cmΔt：比热容 J/(g·℃)、质量 g、温度变化 ℃ → 热量 J */
export const heat = (c: number, m: number, dt: number) => c * m * dt

/** 保留到某一位小数，免得 0.1 + 0.2 这类浮点尾巴进界面 */
export const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d
/** 带正负号的写法：+180、−183（负号用真正的减号） */
export const signed = (x: number, d = 0) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d)
/** 科学记数法：1.21×10⁷ */
export function sci(x: number, d = 2) {
  if (x === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(x))), m = x / 10 ** e
  const sup = String(e).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] ?? '⁻').join('')
  return `${m.toFixed(d)}×10${sup}`
}

// ---------- 第 1 课 放热和吸热 ----------
export const MG_HCL = { vol: 50, m: 50, t1: 20.0, dt: 11.2, mg: 0.12 }
/** 镁的物质的量（mol） */
export const molMg = () => MG_HCL.mg / AR.Mg
/** 溶液吸收的热（J）：不计烧杯和镁条吸的热、不计散热 */
export const mgHeat = () => heat(C_W, MG_HCL.m, MG_HCL.dt)

// ---------- 第 2 课 断键和成键 ----------
/** 键能（kJ/mol） */
export const BOND = { 'H—H': 436, 'Cl—Cl': 243, 'H—Cl': 431, 'O=O': 498, 'H—O': 463, 'N≡N': 946, 'N—O': 632 } as const
export type BondKey = keyof typeof BOND
export type Bonds = [BondKey, number][]
/** 断开（或形成）这些键的总能量（kJ） */
export const bondSum = (bonds: Bonds) => bonds.reduce((s, [b, n]) => s + BOND[b] * n, 0)
/** 用键能估算反应热（kJ/mol）：反应物的键能总和 − 生成物的键能总和 */
export const dhFromBonds = (broken: Bonds, formed: Bonds) => bondSum(broken) - bondSum(formed)

/** 原子：画面里的颜色、半径（相对） */
export const ATOM = { H: { color: '#f2f3f4', r: 0.62 }, Cl: { color: '#5fbf4a', r: 1.0 }, O: { color: '#e0473a', r: 0.86 }, N: { color: '#3d6fd6', r: 0.9 } } as const
export type El = keyof typeof ATOM
/** 一个分子：几个原子，和它们之间的键（原子序号、键名、几重键） */
export interface Mol { atoms: El[]; bonds: [number, number, BondKey, number][]; name: string }
const H2: Mol = { atoms: ['H', 'H'], bonds: [[0, 1, 'H—H', 1]], name: 'H₂' }
const CL2: Mol = { atoms: ['Cl', 'Cl'], bonds: [[0, 1, 'Cl—Cl', 1]], name: 'Cl₂' }
const O2: Mol = { atoms: ['O', 'O'], bonds: [[0, 1, 'O=O', 2]], name: 'O₂' }
const N2: Mol = { atoms: ['N', 'N'], bonds: [[0, 1, 'N≡N', 3]], name: 'N₂' }
const HCL: Mol = { atoms: ['H', 'Cl'], bonds: [[0, 1, 'H—Cl', 1]], name: 'HCl' }
const H2O: Mol = { atoms: ['O', 'H', 'H'], bonds: [[0, 1, 'H—O', 1], [0, 2, 'H—O', 1]], name: 'H₂O' }
const NO: Mol = { atoms: ['N', 'O'], bonds: [[0, 1, 'N—O', 2]], name: 'NO' }
export const RXN = {
  hcl: { label: 'H₂ + Cl₂', eq: 'H₂(g) + Cl₂(g) = 2HCl(g)', left: [H2, CL2], right: [HCL, HCL], broken: [['H—H', 1], ['Cl—Cl', 1]] as Bonds, formed: [['H—Cl', 2]] as Bonds },
  h2o: { label: '2H₂ + O₂', eq: '2H₂(g) + O₂(g) = 2H₂O(g)', left: [H2, H2, O2], right: [H2O, H2O], broken: [['H—H', 2], ['O=O', 1]] as Bonds, formed: [['H—O', 4]] as Bonds },
  no: { label: 'N₂ + O₂', eq: 'N₂(g) + O₂(g) = 2NO(g)', left: [N2, O2], right: [NO, NO], broken: [['N≡N', 1], ['O=O', 1]] as Bonds, formed: [['N—O', 2]] as Bonds },
} as const
export type RxnKey = keyof typeof RXN
export const rxnBroken = (k: RxnKey) => bondSum(RXN[k].broken)
export const rxnFormed = (k: RxnKey) => bondSum(RXN[k].formed)
export const rxnDH = (k: RxnKey) => dhFromBonds(RXN[k].broken, RXN[k].formed)
/** 一组键写成算式：2 × 436 + 498 */
export const bondExpr = (bonds: Bonds) => bonds.map(([b, n]) => (n > 1 ? `${n} × ${BOND[b]}` : String(BOND[b]))).join(' + ')

// ---------- 第 3 课 热化学方程式 ----------
/** 系数加倍：ΔH 跟着乘 k */
export const scaleDH = (dh: number, k: number) => dh * k
/** 反过来写：数值不变，符号相反 */
export const reverseDH = (dh: number) => -dh
/** 盖斯定律：方程式乘上倍数（反写取负）再相加，ΔH 跟着相加 */
export const hess = (steps: { dh: number; k: number }[]) => steps.reduce((s, x) => s + x.dh * x.k, 0)

export const H2_BURN_L = -285.8   // H₂(g) + ½O₂(g) = H₂O(l)，氢气的燃烧热
export const VAPOR = 44.0         // H₂O(l) = H₂O(g)
export const H2_BURN_G = -241.8   // H₂(g) + ½O₂(g) = H₂O(g)
/** 大屏上的方程式：三个开关（系数加倍、水改成气态、反过来写）叠加，共八种 */
export interface EqState { double: boolean; gas: boolean; reverse: boolean }
export function thermoEq(s: EqState) {
  const per = s.gas ? hess([{ dh: H2_BURN_L, k: 1 }, { dh: VAPOR, k: 1 }]) : H2_BURN_L   // 每摩尔氢气
  let dh = scaleDH(per, s.double ? 2 : 1)
  if (s.reverse) dh = reverseDH(dh)
  const w = `H₂O(${s.gas ? 'g' : 'l'})`
  const left = s.double ? ['2H₂(g)', 'O₂(g)'] : ['H₂(g)', '½O₂(g)'], right = [s.double ? `2${w}` : w]
  const [a, b] = s.reverse ? [right, left] : [left, right]
  return { lhs: a.join(' + '), rhs: b.join(' + '), dh: round(dh, 1) }
}
/** 1 g 氢气完全燃烧生成液态水放出的热（kJ） */
export const h2PerGram = () => round(-H2_BURN_L / (2 * AR.H), 1)

// ---------- 第 4 课 测中和反应的反应热 ----------
export const NEUT = {
  acid: { vol: 50, c: 0.50 }, base: { vol: 50, c: 0.55 },
  t1: 20.0,
  peaks: [23.4, 23.3, 23.5],     // 三次的最高温度（盖好杯盖），自定的示意数据
  open: 23.0,                    // 不盖杯盖那一次的最高温度
  known: -57.3,                  // 公认值
  mass: 100,                     // 溶液总质量 g（密度按 1 g/cm³）
}
/** 生成水的物质的量（mol）：盐酸全部反应，按盐酸算 */
export const nWater = () => NEUT.acid.vol / 1000 * NEUT.acid.c
export const nBase = () => NEUT.base.vol / 1000 * NEUT.base.c
/** 几次温升的平均值 */
export const meanDt = (list: number[]) => list.reduce((s, x) => s + x, 0) / list.length
/** ΔH = −c·m·Δt / n（kJ/mol） */
export const neutralizationDH = (dt: number, mSolution: number, n: number) => -heat(C_W, mSolution, dt) / 1000 / n
/** 每一次的温升 */
export const neutRises = () => NEUT.peaks.map(p => round(p - NEUT.t1, 1))
export const neutMean = () => round(meanDt(neutRises()), 1)
/** 温度–时间曲线：混合后 t 秒的读数（示意，先陡升、到顶、极慢回落）。peak 最高温度，lid 盖没盖 */
export function neutCurve(t: number, peak: number, lid: boolean) {
  if (t <= 0) return NEUT.t1
  const rise = 1 - Math.exp(-t / 5.5), top = 28
  const k = t < top ? rise / (1 - Math.exp(-top / 5.5)) : 1
  const fall = t < top ? 0 : (t - top) * (lid ? 0.004 : 0.012)
  return NEUT.t1 + (peak - NEUT.t1) * Math.min(1, k) - fall
}

// ---------- 第 5 课 盖斯定律 ----------
export const HESS = {
  co: {
    label: '碳和一氧化碳',
    top: 'C(s) + O₂(g)', mid: 'CO(g) + ½O₂(g)', bottom: 'CO₂(g)',
    direct: { eq: 'C(s) + O₂(g) = CO₂(g)', dh: -393.5 },
    known: { eq: 'CO(g) + ½O₂(g) = CO₂(g)', dh: -283.0 },
    target: 'C(s) + ½O₂(g) = CO(g)',
  },
  diamond: {
    label: '石墨和金刚石',
    top: 'C(金刚石, s) + O₂(g)', mid: 'C(石墨, s) + O₂(g)', bottom: 'CO₂(g)',
    direct: { eq: 'C(金刚石, s) + O₂(g) = CO₂(g)', dh: -395.4 },
    known: { eq: 'C(石墨, s) + O₂(g) = CO₂(g)', dh: -393.5 },
    target: 'C(石墨, s) = C(金刚石, s)',
  },
  water: {
    label: '液态水和水蒸气',
    top: 'H₂(g) + ½O₂(g)', mid: 'H₂O(g)', bottom: 'H₂O(l)',
    direct: { eq: 'H₂(g) + ½O₂(g) = H₂O(l)', dh: -285.8 },
    known: { eq: 'H₂(g) + ½O₂(g) = H₂O(g)', dh: -241.8 },
    target: 'H₂O(l) = H₂O(g)',
  },
} as const
export type HessKey = keyof typeof HESS
/**
 * 每一组要求的那一步：
 * 碳和一氧化碳：目标 = 一步到位 − 已知的第二步（第二步反过来写再相加）；
 * 石墨和金刚石：目标 = 石墨燃烧 − 金刚石燃烧；液态水和水蒸气：目标 = 生成水蒸气 − 生成液态水。
 */
export function hessTarget(k: HessKey) {
  const g = HESS[k]
  if (k === 'co') return round(hess([{ dh: g.direct.dh, k: 1 }, { dh: g.known.dh, k: -1 }]), 1)
  return round(hess([{ dh: g.known.dh, k: 1 }, { dh: g.direct.dh, k: -1 }]), 1)
}
/**
 * 能量台阶的三层（以最高一层为 0，kJ/mol）和哪一步是要求的：
 * 碳、石墨两组已知的是第二步（中间一层到最低一层），要求第一步；水那一组已知的是第一步（生成水蒸气），要求第二步。
 */
export function hessLevels(k: HessKey) {
  const g = HESS[k], bottom = g.direct.dh
  if (k === 'water') return { mid: g.known.dh, bottom, unknown: 'second' as const, step1: g.known.dh, step2: round(bottom - g.known.dh, 1) }
  const mid = round(bottom - g.known.dh, 1)
  return { mid, bottom, unknown: 'first' as const, step1: mid, step2: g.known.dh }
}

// ---------- 第 6 课 燃烧热和选燃料 ----------
/** 燃烧热（kJ/mol）、摩尔质量、液态密度（g/cm³，待核实，界面不显示数值） */
export const FUELS = {
  h2: { name: '氢气', eq: 'H₂(g) + ½O₂(g) = H₂O(l)', dhc: 285.8, M: 2, rho: 0.071 },
  ch4: { name: '甲烷', eq: 'CH₄(g) + 2O₂(g) = CO₂(g) + 2H₂O(l)', dhc: 890.3, M: 16, rho: 0.42 },
  etoh: { name: '乙醇', eq: 'C₂H₅OH(l) + 3O₂(g) = 2CO₂(g) + 3H₂O(l)', dhc: 1366.8, M: 46, rho: 0.789 },
  c: { name: '碳', eq: 'C(s) + O₂(g) = CO₂(g)', dhc: 393.5, M: 12, rho: 0 },
} as const
export type FuelKey = keyof typeof FUELS
/** 每克放热（kJ/g） */
export const perGram = (dhc: number, M: number) => dhc / M
/** 每升放热（kJ/L）：每克放热 × 1000ρ */
export const perLitre = (pg: number, rho: number) => pg * 1000 * rho
export const fuelPerGram = (k: FuelKey) => round(perGram(FUELS[k].dhc, FUELS[k].M), 1)
export const fuelPerLitre = (k: FuelKey) => (FUELS[k].rho ? perLitre(fuelPerGram(k), FUELS[k].rho) : 0)

// ---------- 第 7 课 一次点火放多少热 ----------
export const IGNITE_DH = -483.6   // 2H₂(g) + O₂(g) = 2H₂O(g)
const MH2 = 2 * AR.H, MO2 = 2 * AR.O, MH2O = 2 * AR.H + AR.O
/** 液氢、液氧的质量（kg）→ 物质的量、谁不足、烧掉多少、生成多少水、放多少热（kJ）、剩下什么 */
export function ignite(mH2: number, mO2: number) {
  const nH2 = mH2 * 1000 / MH2, nO2 = mO2 * 1000 / MO2
  const short: 'none' | 'h2' | 'o2' = Math.abs(nH2 - 2 * nO2) < 1e-6 ? 'none' : nH2 < 2 * nO2 ? 'h2' : 'o2'
  const ext = Math.min(nH2 / 2, nO2)                 // 按方程式“进行了几摩尔反应”
  const burntH2 = 2 * ext, burntO2 = ext
  return {
    nH2, nO2, short, burntH2, burntO2,
    water: 2 * ext * MH2O / 1000,                    // kg
    Q: ext * -IGNITE_DH,                              // kJ（放出的热，正数）
    leftH2: (nH2 - burntH2) * MH2 / 1000, leftO2: (nO2 - burntO2) * MO2 / 1000,
  }
}
/** 恰好完全反应要的液氧（kg） */
export const o2Need = (mH2: number) => mH2 * 1000 / MH2 / 2 * MO2 / 1000
/** 这些热能把多少千克水升高 dt：m = Q / (4.18 × Δt)，Q 用 kJ 时结果正好是 kg */
export const waterHeated = (Q: number, dt: number) => Q / (C_W * dt)
export const FIRE = { h2: 100, o2: [800, 640] as const, from: 20, to: 100 }

// ---------- 拓展 ----------
/** 每克推进剂放热（kJ/g）：ΔH ÷ 按方程式燃料加氧化剂的总质量 */
export const propellantPerGram = (dh: number, mTotal: number) => dh / mTotal
export const PROP = {
  h2: { name: '氢和氧', eq: 'H₂(g) + ½O₂(g) = H₂O(g)', dh: H2_BURN_G, mass: MH2 + MO2 / 2, parts: '2 + 16' },
  ch4: { name: '甲烷和氧', eq: 'CH₄(g) + 2O₂(g) = CO₂(g) + 2H₂O(g)', dh: round(hess([{ dh: -FUELS.ch4.dhc, k: 1 }, { dh: VAPOR, k: 2 }]), 1), mass: 16 + 2 * MO2, parts: '16 + 64' },
} as const
export type PropKey = keyof typeof PROP
export const propPerGram = (k: PropKey) => round(propellantPerGram(-PROP[k].dh, PROP[k].mass), 1)
