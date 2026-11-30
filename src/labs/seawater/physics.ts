// 海水里的化学实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/seawater.md 的总览里：相对原子质量、V_m = 22.4 L/mol、海水的三个含量。
export const AR = { H: 1, C: 12, O: 16, Na: 23, Mg: 24, S: 32, Cl: 35.5, Ca: 40, Mn: 55, Br: 80, Ba: 137 } as const
const A = AR
/** 摩尔质量（g/mol） */
export const MM = {
  NaCl: A.Na + A.Cl, NaOH: A.Na + A.O + A.H, Na2O2: 2 * A.Na + 2 * A.O, Na2CO3: 2 * A.Na + A.C + 3 * A.O, NaHCO3: A.Na + A.H + A.C + 3 * A.O,
  CO2: A.C + 2 * A.O, H2O: 2 * A.H + A.O, MnO2: A.Mn + 2 * A.O, Cl2: 2 * A.Cl, HCl: A.H + A.Cl, NaClO: A.Na + A.Cl + A.O,
  BaSO4: A.Ba + A.S + 4 * A.O, BaCO3: A.Ba + A.C + 3 * A.O, CaCO3: A.Ca + A.C + 3 * A.O, MgOH2: A.Mg + 2 * (A.O + A.H),
  SO2: A.S + 2 * A.O, Br2: 2 * A.Br, CaO: A.Ca + A.O, MgCl2: A.Mg + 2 * A.Cl,
} as const
export const VM = 22.4      // 标准状况下气体的摩尔体积（L/mol）
export const AIR = 29       // 空气的平均相对分子质量
/** 海水的含量：每千克含盐（g）、镁离子（g/L）、溴离子（g/L） */
export const SEA = { salt: 35, mg: 1.28, br: 0.065 } as const

/** 保留三位有效数字 */
export function sig3(x: number) {
  if (x === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12), m = Math.round(x / 10 ** (e - 2) * (1 + 1e-12)) / 100   // 四舍五入（规避二进制小数的误差）
  if (Math.abs(x) >= 1000 || Math.abs(x) < 0.001) return `${m.toFixed(2)}×10${sup(String(e))}`
  return (m * 10 ** e).toFixed(Math.max(0, 2 - e))
}
const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
const sup = (e: string) => e.split('').map(c => SUP[c]).join('')
/** 质量取几位小数 */
/** 保留 d 位小数，四舍五入（3.495 得 3.50，不受二进制小数的误差影响） */
export const fix = (x: number, d: number) => (Math.round(x * 10 ** d * (1 + 1e-12)) / 10 ** d).toFixed(d)
export const f2 = (x: number) => fix(x, 2)
export const f1 = (x: number) => fix(x, 1)
export const f0 = (x: number) => fix(x, 0)

// ---------- 第 1 课 海水变成精盐 ----------
/** 海水里含盐的质量（kg） */
export const saltIn = (mSeawater: number) => mSeawater * SEA.salt / 1000

export type Ion = 'SO4' | 'Mg' | 'Ca' | 'Ba' | 'OH' | 'CO3'
export type Reagent = 'BaCl2' | 'NaOH' | 'Na2CO3'
export type Ions = Record<Ion, number>
export type Ppt = 'BaSO4' | 'MgOH2' | 'CaCO3' | 'BaCO3'
/** 1 L 粗盐水样里的三种杂质离子（mol，自定的量） */
export const SAMPLE: Ions = { SO4: 0.015, Mg: 0.02, Ca: 0.01, Ba: 0, OH: 0, CO3: 0 }
/** 每种试剂加到不再产生沉淀之后，再多加的量（mol） */
export const EXCESS: Record<Reagent, number> = { BaCl2: 0.005, NaOH: 0.01, Na2CO3: 0.005 }
export const ORDERS = { right: ['BaCl2', 'NaOH', 'Na2CO3'], wrong: ['Na2CO3', 'NaOH', 'BaCl2'] } as const satisfies Record<string, readonly Reagent[]>
export type Order = keyof typeof ORDERS
export const PPT_M: Record<Ppt, number> = { BaSO4: MM.BaSO4, MgOH2: MM.MgOH2, CaCO3: MM.CaCO3, BaCO3: MM.BaCO3 }

