// 物质的量和溶液配制实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/mole.md 里：N_A = 6.02×10²³ mol⁻¹，相对原子质量 H 1、C 12、O 16、Na 23、Al 27、S 32、Cl 35.5、Fe 56。

/** 阿伏加德罗常数（mol⁻¹） */
export const NA = 6.02e23
/** 相对原子质量 */
export const AR = { H: 1, C: 12, O: 16, Na: 23, Al: 27, S: 32, Cl: 35.5, Fe: 56 } as const
export type El = keyof typeof AR
/** 化学式：每种原子几个 */
export type Formula = Partial<Record<El, number>>

/** 粒子数 N = n·N_A */
export const particles = (n: number) => n * NA
/** 摩尔质量（g/mol）：数值上等于相对原子（分子）质量 */
export const molarMass = (f: Formula) => (Object.keys(f) as El[]).reduce((s, e) => s + AR[e] * (f[e] ?? 0), 0)
/** 摩尔质量的算式，比如“23 + 35.5 = 58.5”“12×6 + 1×12 + 16×6 = 180” */
export const molarMassExpr = (f: Formula) => {
  const els = Object.keys(f) as El[]
  if (els.length === 1 && f[els[0]] === 1) return `M = ${AR[els[0]]} g/mol`
  return `${els.map(e => (f[e] === 1 ? `${AR[e]}` : `${AR[e]}×${f[e]}`)).join(' + ')} = ${molarMass(f)}`
}
/** n = m / M */
export const moles = (m: number, M: number) => m / M
/** m = n·M */
export const massOf = (n: number, M: number) => n * M

/** 气体常数（J/(mol·K)）和标准大气压（kPa） */
export const R_GAS = 8.314, P0 = 101.325
/** 保留三位有效数字 */
export const sig3 = (x: number) => Number(x.toPrecision(3))
/** 气体摩尔体积（L/mol，三位有效数字）：V_m = R(t + 273.15)/p */
export const molarVolume = (t: number, p: number) => sig3(R_GAS * (t + 273.15) / p)
/** n = V / V_m */
export const gasMoles = (V: number, Vm: number) => V / Vm
/** 1 mol 固体或液体的体积（cm³）：V = M / ρ */
export const condensedVolume = (M: number, rho: number) => M / rho
/** 物质的量浓度（mol/L）：c = n / V，V 是溶液的体积（L） */
export const conc = (n: number, V: number) => n / V
/** 要称的溶质质量（g）：m = c·V·M */
export const soluteMass = (c: number, V: number, M: number) => c * V * M
/** 稀释：要取的浓溶液体积，c₁V₁ = c₂V₂（V 的单位和 V2 一样） */
export const diluteVolume = (c1: number, c2: number, V2: number) => c2 * V2 / c1
/** 每升溶液里溶质的质量（g/L）换成物质的量浓度 */
export const concFromGramPerLitre = (g: number, M: number) => g / M
/** 质量分数换成物质的量浓度：c = 1000ρw / M（ρ 的单位 g/cm³） */
export const concFromPercent = (w: number, rho: number, M: number) => 1000 * rho * w / M
/** 每秒数一个，数完 N 个要多少年 */
export const countYears = (N: number) => N / (365 * 24 * 3600)

/** 科学记数法写成“6.02×10²³”，digits 是小数位数 */
const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
export function sci(x: number, digits = 2) {
  if (x === 0) return '0'
  let e = Math.floor(Math.log10(Math.abs(x))), m = x / 10 ** e
  if (Number(m.toFixed(digits)) >= 10) { e += 1; m /= 10 }
  return `${m.toFixed(digits)}×10${String(e).split('').map(ch => SUP[ch]).join('')}`
}
/** 有效数字 n 位，去掉科学记数（0.0769、0.154、1.50） */
export const fix = (x: number, s = 3) => {
  if (x === 0) return '0'
  const d = Math.max(0, s - 1 - Math.floor(Math.log10(Math.abs(x))))
  return x.toFixed(d)
}

// ---------- 第 1 课：一摩尔有多少个 ----------
/** 一箱装几瓶（自定的包装规格） */
export const CASE = 20
export const WATER: Formula = { H: 2, O: 1 }
/** 三种份量的水 */
export const DOSES = [0.5, 1, 2] as const
export type Dose = (typeof DOSES)[number]
/** 一份水：质量（g）、体积（mL，按 1 g/mL 示意）、分子数、氢原子和氧原子的物质的量 */
export function waterDose(n: number) {
  const M = molarMass(WATER), m = massOf(n, M)
  return { n, m, mL: m, N: particles(n), nH: n * (WATER.H ?? 0), nO: n * (WATER.O ?? 0) }
}

