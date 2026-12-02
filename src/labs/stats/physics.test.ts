// 统计和概率分布实验室的计算核对：这里的数字要和规格卡 docs/specs/stats.md 里写的一致。
import { describe, expect, it } from 'vitest'
import * as P from './physics'

const avg = (s: P.Pin[]) => P.mean(s.map(p => p.d))
describe('第 1 课 抽样', () => {
  it('总体平均 10.0095 mm，三台机床 10.0005、10.0101、10.0311', () => {
    expect(avg(P.population())).toBeCloseTo(10.0095025, 7)
    expect(P.machineMean('A')).toBeCloseTo(10.0005, 4); expect(P.machineMean('B')).toBeCloseTo(10.0101, 4); expect(P.machineMean('C')).toBeCloseTo(10.0311, 4)
  })
  it('最上面一箱 10.0029，简单随机 10.0074、10.0055，分层 10.0095、10.0096', () => {
    expect(avg(P.sampleTopBox())).toBeCloseTo(10.0029, 4)
    expect(avg(P.sampleSimple(1))).toBeCloseTo(10.0074, 4); expect(P.countBy(P.sampleSimple(1))).toEqual({ A: 46, B: 37, C: 17 })
    expect(avg(P.sampleSimple(2))).toBeCloseTo(10.0055, 4); expect(P.countBy(P.sampleSimple(2))).toEqual({ A: 56, B: 30, C: 14 })
    expect(avg(P.sampleStratified(1))).toBeCloseTo(10.0095, 4); expect(avg(P.sampleStratified(2))).toBeCloseTo(10.0096, 4)
  })
  it('按比例分配：50、30、20', () => { expect(P.allocate([1000, 600, 400], 100)).toEqual([50, 30, 20]) })
})
describe('第 2 课 直方图', () => {
  it('七组的频数和换组距后的频数', () => {
    expect(P.histOf('w20').count).toEqual([2, 5, 29, 30, 21, 11, 2])
    expect(P.histOf('w40').count).toEqual([7, 59, 32, 2])
    expect(P.histOf('w10').count).toEqual([1, 1, 2, 3, 14, 15, 17, 13, 16, 5, 8, 3, 1, 1])
    expect(P.histOf('w20').dens[3]).toBeCloseTo(15, 9)
  })
  it('由直方图估计：众数 10.010，平均 10.0108，中位数 10.0093，第 75 百分位数 10.0286', () => {
    const h = P.histOf('w20')
    expect(P.histMode(h)).toBeCloseTo(10.01, 9); expect(P.histMean(h)).toBeCloseTo(10.0108, 9)
    expect(P.histMedian(h)).toBeCloseTo(10.0093, 4); expect(P.histPercentile(h, 75)).toBeCloseTo(10.0286, 4)
  })
  it('直接算：平均 10.0095，中位数 10.0090，第 75 百分位数 10.0250，方差 548.25 μm²', () => {
    const d = P.lesson2Data().map(p => p.d)
    expect(P.mean(d)).toBeCloseTo(10.0095, 4); expect(P.median(d)).toBeCloseTo(10.009, 9); expect(P.percentile(d, 75)).toBeCloseTo(10.025, 9)
    expect(P.varUm(d)).toBeCloseTo(548.25, 1); expect(P.sdUm(d)).toBeCloseTo(23.41, 2); expect(P.range(d)).toBeCloseTo(0.124, 9)
  })
})
describe('第 3 课 方差', () => {
  it('机床 A：40 μm²、6.32 μm；机床 C：400 μm²、20 μm', () => {
    expect(P.varUm(P.FIRST.A)).toBeCloseTo(40, 9); expect(P.sdUm(P.FIRST.A)).toBeCloseTo(6.32, 2)
    expect(P.varUm(P.FIRST.C)).toBeCloseTo(400, 9); expect(P.sdUm(P.FIRST.C)).toBeCloseTo(20, 9)
  })
  it('混进 10.200 的毛坯：平均 10.033，中位数不动，方差 5588.89', () => {
    const x = [...P.FIRST.A, P.BLANK]
    expect(P.mean(x)).toBeCloseTo(10.0333, 4); expect(P.median(x)).toBeCloseTo(10, 9); expect(P.varUm(x)).toBeCloseTo(5588.89, 2); expect(P.sdUm(x)).toBeCloseTo(74.76, 2)
  })
})
describe('第 4 课 二项分布', () => {
  it('B(10, 0.1)：0.3487、0.3874、0.1937；P(X ≤ 1) = 0.7361', () => {
    expect(P.binomPmf(10, 0.1, 0)).toBeCloseTo(0.3487, 4); expect(P.binomPmf(10, 0.1, 1)).toBeCloseTo(0.3874, 4); expect(P.binomPmf(10, 0.1, 2)).toBeCloseTo(0.1937, 4)
    expect(P.binomCdf(10, 0.1, 1)).toBeCloseTo(0.7361, 4); expect(P.binomCdf(10, 0.02, 1)).toBeCloseTo(0.9838, 4)
    expect(P.binomMean(20, 0.1)).toBeCloseTo(2, 9); expect(P.binomVar(20, 0.1)).toBeCloseTo(1.8, 9)
  })
  it('200 盒：73、82、35、9、1，平均 0.915', () => {
    const b = P.boxes(200).map(x => x.bad)
    expect(b.slice(0, 10)).toEqual([1, 0, 1, 1, 2, 1, 0, 0, 1, 1]); expect(P.tally(b, 4)).toEqual([73, 82, 35, 9, 1]); expect(P.mean(b)).toBeCloseTo(0.915, 9)
  })
  it('超几何：P(X = 0) = 0.2368', () => { expect(P.hyperPmf(20, 2, 10, 0)).toBeCloseTo(0.2368, 4); expect(P.hyperPmf(20, 2, 10, 1)).toBeCloseTo(0.5263, 4) })
})
describe('第 5 课 正态分布', () => {
  it('三个范围 1344、1904、1997 件；理论 0.6827、0.9545、0.9973', () => {
    const s = P.sigmaCounts('normal')
    expect(s.map(x => x.n)).toEqual([1344, 1904, 1997]); expect(s.map(x => +x.theory.toFixed(4))).toEqual([0.6827, 0.9545, 0.9973])
  })
  it('合格件数：正常 1997、刀具磨损 1947、机床松动 1904、新机床 2000', () => {
    expect((['normal', 'worn', 'loose', 'fresh'] as P.LotKey[]).map(k => P.passOf(k).n)).toEqual([1997, 1947, 1904, 2000])
    expect(P.passOf('worn').theory).toBeCloseTo(0.9772, 4)
  })
  it('14 只料槽的件数', () => { expect(P.lotBins('normal').count).toEqual([1, 11, 29, 96, 185, 280, 354, 394, 316, 179, 100, 42, 11, 0]); expect(P.normPdf(10, 10, 0.02)).toBeCloseTo(19.95, 2) })
})
describe('第 6 课 回归直线', () => {
  it('r = 0.990，ŷ = 1.55x − 0.3', () => { expect(P.corr(P.PAIRS)).toBeCloseTo(0.99, 3); const l = P.leastSquares(P.PAIRS); expect(l.b).toBeCloseTo(1.55, 9); expect(l.a).toBeCloseTo(-0.3, 9) })
  it('残差平方和 14、2.00、1.90；换刀 x ≈ 13.1', () => {
    expect(P.sse(P.PAIRS, 1, 3)).toBeCloseTo(14, 9); expect(P.sse(P.PAIRS, 1.5, 0)).toBeCloseTo(2, 9); expect(P.sse(P.PAIRS, 1.55, -0.3)).toBeCloseTo(1.9, 9)
    expect(P.changeX()).toBeCloseTo(13.097, 3)
  })
})
describe('第 7 课 独立性检验', () => {
  it('χ² = 3.907、7.814、15.629', () => {
    expect([100, 200, 400].map(n => { const t = P.table(n); return +P.chi2(t.a, t.b, t.c, t.d).toFixed(3) })).toEqual([3.907, 7.814, 15.629])
    expect(P.table(200)).toEqual({ a: 190, b: 10, c: 174, d: 26 })
  })
  it('每班 200 件时“假如无关”是 182、18', () => { const e = P.expected(P.table(200)); expect(e.a).toBeCloseTo(182, 9); expect(e.b).toBeCloseTo(18, 9) })
})
describe('拓展', () => {
  it('全概率 0.021，贝叶斯 0.238、0.286、0.476', () => {
    expect(P.totalProb(P.SHARES, P.RATES)).toBeCloseTo(0.021, 9)
    expect([0, 1, 2].map(i => +P.bayes(P.SHARES, P.RATES, i).toFixed(3))).toEqual([0.238, 0.286, 0.476])
  })
  it('钉板 1000 颗：1、10、55、103、201、240、203、125、54、7、1', () => { expect(P.galton(10, 1000)).toEqual([1, 10, 55, 103, 201, 240, 203, 125, 54, 7, 1]) })
})
