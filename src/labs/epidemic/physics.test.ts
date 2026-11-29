// 传染病和数学模型实验室的计算核对：这里的数字要和规格卡 docs/specs/epidemic.md 里的数据表一致。
import { describe, expect, it } from 'vitest'
import {
  B2, B4, BUSES, CAPACITY, EARLY_START, LATE, cityData, contacts, coverageNeeded, daysOver, doublingDays, earlyOf, extinction, finalSize, flatParams,
  hitUnvaccinated, peak, predictA, qOf, r0FromRatio, r0Of, ratioFromData, rt, run, SIGMA, SPREAD, step, threshold, total, vacParams,
} from './physics'

describe('第 1 课 一个人传给几个人', () => {
  it('不采取措施：接触 50 人次，R₀ = 2', () => { expect(contacts('none')).toBe(50); expect(r0Of('none')).toBeCloseTo(2, 9) })
  it('三种措施都把 R₀ 降到 1；少聚集和隔离都只接触 25 人次', () => {
    for (const k of ['mask', 'fewer', 'isolate'] as const) expect(r0Of(k)).toBeCloseTo(1, 9)
    expect(contacts('fewer')).toBe(25); expect(contacts('isolate')).toBe(25)
  })
})

describe('第 2 课 每天多两成', () => {
  it('R₀ = 2：q = 1.2，第 10 / 20 / 30 天 62 / 383 / 2374 人，倍增约 3.8 天', () => {
    expect(qOf('r2')).toBeCloseTo(1.2, 9)
    expect([10, 20, 30].map(n => Math.round(earlyOf('r2', n)))).toEqual([62, 383, 2374])
    expect(doublingDays(qOf('r2'))).toBeCloseTo(3.80, 2)
  })
  it('R₀ = 4：第 10 天 1100 人，第 20 天 120893 人超过全城；倍增约 1.5 天', () => {
    expect(Math.round(earlyOf('r4', 10))).toBe(1100); expect(Math.round(earlyOf('r4', 20))).toBe(120893); expect(doublingDays(qOf('r4'))).toBeCloseTo(1.47, 2)
  })
  it('R₀ = 1 不增不减；R₀ = 0.5 第 10 天约 3.5 人', () => { expect(earlyOf('r1', 10)).toBeCloseTo(10, 9); expect(earlyOf('rh', 10)).toBeCloseTo(3.49, 2) })
})

describe('第 3 课 三只水柜', () => {
  const t = run(B2, 150)
  it('前三天：新感染 4.0、4.8、5.8；感染者 12.0、14.4、17.3', () => {
    expect(step({ S: 99990, I: 10, R: 0 }, 0.4, 0.2).inf).toBeCloseTo(4, 2)
    expect(t.slice(1, 4).map(r => Math.round(r.I * 10) / 10)).toEqual([12, 14.4, 17.3])
    expect(t.slice(1, 4).map(r => Math.round(r.inf * 10) / 10)).toEqual([4, 4.8, 5.8])
  })
  it('三个数加起来始终是 10 万', () => { for (const r of t) expect(r.S + r.I + r.R).toBeCloseTo(100000, 6) })
  it('表里的几天对得上', () => {
    expect([10, 20, 30, 40, 60, 80].map(d => Math.round(t[d].I))).toEqual([62, 379, 2200, 9557, 8463, 770])
    expect(Math.round(t[40].S)).toBe(78397)
  })
  it('高峰第 49 天 16101 人；累计 80847 人，剩 19153 人没被感染', () => {
    const p = peak(t); expect(p.day).toBe(49); expect(Math.round(p.I)).toBe(16101)
    expect(Math.round(total(t))).toBe(80847); expect(Math.round(t[150].S)).toBe(19153)
  })
})

describe('第 4 课 高峰在哪一天', () => {
  const t = run(B2, 150)
  it('第 48 天 S = 51132、Rₜ = 1.02，接下来一天新感染 3278、康复 3206', () => {
    expect(Math.round(t[48].S)).toBe(51132); expect(rt(2, t[48].S)).toBeCloseTo(1.02, 2)
    expect(Math.round(t[49].inf)).toBe(3278); expect(Math.round(t[49].rec)).toBe(3206)
  })
  it('第 49 天 S = 47854、Rₜ = 0.96，接下来一天新感染 3082、康复 3220；第 50 天 15963 人', () => {
    expect(Math.round(t[49].S)).toBe(47854); expect(rt(2, t[49].S)).toBeCloseTo(0.96, 2)
    expect(Math.round(t[50].inf)).toBe(3082); expect(Math.round(t[50].rec)).toBe(3220); expect(Math.round(t[50].I)).toBe(15963)
  })
  it('每日新增最多：第 46 天 3595 人', () => { const p = peak(t); expect(p.newDay).toBe(46); expect(Math.round(p.newMax)).toBe(3595) })
  it('R₀ = 4：高峰第 21 天 44745 人，累计 98906 人', () => {
    const t4 = run(B4, 150), p = peak(t4); expect(p.day).toBe(21); expect(Math.round(p.I)).toBe(44745); expect(Math.round(total(t4))).toBe(98906)
    expect(Math.round(t4[20].S)).toBe(30868); expect(Math.round(t4[21].S)).toBe(20314)
  })
})