// ---------- 第 2 课：一摩尔有多重 ----------
export const SUBST = {
  al: { name: '铝', formula: 'Al', f: { Al: 1 } as Formula, unit: '铝原子' },
  water: { name: '水', formula: 'H₂O', f: { H: 2, O: 1 } as Formula, unit: '水分子' },
  nacl: { name: '氯化钠', formula: 'NaCl', f: { Na: 1, Cl: 1 } as Formula, unit: 'NaCl' },
  glucose: { name: '葡萄糖', formula: 'C₆H₁₂O₆', f: { C: 6, H: 12, O: 6 } as Formula, unit: '葡萄糖分子' },
} as const
export type Sub = keyof typeof SUBST
export const SUBS = Object.keys(SUBST) as Sub[]
/** 第 2 课任务二、三要称的质量 */
export const WEIGH = { nacl: 5.85, glucose: 9.0 } as const
/** 称 m 克某物质：物质的量、粒子数 */
export function weigh(s: Sub, m: number) { const M = molarMass(SUBST[s].f), n = moles(m, M); return { m, M, n, N: particles(n) } }

// ---------- 第 3 课：一摩尔气体有多大 ----------
export const GAS = { h2: { name: '氢气', formula: 'H₂', f: { H: 2 } as Formula }, o2: { name: '氧气', formula: 'O₂', f: { O: 2 } as Formula } } as const
export type Gas = keyof typeof GAS
/** 五种条件：气体、温度（℃）、压强（kPa）、界面上写的压强；V 不写就是充 1 mol，写了就是量出这么多升 */
export const CONDS = {
  h2: { short: 'H₂', label: 'H₂ 标准状况', gas: 'h2', t: 0, p: P0, pShow: 101, V: undefined },
  o2: { short: 'O₂', label: 'O₂ 标准状况', gas: 'o2', t: 0, p: P0, pShow: 101, V: undefined },
  hot: { short: '25 ℃', label: 'O₂ 25 ℃', gas: 'o2', t: 25, p: P0, pShow: 101, V: undefined },
  press: { short: '202 kPa', label: 'O₂ 202 kPa', gas: 'o2', t: 0, p: 2 * P0, pShow: 202, V: undefined },
  half: { short: '11.2 L', label: '11.2 L O₂', gas: 'o2', t: 0, p: P0, pShow: 101, V: 11.2 },
} as const satisfies Record<string, { short: string; label: string; gas: Gas; t: number; p: number; pShow: number; V: number | undefined }>
export type Cond = keyof typeof CONDS
export const COND_KEYS = Object.keys(CONDS) as Cond[]
/** 一种条件下气缸里的气体：V_m、体积 V（L）、物质的量、质量、分子数 */
export function gasState(k: Cond) {
  const c = CONDS[k], Vm = molarVolume(c.t, c.p), V = c.V ?? Vm, n = gasMoles(V, Vm), M = molarMass(GAS[c.gas].f)
  return { Vm, V, n, m: massOf(n, M), M, N: particles(n) }
}
/** 22.4 L 的方盒边长（cm） */
export const cubeEdge = (L: number) => Math.cbrt(L * 1000)
/** 1 mol 固体、液体：摩尔质量和密度（g/cm³，20 ℃） */
export const CONDENSED = {
  fe: { name: '铁', f: { Fe: 1 } as Formula, rho: 7.86, state: '固体' },
  al: { name: '铝', f: { Al: 1 } as Formula, rho: 2.7, state: '固体' },
  water: { name: '水', f: { H: 2, O: 1 } as Formula, rho: 0.998, state: '液体' },
  acid: { name: '硫酸', f: { H: 2, S: 1, O: 4 } as Formula, rho: 1.83, state: '液体' },
} as const
export type Condensed = keyof typeof CONDENSED
export const molVolumeOf = (k: Condensed) => condensedVolume(molarMass(CONDENSED[k].f), CONDENSED[k].rho)

