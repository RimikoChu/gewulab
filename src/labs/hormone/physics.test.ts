// 激素调节和稳态实验室的计算核对：这里的数字要和规格卡 docs/specs/hormone.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { ARROWS, STEPS3, THINGS, TRIP, adh, axisOf, fasting, glucagon, glucose, heat, heatAt, inMilieu, insulin, iodized, nextFluid, peakOf, ph, phText, scare, secretes, thyroidSize, treated, trend, urineSum, water, waterAt } from './physics'

describe('激素调节和稳态', () => {
  it('第 1 课：走得通的箭头有 4 条，淋巴液不能退回组织液', () => { expect(ARROWS).toBe(4); expect(nextFluid('lymph')).toEqual(['plasma']); for (const [a, b] of TRIP) expect(nextFluid(a)).toContain(b) })
  it('第 1 课：内环境里有葡萄糖、血浆蛋白、尿素', () => { expect(THINGS.filter(inMilieu).map(t => t.name).sort()).toEqual(['尿素', '葡萄糖', '血浆蛋白'].sort()) })
  it('第 2 课：自来水滴盐酸 10、20、30 滴', () => { expect([10, 20, 30].map(n => phText('water', n, 'acid'))).toEqual(['2.71', '2.41', '2.25']) })
  it('第 2 课：自来水滴氢氧化钠溶液', () => { expect([10, 20, 30].map(n => phText('water', n, 'base'))).toEqual(['11.29', '11.59', '11.75']) })
  it('第 2 课：缓冲液', () => { expect([10, 20, 30].map(n => phText('buffer', n, 'acid'))).toEqual(['6.96', '6.92', '6.89']); expect([10, 20, 30].map(n => phText('buffer', n, 'base'))).toEqual(['7.04', '7.07', '7.11']) })
  it('第 2 课：肝匀浆', () => { expect([10, 20, 30].map(n => ph('liver', n, 'acid').toFixed(2))).toEqual(['6.94', '6.87', '6.80']); expect([10, 20, 30].map(n => ph('liver', n, 'base').toFixed(2))).toEqual(['7.06', '7.12', '7.18']) })
  it('第 3 课：只有盐酸直接进静脉时不分泌胰液', () => { expect(Object.entries(STEPS3).filter(([, s]) => !secretes(s)).map(([k]) => k)).toEqual(['vein']) })
  it('第 4 课：健康人喝葡萄糖水', () => { expect([0, 30, 60, 120].map(t => glucose(t, 'healthy').toFixed(1))).toEqual(['5.0', '7.6', '7.7', '6.4']); expect(peakOf('healthy')).toEqual({ t: 45, g: 7.8 }) })
  it('第 4 课：B 细胞受损', () => { expect([0, 30, 60, 120].map(t => glucose(t, 'damaged').toFixed(1))).toEqual(['9.0', '14.8', '17.4', '17.6']); expect(insulin(18, 'damaged')).toBe(20) })
  it('第 4 课：胰岛素和胰高血糖素', () => { expect(insulin(7.8, 'healthy')).toBeCloseTo(400, 6); expect(fasting(30).toFixed(1)).toBe('4.2'); expect(glucagon(fasting(30))).toBeCloseTo(300, 6); expect(Math.round(glucagon(fasting(60)) / 10) * 10).toBe(250) })
  it('第 5 课：三种情形的化验单', () => {
    const r = (c: Parameters<typeof axisOf>[0]) => { const a = axisOf(c); return [a.trh, a.tsh, a.th].map(Math.round) }
    expect(r('normal')).toEqual([100, 100, 100]); expect(r('iodine')).toEqual([136, 186, 47]); expect(r('nopit')).toEqual([200, 0, 0]); expect(r('pills')).toEqual([68, 46, 196])
    expect(Math.round(axisOf('pills').own)).toBe(46); expect(trend(axisOf('iodine').tsh)).toBe(1); expect(thyroidSize(axisOf('iodine').tsh)).toBeGreaterThan(1.4)
  })
  it('第 6 课：进冷舱散热 160，调节后产热、散热都是 130', () => { expect(heat(5, 'enter')).toMatchObject({ make: 100, lose: 160, tend: -1 }); expect(heat(5, 'settled')).toMatchObject({ make: 130, lose: 130, tend: 0 }); expect(heatAt(38, 1)).toEqual({ make: 100, lose: 100 }) })
  it('第 7 课：四种情形', () => { expect(water('water')).toMatchObject({ adh: 20, urine: 5 }); expect(water('salty')).toMatchObject({ adh: 250, urine: 0.4 }); expect(water('saline')).toMatchObject({ adh: 100, urine: 1 }); expect(water('sweat')).toMatchObject({ adh: 200, ald: 180, urine: 0.5 }); expect(adh(-10)).toBe(20) })
  it('第 7 课：喝清水一小时约排 240 mL，喝生理盐水 60 mL', () => { expect(urineSum('water', 60)).toBeCloseTo(240, 0); expect(urineSum('saline', 60)).toBeCloseTo(60, 6); expect(waterAt('water', 30).urine).toBeCloseTo(5, 6) })
  it('拓展课：口服不管用，肾上腺素留下尾巴，加碘以后三项回到 100', () => { expect(treated(60, 'oral')).toBe(glucose(60, 'damaged')); expect(treated(60, 'inject')).toBe(glucose(60, 'healthy')); expect(scare(20, false)).toBeGreaterThan(scare(20, true) * 10); expect(Math.round(iodized(6).tsh)).toBe(100) })
})