describe('第 5 课 疫苗和群体免疫', () => {
  it('阈值：R₀ = 2 时 50%，R₀ = 4 时 75%；效力 90% 要接种约 83%', () => { expect(threshold(2)).toBe(0.5); expect(threshold(4)).toBe(0.75); expect(coverageNeeded(4, 0.9)).toBeCloseTo(0.833, 3) })
  it('接种 30%：高峰第 94 天 3257 人，累计 36123 人，没接种的 52% 被感染', () => {
    const t = run(vacParams(0.3, 2), 400), p = peak(t); expect(p.day).toBe(94); expect(Math.round(p.I)).toBe(3257)
    expect(Math.round(finalSize(vacParams(0.3, 2)))).toBe(36123); expect(Math.round(hitUnvaccinated(0.3, 2) * 100)).toBe(52)
  })
  it('接种 50%：没有高峰，累计约 1000 人（994）', () => { expect(peak(run(vacParams(0.5, 2), 400)).has).toBe(false); expect(Math.abs(finalSize(vacParams(0.5, 2)) - 994)).toBeLessThan(2) })
  it('R₀ = 4 接种 50%：高峰第 45 天 8055 人，累计 40425 人；接种 75% 没有高峰，累计约 700 人', () => {
    const p = peak(run(vacParams(0.5, 4), 400)); expect(p.day).toBe(45); expect(Math.round(p.I)).toBe(8055)
    expect(Math.round(finalSize(vacParams(0.5, 4)))).toBe(40425)
    expect(peak(run(vacParams(0.75, 4), 400)).has).toBe(false); expect(Math.abs(finalSize(vacParams(0.75, 4)) - 701)).toBeLessThan(2)
  })
})

describe('第 6 课 把曲线压平', () => {
  it('不采取：22 天超过 8000 人', () => { expect(daysOver(run(B2, 240), CAPACITY)).toBe(22) })
  it('戴口罩：高峰第 83 天 6483 人，累计 58923 人；口罩加少聚集：第 164 天 1500 人，累计约 3.16 万', () => {
    const m = peak(run(flatParams('mask'), 240)); expect(m.day).toBe(83); expect(Math.round(m.I)).toBe(6483); expect(Math.round(finalSize(flatParams('mask')))).toBe(58923)
    const b = peak(run(flatParams('both'), 240)); expect(b.day).toBe(164); expect(Math.round(b.I)).toBe(1500); expect(Math.round(finalSize(flatParams('both')))).toBe(31584)
  })
  it('及早隔离：没有高峰，累计约 1400 人', () => { expect(peak(run(flatParams('isolate'), 240)).has).toBe(false); expect(Math.abs(finalSize(flatParams('isolate')) - 1409)).toBeLessThan(2) })
  it('第 20 天开始：高峰第 87 天 1752 人；第 35 天开始：第 42 天 5175 人，累计 42979 人', () => {
    const e = peak(run(flatParams('both', EARLY_START), 240)); expect(e.day).toBe(87); expect(Math.round(e.I)).toBe(1752)
    const l = peak(run(flatParams('both', LATE), 240)); expect(l.day).toBe(42); expect(Math.round(l.I)).toBe(5175); expect(Math.round(finalSize(flatParams('both', LATE)))).toBe(42979)
  })
})

describe('第 7 课 由数据反推 R₀', () => {
  it('甲城 10、25、62、153、379；q = 1.2，R₀ = 2', () => {
    expect(cityData('a')).toEqual([10, 25, 62, 153, 379])
    const q = ratioFromData(25, 62, 5); expect(q).toBeCloseTo(1.199, 3); expect(r0FromRatio(Math.round(q * 100) / 100, 5)).toBeCloseTo(2, 9)
  })
  it('乙城 10、16、26、42、67；q = 1.1，R₀ = 1.5', () => {
    expect(cityData('b')).toEqual([10, 16, 26, 42, 67])
    const q = ratioFromData(16, 26, 5); expect(q).toBeCloseTo(1.102, 3); expect(r0FromRatio(Math.round(q * 10) / 10, 5)).toBeCloseTo(1.5, 9)
  })
  it('甲城按原参数预测第 25、30 天 925、2200 人', () => { expect(predictA()).toEqual([925, 2200]) })
})

describe('拓展', () => {
  it('加上潜伏期：高峰第 89 天 9822 人，累计 80399 人', () => {
    const t = run({ ...B2, sigma: SIGMA }, 400), p = peak(t); expect(p.day).toBe(89); expect(Math.round(p.I)).toBe(9822); expect(Math.round(finalSize({ ...B2, sigma: SIGMA }))).toBe(80399)
  })
  it('断链的概率：人人传 2 个不会断；十个里八个不传、两个传 10 个，断的概率 0.832，20 辆里断了 17 辆', () => {
    expect(extinction(SPREAD.even)).toBe(0); expect(extinction(SPREAD.burst)).toBeCloseTo(0.832, 3)
    expect(BUSES.burst.filter(Boolean).length).toBe(17); expect(BUSES.even.filter(Boolean).length).toBe(0)
  })
})
