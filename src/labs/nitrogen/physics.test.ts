// 氮的旅程实验室的计算核对：这里的数字要和规格卡 docs/specs/nitrogen.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { BAG, CYCLE, DOSE, FERT, HECTARES, INFLOW, PLAN, ROUTES, SOIL, TUBE, WORKS, acidFromAmmonia, afterO2, ammoniaForAN, bestN, decompose, electrons, exhaust, fate, fateKg, fertNeeded, gainPerKg, globalHuman, globalNature, lakeLoad, lakeRise, nPercent, nitrify, no2Water, o2ForNO2, o2Needed, o2ToNO2, oxygenAt, planOf, removed, vText, valence, waterClass, wetland, yieldOf } from './physics'

describe('氮的旅程', () => {
  it('第 1 课：闪电得到 +2 价的一氧化氮，根瘤菌和合成氨厂得到 −3 价的氨；闪电最少、工业最多', () => {
    expect([valence(ROUTES.bolt.sp), valence(ROUTES.nodule.sp), valence(ROUTES.plant.sp)]).toEqual([2, -3, -3])
    expect([ROUTES.bolt.year, ROUTES.nodule.year, ROUTES.plant.year]).toEqual([5, 60, 120]); expect(vText(-3)).toBe('−3')
  })
  it('第 2 课：30 mL 一氧化氮通 15 mL 氧气变成 30 mL 二氧化氮；倒扣后进水 20、剩一氧化氮 10；再通 7.5 mL 氧气', () => {
    expect(o2ToNO2(TUBE)).toBe(15); expect(no2Water(TUBE).water).toBeCloseTo(20, 9); expect(no2Water(TUBE).no).toBeCloseTo(10, 9)
    expect(o2Needed(10)).toBeCloseTo(7.5, 9); expect(o2ForNO2(30)).toBeCloseTo(7.5, 9); expect(o2ToNO2(30) + o2Needed(10)).toBeCloseTo(o2Needed(30), 9)
  })
  it('第 2 课：氧气通少了剩一氧化氮，通多了剩氧气', () => { expect(afterO2(10, 3).no).toBeCloseTo(6, 9); expect(afterO2(10, 7.5)).toEqual({ no: 0, o2: 0 }); expect(afterO2(10, 9.5).o2).toBeCloseTo(2, 9) })
  it('第 3 课：含氮量 46.7、35.0、21.2、17.7；施 150 kg 氮要 321、429、707、846 kg', () => {
    expect((['urea', 'an', 'as', 'abc'] as const).map(f => nPercent(f).toFixed(1))).toEqual(['46.7', '35.0', '21.2', '17.7'])
    expect((['urea', 'an', 'as', 'abc'] as const).map(f => Math.round(fertNeeded(f, DOSE)))).toEqual([321, 429, 707, 846])
    expect((['urea', 'an', 'as', 'abc'] as const).map(f => (fertNeeded(f, DOSE) / BAG).toFixed(1))).toEqual(['6.4', '8.6', '14.1', '16.9']); expect(FERT.as.M).toBe(132)
  })
  it('第 3 课：7.9 g 碳酸氢铵分解出氨 1.7、水 1.8、二氧化碳 4.4 g，固体剩 0', () => { const d = decompose(7.9); expect([d.nh3, d.h2o, d.co2].map(x => x.toFixed(1))).toEqual(['1.7', '1.8', '4.4']); expect(d.nh3 + d.h2o + d.co2).toBeCloseTo(7.9, 9) })
  it('第 4 课：工厂三步失去 5、2、1 个电子，共 8 个；土壤两步失去 6、2 个', () => {
    expect(WORKS.map(s => electrons(s.from, s.to))).toEqual([5, 2, 1]); expect(SOIL.map(s => electrons(s.from, s.to))).toEqual([6, 2]); expect(electrons('NH3', 'HNO3')).toBe(8)
  })
  it('第 4 课：1 t 氨最多得 3.71 t 硝酸；80 t 硝酸铵要 34 t 氨，其中 17 t 先做成 63 t 硝酸；没有氧气硝化就停', () => { expect(acidFromAmmonia(1).toFixed(2)).toBe('3.71'); expect(ammoniaForAN(80)).toEqual({ total: 34, toAcid: 17, acid: 63 }); expect(nitrify(false)).toBe(false) })
  it('第 5 课：产量 3.00、6.00、6.75、7.00、6.00；200 kg 最高；每千克氮多打 25 kg，再多施少打 5 kg', () => {
    expect([0, 100, 150, 200, 300].map(n => yieldOf(n).toFixed(2))).toEqual(['3.00', '6.00', '6.75', '7.00', '6.00']); expect(bestN().N).toBeCloseTo(200, 6)
    expect(gainPerKg(0, 150)).toBeCloseTo(25, 6); expect(gainPerKg(150, 300)).toBeCloseTo(-5, 6)
  })
  it('第 5 课：五个去向加起来是全部；作物拿走 52.5 和 60，随水流走 10.5 和 42', () => {
    for (const d of ['150', '300'] as const) expect(fate(d).reduce((s, p) => s + p.pct, 0)).toBe(100)
    expect([fateKg('150', 'crop'), fateKg('300', 'crop'), fateKg('150', 'water'), fateKg('300', 'water')]).toEqual([52.5, 60, 10.5, 42])
    expect([fateKg('150', 'soil'), fateKg('150', 'nh3'), fateKg('150', 'n2'), fateKg('300', 'nh3'), fateKg('300', 'n2')]).toEqual([19.5, 16.5, 51, 45, 114])
  })
  it('第 6 课：入湖 84、21、10.5 t，浓度升高 2.80、0.70、0.35 mg/L', () => {
    expect(lakeLoad(HECTARES, 42)).toBe(84); expect(lakeRise(84)).toBeCloseTo(2.8, 9)
    expect((['n300', 'n150', 'buffer'] as const).map(p => [planOf(p).t, planOf(p).c.toFixed(2), planOf(p).cls])).toEqual([[84, '2.80', '超过Ⅴ类'], [21, '0.70', 'Ⅲ类以内'], [10.5, '0.35', 'Ⅱ类以内']])
    expect(waterClass(2.8)).toBe('超过Ⅴ类'); expect(oxygenAt('n300', 0)).toBe(PLAN.n300.top); expect(oxygenAt('n300', 3)).toBe(1)
  })
  it('第 7 课：缺氧时 10 降到 3 mg/L，通了气只降到 9.5；氮得到 5 个电子', () => { expect(wetland(INFLOW, true)).toBeCloseTo(3, 9); expect(wetland(INFLOW, false)).toBeCloseTo(9.5, 9); expect(removed(INFLOW, true)).toBeCloseTo(70, 6); expect(electrons('NO3', 'N2')).toBe(-5) })
  it('第 7 课：自然固氮约 63，人为约 210，3 倍多；循环五个环节', () => { expect(globalNature()).toBe(63); expect(globalHuman()).toBe(210); expect((globalHuman() / globalNature()).toFixed(1)).toBe('3.3'); expect(CYCLE).toHaveLength(5) })
  it('拓展：30 g 一氧化氮变成 14 g 氮气，同时除掉 28 g 一氧化碳', () => { expect(exhaust(30)).toEqual({ n2: 14, co: 28 }) })
})
