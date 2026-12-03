// 原子核和核能实验室的计算核对：这里的数字要和规格卡 docs/specs/nuclear.md 里写的一致。
import { describe, expect, it } from 'vitest'
import * as P from './physics'

describe('原子核和核能', () => {
  it('第 1 课：γ 不偏，α、β 偏向相反的两边；纸挡 α，铝板再挡 β，铅板减弱 γ', () => {
    expect(P.bendSign('g')).toBe(0); expect(P.bendSign('a')).toBe(-P.bendSign('b'))
    expect([P.passes('a', 'paper'), P.passes('b', 'paper'), P.passes('b', 'al'), P.passes('g', 'al')]).toEqual([0, 1, 0, 1])
    expect(P.passes('g', 'pb')).toBeGreaterThan(0); expect(P.passes('g', 'pb')).toBeLessThan(0.5)
  })
  it('第 1 课：1 T 的磁场里，光速十分之一的 α 粒子轨道半径约 0.62 m', () => { expect(P.ALPHA_R).toBeCloseTo(0.6225, 3) })
  it('第 2 课：铀-238 α 衰变成钍-234，再 β 衰变成镤-234', () => {
    expect(P.alphaDecay(P.U238)).toEqual({ z: 90, a: 234 }); expect(P.betaDecay({ z: 90, a: 234 })).toEqual({ z: 91, a: 234 })
  })
  it('第 2 课：到铅-206 共 8 次 α、6 次 β，和逐步走完的一致', () => {
    expect(P.decayCounts(P.U238, P.PB206)).toEqual({ alpha: 8, beta: 6 })
    expect(P.URANIUM_CHAIN.length).toBe(14); expect(P.CHAIN[14]).toEqual(P.PB206)
    expect(P.URANIUM_CHAIN.filter(k => k === 'alpha').length).toBe(8)
    expect(P.CHAIN.map(P.nameOf).join(' ')).toBe('铀-238 钍-234 镤-234 铀-234 钍-230 镭-226 氡-222 钋-218 铅-214 铋-214 钋-214 铅-210 铋-210 钋-210 铅-206')
  })
  it('第 3 课：1000 个核过 1、2、3 个半衰期，理论值 500、250、125', () => {
    expect([1, 2, 3].map(n => P.remaining(1000, n * 8, 8))).toEqual([500, 250, 125]); expect(P.halfLivesFor(1 / 8)).toBe(3)
    expect(3 * P.ISOS.i131.T).toBe(24); expect(3 * P.ISOS.cs137.T).toBe(90)
  })
  it('第 3 课：固定种子的模拟值，和规格卡表里写的一样', () => {
    expect(Object.fromEntries((Object.keys(P.SEEDS) as P.IsoKey[]).map(k => [k, P.decayRun(1000, 5, P.SEEDS[k])]))).toEqual({ i131: [1000, 509, 236, 111, 68, 32], co60: [1000, 514, 260, 120, 65, 30], cs137: [1000, 506, 253, 126, 56, 29] })
    expect(P.decayRun(1000, 5, P.HOT_SEED)).toEqual([1000, 497, 235, 110, 48, 28])
    expect(P.FEW_SEEDS.map(s => P.decayRun(P.FEW, 1, s)[1])).toEqual([5, 3, 4, 6, 2, 5])
  })
  it('第 4 课：四个反应各缺什么', () => {
    expect([0, 1, 2, 3].map(P.answerOf)).toEqual(['p1', 'n1', 'n1', 'n3'])
    expect(P.balance([{ z: 7, a: 14 }, P.ALPHA], [{ z: 8, a: 17 }]).miss).toEqual({ z: 1, a: 1 })
    expect(P.tryEmit(3, 'n1').miss).toEqual({ z: 0, a: 2 })
  })
  it('第 5 课：质量亏损、结合能、比结合能', () => {
    const row = (k: P.NucKey) => { const n = P.NUCS[k], b = P.bindingEnergy(n); return [P.partsMass(n).toFixed(6), P.massDefect(n).toFixed(6), b.E.toFixed(1), b.per.toFixed(2)] }
    expect(row('d')).toEqual(['2.016490', '0.002388', '2.2', '1.11'])
    expect(row('he')).toEqual(['4.032980', '0.030378', '28.3', '7.07'])
    expect(row('fe')).toEqual(['56.463400', '0.528464', '492.3', '8.79'])
    expect(row('u')).toEqual(['236.958995', '1.915065', '1783.9', '7.59'])
    expect(P.REFS.map(r => P.bindingEnergy(r).per.toFixed(2))).toEqual(['7.68', '7.98', '8.62', '8.27'])
  })
  it('第 6 课：一次裂变 0.186017 u、173 MeV；十代后 349 和 2594', () => {
    expect(P.FISSION.dm).toBeCloseTo(0.186017, 6); expect(Math.round(P.FISSION.E)).toBe(173)
    expect([0.9, 1, 1.1].map(k => Math.round(P.generations(1000, k, 10)))).toEqual([349, 1000, 2594])
  })
  it('第 6 课：1 kg 铀-235 约 8.2×10¹³ J、2800 t 标准煤；机组一天约 3.2 kg', () => {
    expect(P.E_KG_U / 1e13).toBeCloseTo(8.2, 1); expect(P.nucleiPerKg(235) / 1e24).toBeCloseTo(2.56, 2)
    expect(Math.round(P.coalTons(P.E_KG_U) / 100) * 100).toBe(2800); expect(P.dailyFuel(P.P_TH, P.E_KG_U)).toBeCloseTo(3.2, 1)
  })
  it('第 7 课：聚变 0.018884 u、17.6 MeV；每个核子 3.52 对 0.85；每千克 3.4×10¹⁴ J', () => {
    expect(P.FUSION.dm).toBeCloseTo(0.018884, 6); expect(P.FUSION.E).toBeCloseTo(17.6, 1)
    expect(P.PER_FUSION).toBeCloseTo(3.52, 2); expect(P.PER_FISSION).toBeCloseTo(0.85, 2); expect(P.E_KG_DT / 1e14).toBeCloseTo(3.4, 1)
    expect(Math.round(P.E_KG_DT / P.E_KG_U)).toBe(4); expect(P.massLossRate(P.P_SUN) / 1e9).toBeCloseTo(4.2, 1)
  })
  it('拓展：距离加倍，照射只剩四分之一', () => { expect(P.DISTS.map(d => 100 * P.inverseSquare(d))).toEqual([100, 25, 6.25]) })
})
