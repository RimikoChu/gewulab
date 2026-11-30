// 海水里的化学实验室的计算核对：这里的数字要和规格卡 docs/specs/seawater.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { ORDERS, fix, acidToNeutral, bicarbHeat, bleach, bromine, carbonateAcid, chlorineFromMnO2, enrich, gasDensity, hclFromChlorine, leftover, magnesium, peroxideOxygen, pptMass, purify, saltIn, sig3, sodiumWater } from './physics'

describe('第 1 课 海水变成精盐', () => {
  it('1 t 海水含盐约 35 kg', () => { expect(saltIn(1000)).toBeCloseTo(35, 6) })
  it('正确的顺序：三步的用量、沉淀和剩下的离子', () => {
    const s = purify(ORDERS.right)
    expect(s.map(x => x.add)).toEqual([0.02, 0.05, 0.02])
    expect(s[0].ppt.BaSO4).toBeCloseTo(0.015, 9); expect(fix(pptMass('BaSO4', 0.015), 2)).toBe('3.50')
    expect(fix(pptMass('MgOH2', s[1].ppt.MgOH2!), 2)).toBe('1.16')
    expect(s[2].ppt.CaCO3).toBeCloseTo(0.01, 9); expect(s[2].ppt.BaCO3).toBeCloseTo(0.005, 9); expect(fix(pptMass('BaCO3', 0.005), 2)).toBe('0.99')
    expect(s[2].ions).toEqual({ SO4: 0, Mg: 0, Ca: 0, Ba: 0, OH: 0.01, CO3: 0.005 })
    expect(acidToNeutral(0.01, 0.005).hcl).toBeCloseTo(0.02, 9)
    expect(leftover(s[2].ions)).toEqual([])
  })
  it('错的顺序：最后剩 0.005 mol Ba²⁺', () => {
    const s = purify(ORDERS.wrong)
    expect(s.map(x => x.add)).toEqual([0.015, 0.05, 0.025])
    expect(s[2].ions.Ba).toBeCloseTo(0.005, 9); expect(s[2].ions.OH).toBeCloseTo(0.01, 9); expect(s[2].ions.CO3).toBe(0)
    expect(leftover(s[2].ions)).toEqual(['Ba'])
  })
})

describe('第 2 课 钠', () => {
  it('0.23 g 钠放出 0.00500 mol、112 mL 氢气', () => { const r = sodiumWater(0.23); expect(r.nNa).toBeCloseTo(0.01, 9); expect(r.nH2).toBeCloseTo(0.005, 9); expect(r.vH2).toBeCloseTo(112, 6); expect(r.nNaOH).toBeCloseTo(0.01, 9) })
})

describe('第 3 课 钠的化合物', () => {
  it('7.8 g 过氧化钠放出 1.12 L 氧气，转移 0.100 mol 电子', () => { const r = peroxideOxygen(7.8); expect(r.nO2).toBeCloseTo(0.05, 9); expect(r.vO2).toBeCloseTo(1.12, 9); expect(r.e).toBeCloseTo(0.1, 9) })
  it('8.40 g 碳酸氢钠加热剩 5.30 g，少 3.10 g', () => { const r = bicarbHeat(8.4); expect(r.rest).toBeCloseTo(5.3, 9); expect(r.loss).toBeCloseTo(3.1, 9); expect(r.mCO2).toBeCloseTo(2.2, 9); expect(r.mH2O).toBeCloseTo(0.9, 9) })
  it('等物质的量的两种盐：CO₂ 一样多，耗酸 0.0200 和 0.0100 mol', () => {
    const a = carbonateAcid('Na2CO3', 0.01), b = carbonateAcid('NaHCO3', 0.01)
    expect(a.vCO2).toBeCloseTo(224, 6); expect(b.vCO2).toBeCloseTo(224, 6); expect(a.hcl).toBeCloseTo(0.02, 9); expect(b.hcl).toBeCloseTo(0.01, 9); expect(b.fast).toBe(true)
  })
})

describe('第 4 课 氯气', () => {
  it('8.7 g 二氧化锰最多得到 2.24 L 氯气，被氧化的 HCl 0.200 mol', () => { const r = chlorineFromMnO2(8.7); expect(r.vCl2).toBeCloseTo(2.24, 9); expect(r.hclUsed).toBeCloseTo(0.4, 9); expect(r.hclOxidized).toBeCloseTo(0.2, 9) })
  it('氯气 3.17 g/L，是空气的 2.45 倍', () => { const d = gasDensity(71); expect(fix(d.rho, 2)).toBe('3.17'); expect(fix(d.vsAir, 2)).toBe('2.45') })
})

describe('第 5 课 漂白液', () => {
  it('0.100 mol 氯气生成 7.45 g 次氯酸钠，耗 NaOH 8.0 g', () => { const r = bleach(0.1); expect(r.mNaClO).toBeCloseTo(7.45, 9); expect(r.mNaOH).toBeCloseTo(8, 9); expect(r.mNaCl).toBeCloseTo(5.85, 9); expect(r.e).toBeCloseTo(0.1, 9) })
})

describe('第 6 课 提溴', () => {
  const r = bromine(1000)
  it('1000 m³ 海水含溴离子 65.0 kg、813 mol', () => { expect(r.mBr).toBeCloseTo(65, 9); expect(sig3(r.nBr)).toBe('813') })
  it('两次氯气各 406 mol（28.8 kg），二氧化硫 406 mol（26.0 kg），液溴 65.0 kg', () => {
    expect(sig3(r.ox1.n)).toBe('406'); expect(fix(r.ox1.kg, 1)).toBe('28.8'); expect(fix(r.ox1.m3, 2)).toBe('9.10')
    expect(fix(r.so2.kg, 1)).toBe('26.0'); expect(fix(r.br2.kg, 1)).toBe('65.0'); expect(fix(r.cl2Total.kg, 1)).toBe('57.7')
  })
  it('吸收到 1 m³：浓度升 1000 倍', () => { const e = enrich(r.nBr, 1000, 1); expect(sig3(e.c1)).toBe('8.13×10⁻⁴'); expect(sig3(e.c2)).toBe('0.813'); expect(e.times).toBeCloseTo(1000, 6) })
})

describe('第 7 课 提镁', () => {
  const r = magnesium(100)
  it('100 m³ 海水含镁离子 128 kg、5.33×10³ mol', () => { expect(r.mMg).toBeCloseTo(128, 9); expect(sig3(r.n)).toBe('5.33×10³') })
  it('贝壳 533 kg，氢氧化镁 309 kg，氯化氢 1.07×10⁴ mol，镁 128 kg，氯气 379 kg', () => {
    expect(fix(r.caco3, 0)).toBe('533'); expect(fix(r.cao, 0)).toBe('299'); expect(fix(r.mgoh2, 0)).toBe('309')
    expect(sig3(r.hcl.n)).toBe('1.07×10⁴'); expect(fix(r.hcl.kg, 0)).toBe('389'); expect(fix(r.mgcl2, 0)).toBe('507')
    expect(fix(r.mg, 0)).toBe('128'); expect(fix(r.cl2.kg, 0)).toBe('379'); expect(fix(r.cl2.m3, 0)).toBe('119')
  })
  it('氯气做成的氯化氢正好够下一轮溶解', () => { expect(hclFromChlorine(r.cl2.n)).toBeCloseTo(r.hcl.n, 6) })
})