// ---------- 第 4 课：一升里有几摩尔 ----------
export const NACL_M = molarMass({ Na: 1, Cl: 1 })
/** 试剂瓶：1.00 mol/L、500 mL */
export const STOCK = { c: 1.0, V: 0.5 }
/** 从浓度 c 的溶液里取 V 升：溶质的物质的量和质量 */
export const take = (c: number, V: number) => { const n = c * V; return { c, V, n, m: massOf(n, NACL_M) } }
/** 生理盐水：每升 9.0 g 氯化钠，一瓶 500 mL */
export const SALINE = { gPerL: 9.0, bottle: 0.5 }
export function saline() {
  const c = concFromGramPerLitre(SALINE.gPerL, NACL_M), m = SALINE.gPerL * SALINE.bottle
  return { c, m, n: moles(m, NACL_M) }
}

// ---------- 第 5 课：配一瓶溶液 ----------
/** 配 100 mL 1.00 mol/L 的 NaCl 溶液 */
export const TARGET = { c: 1.0, V: 0.1 }
/** 转移后、洗一次后、洗两次后，留在烧杯和玻璃棒上的溶质（mol，示意量） */
export const RESIDUE = [0.002, 0.0002, 0] as const
export function prepStandard() {
  const m = soluteMass(TARGET.c, TARGET.V, NACL_M), n = moles(m, NACL_M)
  return { m, n, c: conc(n, TARGET.V) }
}
/** 洗了 k 次后进瓶的溶质（mol） */
export const inFlask = (k: number) => prepStandard().n - RESIDUE[Math.min(k, RESIDUE.length - 1)]

// ---------- 第 6 课：哪一步会配错 ----------
/** 六种做法对 n、V 的改变（示意量，见规格卡第 6 课数据表） */
export const WAYS = {
  std: { name: '标准', dn: 0, dV: 0, what: '' },
  nowash: { name: '没洗涤', dn: -0.002, dV: 0, what: 'n' },
  up: { name: '仰视', dn: 0, dV: 1.0, what: 'V' },
  down: { name: '俯视', dn: 0, dV: -1.0, what: 'V' },
  shake: { name: '摇匀后补水', dn: 0, dV: 0.5, what: 'V' },
  wet: { name: '瓶里原有水', dn: 0, dV: 0, what: '' },
} as const
export type Way = keyof typeof WAYS
export const WAY_KEYS = Object.keys(WAYS) as Way[]
/** 按某种做法配出的一瓶：进瓶的 n（mol）、溶液体积 V（mL）、浓度 c（mol/L）、相对偏差 */
export function prep(k: Way) {
  const w = WAYS[k], n = prepStandard().n + w.dn, V = TARGET.V * 1000 + w.dV, c = conc(n, V / 1000)
  return { n, V, c, dev: c / TARGET.c - 1 }
}

// ---------- 第 7 课：浓的配成稀的 ----------
/** 化验台：用 1.00 mol/L 的溶液配 100 mL 0.50 mol/L */
export const BENCH_DIL = { c1: 1.0, c2: 0.5, V2: 100 }
/** 配液间：浓配液 1.54 mol/L 100 L，加水到 1000 L */
export const TANK = { c1: 1.54, V1: 100, V2: 1000, per: 0.5 }
export function tankState(V: number) {
  const n = TANK.c1 * TANK.V1
  return { n, V, c: conc(n, V), kg: massOf(n, NACL_M) / 1000 }
}
/** 一罐能灌几瓶 */
export const bottles = (V: number, per: number) => V / per

// ---------- 拓展：标签和化验单 ----------
export const LABELS = {
  saline: { name: '生理盐水', label: '氯化钠注射液 0.9%', how: '每 100 mL 含 0.9 g → 9.0 g/L', c: () => concFromGramPerLitre(9.0, NACL_M), expr: '9.0 g/L ÷ 58.5 g/mol' },
  glucose: { name: '葡萄糖注射液', label: '葡萄糖注射液 5%', how: '每 100 mL 含 5 g → 50 g/L', c: () => concFromGramPerLitre(50, molarMass(SUBST.glucose.f)), expr: '50 g/L ÷ 180 g/mol' },
  acid: { name: '浓硫酸', label: '硫酸 98%  密度 1.84 g/cm³', how: '质量分数 98%，密度 1.84 g/cm³', c: () => concFromPercent(0.98, 1.84, molarMass(CONDENSED.acid.f)), expr: '1000 × 1.84 × 0.98 ÷ 98' },
} as const
export type Tag = keyof typeof LABELS
/** 化验单上的血糖：mmol/L 换成每升多少克 */
export const BLOOD = { mmol: 5.0 }
export const bloodGram = () => BLOOD.mmol / 1000 * molarMass(SUBST.glucose.f)
