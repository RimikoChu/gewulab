// 物质的量和溶液配制实验室的计算核对：这里的数字要和规格卡 docs/specs/mole.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  BENCH_DIL, LABELS, NACL_M, SUBST, TANK, WATER, bloodGram, bottles, condensedVolume, countYears, cubeEdge, diluteVolume, fix, gasState,
  inFlask, molVolumeOf, molarMass, molarMassExpr, molarVolume, moles, particles, prep, prepStandard, saline, sci, take, tankState, waterDose, weigh,
} from './physics'

describe('物质的量和溶液配制', () => {
  it('第 1 课：1 mol 水 18 g、6.02×10²³ 个分子；2 mol 是 1.204×10²⁴ 个', () => {
    expect(molarMass(WATER)).toBe(18)
    expect(sci(particles(1))).toBe('6.02×10²³')
    expect(sci(particles(0.5))).toBe('3.01×10²³')
    expect(sci(particles(2), 3)).toBe('1.204×10²⁴')
    expect(waterDose(1).nH).toBe(2)
  })
  it('第 1 课：每秒数一个，数完要约 1.9×10¹⁶ 年', () => { expect(sci(countYears(6.02e23), 1)).toBe('1.9×10¹⁶') })
  it('第 2 课：1 mol 的质量 27、18、58.5、180 g', () => {
    expect([SUBST.al, SUBST.water, SUBST.nacl, SUBST.glucose].map(s => molarMass(s.f))).toEqual([27, 18, 58.5, 180])
    expect(molarMassExpr(SUBST.nacl.f)).toBe('23 + 35.5 = 58.5')
    expect(molarMassExpr(SUBST.glucose.f)).toBe('12×6 + 1×12 + 16×6 = 180')
  })
  it('第 2 课：5.85 g 氯化钠 0.100 mol，9.00 g 葡萄糖 0.0500 mol，27 g 各几摩尔', () => {
    expect(fix(weigh('nacl', 5.85).n)).toBe('0.100')
    expect(fix(weigh('glucose', 9).n)).toBe('0.0500')
    expect(['al', 'water', 'nacl', 'glucose'].map(s => fix(weigh(s as 'al', 27).n))).toEqual(['1.00', '1.50', '0.462', '0.150'])
  })
  it('第 3 课：V_m 在 0 ℃ 101 kPa 是 22.4，25 ℃ 是 24.5，202 kPa 是 11.2', () => {
    expect(molarVolume(0, 101.325)).toBe(22.4)
    expect(molarVolume(25, 101.325)).toBe(24.5)
    expect(molarVolume(0, 202.65)).toBe(11.2)
    expect(gasState('o2').m).toBe(32)
    expect(gasState('h2').m).toBe(2)
  })
  it('第 3 课：11.2 L 氧气 0.500 mol、16.0 g；方盒边长 28.2 cm；1 mol 固体液体的体积', () => {
    const s = gasState('half'); expect(s.n).toBeCloseTo(0.5, 9); expect(s.m).toBeCloseTo(16, 9)
    expect(cubeEdge(22.4).toFixed(1)).toBe('28.2')
    expect(['fe', 'al', 'water', 'acid'].map(k => molVolumeOf(k as 'fe').toFixed(1))).toEqual(['7.1', '10.0', '18.0', '53.6'])
    expect(condensedVolume(27, 2.7)).toBeCloseTo(10, 9)
  })
  it('第 4 课：取 100 mL 是 0.100 mol、5.85 g；10.0 mL 是 0.0100 mol；生理盐水 0.154 mol/L', () => {
    expect(fix(take(1, 0.1).n)).toBe('0.100'); expect(take(1, 0.1).m.toFixed(2)).toBe('5.85')
    expect(fix(take(1, 0.01).n)).toBe('0.0100'); expect(take(1, 0.01).m.toFixed(3)).toBe('0.585')
    expect(fix(saline().c)).toBe('0.154'); expect(saline().m).toBe(4.5); expect(fix(saline().n)).toBe('0.0769')
  })
  it('第 5 课：要称 5.85 g，转移后进瓶 0.098 mol，洗两次后 0.100 mol，配成 1.00 mol/L', () => {
    expect(prepStandard().m.toFixed(2)).toBe('5.85')
    expect(inFlask(0).toFixed(3)).toBe('0.098'); expect(inFlask(2).toFixed(3)).toBe('0.100')
    expect(prepStandard().c.toFixed(2)).toBe('1.00')
  })
  it('第 6 课：六种做法的浓度', () => {
    expect(prep('std').c.toFixed(2)).toBe('1.00'); expect(prep('nowash').c.toFixed(2)).toBe('0.98')
    expect(prep('up').c.toFixed(2)).toBe('0.99'); expect(prep('down').c.toFixed(2)).toBe('1.01')
    expect(prep('shake').c.toFixed(3)).toBe('0.995'); expect(prep('wet').c.toFixed(2)).toBe('1.00')
    expect(prep('down').dev).toBeGreaterThan(0); expect(prep('up').dev).toBeLessThan(0)
  })
  it('第 7 课：取 50.0 mL；浓配液 154 mol 稀释到 1000 L 是 0.154 mol/L，灌 2000 瓶', () => {
    expect(diluteVolume(BENCH_DIL.c1, BENCH_DIL.c2, BENCH_DIL.V2).toFixed(1)).toBe('50.0')
    expect(tankState(TANK.V1).n).toBeCloseTo(154, 9); expect(tankState(1000).c).toBeCloseTo(0.154, 9)
    expect(tankState(1000).kg.toFixed(1)).toBe('9.0'); expect(bottles(1000, 0.5)).toBe(2000)
  })
  it('拓展：0.154、0.278、18.4 mol/L；血糖 5.0 mmol/L 是 0.90 g/L', () => {
    expect(fix(LABELS.saline.c())).toBe('0.154'); expect(fix(LABELS.glucose.c())).toBe('0.278'); expect(LABELS.acid.c().toFixed(1)).toBe('18.4')
    expect(bloodGram().toFixed(2)).toBe('0.90'); expect(NACL_M).toBe(58.5); expect(moles(58.5, 58.5)).toBe(1)
  })
})
