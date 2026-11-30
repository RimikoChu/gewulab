// 化学反应与热能实验室的计算核对：这里的数字要和规格卡 docs/specs/enthalpy.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  FIRE, HESS, NEUT, PROP, fuelPerGram, fuelPerLitre, h2PerGram, heat, hessLevels, hessTarget, ignite, meanDt, mgHeat, molMg,
  neutMean, neutRises, neutralizationDH, nWater, o2Need, propPerGram, rxnBroken, rxnDH, rxnFormed, sci, thermoEq, waterHeated,
} from './physics'

describe('化学反应与热能', () => {
  it('第 1 课：50 g 溶液升高 11.2 ℃ 吸收 2341 J，约 2.3 kJ；镁条 0.0050 mol', () => {
    expect(Math.round(mgHeat())).toBe(2341)
    expect(heat(4.18, 50, 11.2) / 1000).toBeCloseTo(2.34, 2)
    expect(molMg()).toBeCloseTo(0.005, 6)
  })
  it('第 2 课：H₂ + Cl₂ 断键 679、成键 862、ΔH −183', () => { expect(rxnBroken('hcl')).toBe(679); expect(rxnFormed('hcl')).toBe(862); expect(rxnDH('hcl')).toBe(-183) })
  it('第 2 课：2H₂ + O₂ 断键 1370、成键 1852、ΔH −482', () => { expect(rxnBroken('h2o')).toBe(1370); expect(rxnFormed('h2o')).toBe(1852); expect(rxnDH('h2o')).toBe(-482) })
  it('第 2 课：N₂ + O₂ 断键 1444、成键 1264、ΔH +180（吸热）', () => { expect(rxnBroken('no')).toBe(1444); expect(rxnFormed('no')).toBe(1264); expect(rxnDH('no')).toBe(180) })
  it('第 3 课：八种写法的 ΔH', () => {
    const f = (double: boolean, gas: boolean, reverse: boolean) => thermoEq({ double, gas, reverse }).dh
    expect(f(false, false, false)).toBe(-285.8)
    expect(f(true, false, false)).toBe(-571.6)
    expect(f(false, true, false)).toBe(-241.8)
    expect(f(true, true, false)).toBe(-483.6)
    expect(f(false, false, true)).toBe(285.8)
    expect(f(true, true, true)).toBe(483.6)
    expect(thermoEq({ double: true, gas: true, reverse: true })).toMatchObject({ lhs: '2H₂O(g)', rhs: '2H₂(g) + O₂(g)' })
  })
  it('第 3 课：1 g 氢气生成液态水放热 142.9 kJ', () => { expect(h2PerGram()).toBe(142.9) })
  it('第 4 课：三次温升 3.4、3.3、3.5，平均 3.4 ℃；生成水 0.025 mol', () => {
    expect(neutRises()).toEqual([3.4, 3.3, 3.5]); expect(neutMean()).toBe(3.4); expect(meanDt([3.4, 3.3, 3.5])).toBeCloseTo(3.4, 6)
    expect(nWater()).toBeCloseTo(0.025, 6)
  })
  it('第 4 课：Q = 1421 J，ΔH = −56.8 kJ/mol；不盖杯盖 −50.2', () => {
    expect(Math.round(heat(4.18, NEUT.mass, 3.4))).toBe(1421)
    expect(neutralizationDH(3.4, 100, 0.025)).toBeCloseTo(-56.85, 2)
    expect(neutralizationDH(3.0, 100, 0.025)).toBeCloseTo(-50.16, 2)
    expect(NEUT.open - NEUT.t1).toBeCloseTo(3.0, 6)
  })
  it('第 5 课：−110.5、+1.9、+44.0', () => {
    expect(hessTarget('co')).toBe(-110.5); expect(hessTarget('diamond')).toBe(1.9); expect(hessTarget('water')).toBe(44)
    expect(hessLevels('co')).toMatchObject({ mid: -110.5, bottom: -393.5 })
    expect(hessLevels('diamond').mid).toBe(-1.9)
    expect(hessLevels('water').step2).toBe(-44)
    expect(HESS.co.direct.dh).toBe(-393.5)
  })
  it('第 6 课：每克 142.9、55.6、29.7、32.8 kJ/g；每升氢气最少', () => {
    expect(fuelPerGram('h2')).toBe(142.9); expect(fuelPerGram('ch4')).toBe(55.6); expect(fuelPerGram('etoh')).toBe(29.7); expect(fuelPerGram('c')).toBe(32.8)
    expect(sci(fuelPerLitre('h2'))).toBe('1.01×10⁴'); expect(sci(fuelPerLitre('ch4'))).toBe('2.34×10⁴'); expect(sci(fuelPerLitre('etoh'))).toBe('2.34×10⁴')
    expect(fuelPerLitre('h2')).toBeLessThan(fuelPerLitre('ch4'))
  })
  it('第 7 课：100 kg 液氢配 800 kg 液氧，生成水 900 kg，放热 1.21×10⁷ kJ，约 36 t 水', () => {
    expect(o2Need(FIRE.h2)).toBeCloseTo(800, 6)
    const r = ignite(100, 800)
    expect(r.nH2).toBeCloseTo(5e4, 6); expect(r.nO2).toBeCloseTo(2.5e4, 6); expect(r.short).toBe('none')
    expect(r.water).toBeCloseTo(900, 6); expect(r.Q).toBeCloseTo(1.209e7, 6); expect(sci(r.Q)).toBe('1.21×10⁷')
    expect(sci(waterHeated(r.Q, 80))).toBe('3.62×10⁴')
  })
  it('第 7 课：液氧只有 640 kg，按氧算，放热 9.67×10⁶ kJ，剩氢气 20 kg', () => {
    const r = ignite(100, 640)
    expect(r.short).toBe('o2'); expect(r.burntH2).toBeCloseTo(4e4, 6); expect(r.leftH2).toBeCloseTo(20, 6); expect(r.water).toBeCloseTo(720, 6)
    expect(r.Q).toBeCloseTo(9.672e6, 6); expect(sci(r.Q)).toBe('9.67×10⁶')
  })
  it('拓展：每克推进剂 13.4、10.0 kJ', () => { expect(propPerGram('h2')).toBe(13.4); expect(PROP.ch4.dh).toBe(-802.3); expect(propPerGram('ch4')).toBe(10) })
  it('随堂检测第 9 题：4 g 氢气和 16 g 氧气放热 241.8 kJ', () => { expect(ignite(0.004, 0.016).Q).toBeCloseTo(241.8, 6) })
})
