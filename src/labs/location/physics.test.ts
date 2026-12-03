// 产业区位实验室的计算核对：这里的数字要和规格卡 docs/specs/location.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { BEST, KM, PLOTS, PLOT_KEYS, TRADES, TRADE_KEYS, ZONE_KEYS, bestCrop, clusterBest, clusterCost, customers, edges, erosion, f, farmIncome, fit, g1, hubCost, labProfit, plantCost, shirtCost, shopProfit, spotKm, steelBest, steelCost, tempAt, threshold, tradeScore } from './physics'

describe('产业区位', () => {
  it('第 1 课：四块地的年平均气温约 18.0、17.7、16.2、12.6 ℃', () => {
    expect(PLOT_KEYS.map(k => tempAt(PLOTS[k].alt).toFixed(1))).toEqual(['18.0', '17.7', '16.2', '12.6'])
  })
  it('第 1 课：水稻宜平地，茶树宜缓坡，陡坡只宜林', () => {
    expect(PLOT_KEYS.map(k => fit('rice', k).level)).toEqual(['good', 'good', 'bad', 'bad'])
    expect(PLOT_KEYS.map(k => fit('tea', k).level)).toEqual(['bad', 'bad', 'good', 'bad'])
    expect(PLOT_KEYS.map(k => fit('wood', k).level)).toEqual(['ok', 'ok', 'good', 'good'])
    for (const k of PLOT_KEYS) expect(fit(BEST[k], k).level).toBe('good')
  })
  it('第 1 课：陡坡开垦水土流失重，种树轻；缓坡种茶轻', () => {
    expect(erosion('rice', 'steep')).toBe(2); expect(erosion('wood', 'steep')).toBe(0); expect(erosion('tea', 'hill')).toBe(0)
  })
  it('第 2 课：10、30、55 km 处的净收益和最合算的作物', () => {
    expect([farmIncome('veg', 10), farmIncome('fruit', 10), farmIncome('grain', 10)]).toEqual([4500, 3000, 1400])
    expect([farmIncome('veg', 30), farmIncome('fruit', 30), farmIncome('grain', 30)]).toEqual([1500, 2000, 1200])
    expect([farmIncome('veg', 55), farmIncome('fruit', 55), farmIncome('grain', 55)]).toEqual([-2250, 750, 950])
    expect([10, 30, 55].map(d => bestCrop(d))).toEqual(['veg', 'fruit', 'grain'])
  })
  it('第 2 课：分界在 25 km 和 50 km；通高速和冷链后蔬菜一直领先到 112.5 km', () => {
    expect(edges()).toEqual([25, 50]); expect(edges(true)).toEqual([112.5])
    expect(farmIncome('veg', 55, true)).toBe(3250); expect(bestCrop(55, true)).toBe('veg')
    expect(farmIncome('veg', 25)).toBe(2250); expect(farmIncome('fruit', 50)).toBe(1000)
  })
  it('第 3 课：糖厂 30、240、120，啤酒厂 30、6、42，电解铝厂 6760、6770、4190', () => {
    expect([20, 80, 0].map(x => plantCost('sugar', x).total)).toEqual([30, 240, 120])
    expect([20, 80, 0].map(x => plantCost('beer', x).total)).toEqual([30, 6, 42])
    expect([100, 80, 0].map(x => plantCost('alu', x).total)).toEqual([6760, 6770, 4190])
    expect(plantCost('alu', 0)).toEqual({ raw: 100, product: 40, power: 4050, total: 4190 })
    expect(spotKm('alu', 'raw')).toBe(KM.port)
  })
  it('第 4 课：三个年代三处的运费，最省的依次是煤矿旁、铁矿旁、港口旁', () => {
    const row = (e: 'early' | 'mid' | 'now') => [20, 40, 100].map(x => steelCost(e, x).total)
    row('early').forEach((v, i) => expect(v).toBeCloseTo([50, 60, 230][i], 9))
    row('mid').forEach((v, i) => expect(v).toBeCloseTo([50, 35, 130][i], 9))
    row('now').forEach((v, i) => expect(v).toBeCloseTo([126, 92, 10][i], 9))
    expect((['early', 'mid', 'now'] as const).map(steelBest)).toEqual(['coal', 'iron', 'port'])
  })
  it('第 5 课：1、4、8、12、20 家的成本是 162、78、71、74、86，最低在 8 家', () => {
    expect([1, 4, 8, 12, 20].map(n => clusterCost(n).total)).toEqual([162, 78, 71, 74, 86]); expect(clusterBest()).toBe(8)
  })
  it('第 6 课：沿海 19、38、57；内陆 23、27.5（通高速 24.5）、29', () => {
    expect([0, 10, 20].map(y => shirtCost('coast', y, false).total)).toEqual([19, 38, 57])
    expect(shirtCost('inland', 0, false).total).toBeCloseTo(23, 9); expect(shirtCost('inland', 10, false).total).toBeCloseTo(27.5, 9)
    expect(shirtCost('inland', 10, true).total).toBeCloseTo(24.5, 9); expect(shirtCost('inland', 20, true).total).toBeCloseTo(29, 9)
  })
  it('第 7 课：便利店的人口、至少要的顾客数和盈亏', () => {
    expect(ZONE_KEYS.map(z => Math.round(customers(z)))).toEqual([15708, 6283, 1178])
    expect(ZONE_KEYS.map(z => threshold(z))).toEqual([9000, 5000, 3400])
    expect(ZONE_KEYS.map(z => Math.round(shopProfit(z)))).toEqual([33540, 6416, -11110])
  })
  it('第 7 课：分拨中心 680、250、60 万元；研发公司 140、180、116 万元', () => {
    expect(ZONE_KEYS.map(z => hubCost(z).total)).toEqual([680, 250, 60]); expect(ZONE_KEYS.map(z => labProfit(z).total)).toEqual([140, 180, 116])
    for (const t of TRADE_KEYS) { const s = ZONE_KEYS.map(z => tradeScore(t, z)), best = t === 'hub' ? Math.min(...s) : Math.max(...s); expect(ZONE_KEYS[s.indexOf(best)]).toBe(TRADES[t].best) }
  })
  it('数字的写法', () => { expect(f(-2250)).toBe('−2250'); expect(f(15708)).toBe('15 708'); expect(g1(27.5)).toBe('27.5'); expect(g1(38)).toBe('38') })
})