export interface PurifyStep { reagent: Reagent; add: number; ppt: Partial<Record<Ppt, number>>; ions: Ions }
const r6 = (x: number) => Math.round(x * 1e6) / 1e6
/**
 * 粗盐精制：按顺序加三种试剂，每种加到不再产生沉淀再过量一点（EXCESS）。沉淀按完全算。
 * 返回每一步要加的量、生成的沉淀和这一步之后溶液里的离子（只记杂质离子和过量的试剂离子）
 */
export function purify(order: readonly Reagent[], excess = EXCESS, sample: Ions = SAMPLE): PurifyStep[] {
  const ions = { ...sample }, out: PurifyStep[] = []
  for (const reagent of order) {
    const ppt: Partial<Record<Ppt, number>> = {}
    let add = 0
    if (reagent === 'BaCl2') {
      // Ba²⁺ 先和 SO₄²⁻、再和 CO₃²⁻ 沉淀
      add = ions.SO4 + ions.CO3 + excess.BaCl2
      let ba = ions.Ba + add
      const s = Math.min(ba, ions.SO4); if (s > 0) ppt.BaSO4 = s; ba -= s; ions.SO4 -= s
      const c = Math.min(ba, ions.CO3); if (c > 0) ppt.BaCO3 = c; ba -= c; ions.CO3 -= c
      ions.Ba = ba
    } else if (reagent === 'NaOH') {
      add = 2 * ions.Mg + excess.NaOH
      const m = Math.min(ions.Mg, (ions.OH + add) / 2); if (m > 0) ppt.MgOH2 = m
      ions.Mg -= m; ions.OH = ions.OH + add - 2 * m
    } else {
      add = ions.Ca + ions.Ba + excess.Na2CO3
      let co = ions.CO3 + add
      const c = Math.min(co, ions.Ca); if (c > 0) ppt.CaCO3 = c; co -= c; ions.Ca -= c
      const b = Math.min(co, ions.Ba); if (b > 0) ppt.BaCO3 = b; co -= b; ions.Ba -= b
      ions.CO3 = co
    }
    for (const k of Object.keys(ions) as Ion[]) ions[k] = r6(ions[k])
    for (const k of Object.keys(ppt) as Ppt[]) ppt[k] = r6(ppt[k]!)
    out.push({ reagent, add: r6(add), ppt, ions: { ...ions } })
  }
  return out
}
/** 沉淀的质量（g） */
export const pptMass = (k: Ppt, n: number) => n * PPT_M[k]
/** 滤液里过量的 OH⁻、CO₃²⁻ 要的盐酸（mol）和放出的 CO₂（mol） */
export const acidToNeutral = (nOH: number, nCO3: number) => ({ hcl: r6(nOH + 2 * nCO3), co2: nCO3 })
/** 加完试剂、过滤、加够盐酸之后还剩哪些杂质离子：盐酸只能除 OH⁻ 和 CO₃²⁻ */
export const leftover = (ions: Ions) => (['SO4', 'Mg', 'Ca', 'Ba'] as Ion[]).filter(k => ions[k] > 1e-9)

// ---------- 第 2 课 钠 ----------
/** 钠和水：钠 m g，水 V L。2Na + 2H₂O = 2NaOH + H₂↑ */
export function sodiumWater(mNa: number, Vwater = 1) {
  const n = mNa / A.Na, h2 = n / 2
  return { nNa: n, nH2: h2, vH2: h2 * VM * 1000, nNaOH: n, cNaOH: n / Vwater }
}
export const NA = { density: 0.97, melt: 97.8, sample: 0.23 } as const

// ---------- 第 3 课 钠的化合物 ----------
/** 过氧化钠和水：2Na₂O₂ + 2H₂O = 4NaOH + O₂↑，每 2 mol Na₂O₂ 转移 2 mol 电子 */
export function peroxideOxygen(m: number) {
  const n = m / MM.Na2O2, o2 = n / 2
  return { n, nO2: o2, vO2: o2 * VM, e: n }
}
/** 碳酸氢钠受热分解：2NaHCO₃ =(△) Na₂CO₃ + H₂O + CO₂↑ */
export function bicarbHeat(m: number) {
  const n = m / MM.NaHCO3, rest = n / 2 * MM.Na2CO3
  return { n, rest, loss: m - rest, mCO2: n / 2 * MM.CO2, mH2O: n / 2 * MM.H2O }
}
/** 碳酸钠或碳酸氢钠和足量盐酸：CO₂ 的体积（mL）、消耗的 HCl（mol）、快慢 */
export function carbonateAcid(kind: 'Na2CO3' | 'NaHCO3', n: number) {
  return { vCO2: n * VM * 1000, hcl: kind === 'Na2CO3' ? 2 * n : n, fast: kind === 'NaHCO3', m: n * (kind === 'Na2CO3' ? MM.Na2CO3 : MM.NaHCO3) }
}

// ---------- 第 4 课 氯气 ----------
/** 二氧化锰和足量浓盐酸：MnO₂ + 4HCl(浓) =(△) MnCl₂ + Cl₂↑ + 2H₂O */
export function chlorineFromMnO2(m: number) {
  const n = m / MM.MnO2
  return { nMnO2: n, nCl2: n, vCl2: n * VM, hclUsed: 4 * n, hclOxidized: 2 * n }
}
/** 标准状况下的密度（g/L）和是空气的几倍 */
export const gasDensity = (M: number) => ({ rho: M / VM, vsAir: M / AIR })

// ---------- 第 5 课 氯水和漂白液 ----------
/** 氯气通进氢氧化钠溶液：Cl₂ + 2NaOH = NaCl + NaClO + H₂O */
export function bleach(nCl2: number) {
  return { nNaOH: 2 * nCl2, mNaOH: 2 * nCl2 * MM.NaOH, nNaClO: nCl2, mNaClO: nCl2 * MM.NaClO, nNaCl: nCl2, mNaCl: nCl2 * MM.NaCl, e: nCl2, vCl2: nCl2 * VM }
}

// ---------- 第 6 课 苦卤里提溴 ----------
/** 海水 Vsea m³，溴离子 cBr g/L：每一步的用量（mol、kg；氯气另给标准状况下的 m³） */
export function bromine(Vsea: number, cBr = SEA.br) {
  const mBr = Vsea * 1000 * cBr / 1000, nBr = mBr * 1000 / A.Br, nCl2 = nBr / 2
  return {
    mBr, nBr,
    ox1: { n: nCl2, kg: nCl2 * MM.Cl2 / 1000, m3: nCl2 * VM / 1000 },
    so2: { n: nBr / 2, kg: nBr / 2 * MM.SO2 / 1000 },
    ox2: { n: nCl2, kg: nCl2 * MM.Cl2 / 1000, m3: nCl2 * VM / 1000 },
    br2: { n: nBr / 2, kg: nBr / 2 * MM.Br2 / 1000 },
    cl2Total: { n: nBr, kg: nBr * MM.Cl2 / 1000 },
  }
}
/** 富集：n mol 溴从 V1 m³ 赶进 V2 m³ 吸收液，前后的浓度（mol/L）和倍数 */
export function enrich(n: number, V1: number, V2: number) {
  const c1 = n / (V1 * 1000), c2 = n / (V2 * 1000)
  return { c1, c2, times: c2 / c1 }
}
export const BR = { Vsea: 1000, Vabs: 1, boil: 58.8 } as const

// ---------- 第 7 课 海水里提镁 ----------
/** 海水 Vsea m³，镁离子 cMg g/L：一路下来各种物料的量（mol、kg） */
export function magnesium(Vsea: number, cMg = SEA.mg) {
  const mMg = Vsea * 1000 * cMg / 1000, n = mMg * 1000 / A.Mg
  const kg = (M: number, k = 1) => n * k * M / 1000
  return {
    n, mMg,
    caco3: kg(MM.CaCO3), cao: kg(MM.CaO), caoh2: n, mgoh2: kg(MM.MgOH2),
    hcl: { n: 2 * n, kg: kg(MM.HCl, 2) }, mgcl2: kg(MM.MgCl2),
    mg: kg(A.Mg), cl2: { n, kg: kg(MM.Cl2), m3: n * VM / 1000 },
  }
}
/** 氯气和氢气合成氯化氢：H₂ + Cl₂ =(点燃) 2HCl */
export const hclFromChlorine = (nCl2: number) => 2 * nCl2
export const MG = { Vsea: 100 } as const
