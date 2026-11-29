// 碳循环和碳中和实验室的计算核对：这里的数字要和规格卡 docs/specs/carbonzero.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  absorbed, budget, captureNet, captureYear, carPerKm, critDepth, dissolved, forestNeeded, forestYear, globalYear, afterYears,
  hRatio, keeling, kilnCO2, ledger, LIMESTONE_T, outletPct, parkForest, perKWh, plantYear, co2PerMJ, reservoir, round, surfaceTemp, swing, toC, wagons, woodCO2,
} from './physics'

describe('第 1 课 一层大气', () => {
  it('没有大气：吸收 238 W/m²，地面 254.5 K、−18.6 ℃', () => {
    expect(absorbed(0.3)).toBeCloseTo(238, 6)
    expect(round(surfaceTemp(0.3, 0), 1)).toBe(254.5)
    expect(round(toC(surfaceTemp(0.3, 0)), 1)).toBe(-18.6)
  })
  it('吸收率 0.78：地面 14.9 ℃，向上 390.2，逆辐射 152.2，射向太空仍是 238', () => {
    const b = budget(0.3, 0.78)
    expect(round(toC(b.T), 1)).toBe(14.9); expect(round(b.up, 1)).toBe(390.2); expect(round(b.back, 1)).toBe(152.2)
    expect(round(b.through, 1)).toBe(85.8); expect(b.space).toBeCloseTo(238, 6)
  })
  it('吸收率 0.80：16.1 ℃；反照率 0.29：15.9 ℃', () => {
    expect(round(toC(surfaceTemp(0.3, 0.8)), 1)).toBe(16.1)
    expect(round(toC(surfaceTemp(0.29, 0.78)), 1)).toBe(15.9)
    expect(round(absorbed(0.29), 1)).toBe(241.4)
  })
})

describe('第 2 课 一度电的排放', () => {
  it('每 MJ 热：碳 111.8 g，甲烷 49.4 g，氢气 0', () => {
    expect(round(co2PerMJ('coal'), 1)).toBe(111.8); expect(round(co2PerMJ('gas'), 1)).toBe(49.4); expect(co2PerMJ('h2')).toBe(0)
  })
  it('煤：9.00 MJ，烧 274 g，排 1006 g；天然气：6.55 MJ，烧 118 g，排 323 g', () => {
    const c = perKWh('coal'), g = perKWh('gas')
    expect(round(c.heat, 2)).toBe(9); expect(round(c.fuel)).toBe(274); expect(round(c.co2)).toBe(1006)
    expect(round(g.heat, 2)).toBe(6.55); expect(round(g.fuel)).toBe(118); expect(round(g.co2)).toBe(323)
  })
  it('氢气：烧 46 g，生成 412 g 水', () => { const h = perKWh('h2'); expect(round(h.fuel)).toBe(46); expect(round(h.water)).toBe(412); expect(h.co2).toBe(0) })
  it('园区一年：天然气 16.17 万吨，改烧煤 50.32 万吨，约 2700 节车皮', () => {
    expect(round(plantYear('gas'), 2)).toBe(16.17); expect(round(plantYear('coal'), 2)).toBe(50.32); expect(round(wagons(plantYear('gas')), -2)).toBe(2700)
  })
})

describe('第 3 课 全球碳收支', () => {
  it('工业化前不增不减', () => { const g = globalYear('pre'); expect(g.rise).toBe(0); expect(g.photo).toBe(g.resp) })
  it('现在：排放 10.9，留在大气 5.1，升 2.4 ppm，占 47%', () => {
    const g = globalYear('now')
    expect(round(g.emit, 1)).toBe(10.9); expect(round(g.oceanSink, 1)).toBe(2.8); expect(round(g.landSink, 1)).toBe(3)
    expect(round(g.rise, 1)).toBe(5.1); expect(round(g.ppmRise, 1)).toBe(2.4); expect(round(g.airborne * 100)).toBe(47)
  })
  it('连过十年：420 → 444 ppm', () => { expect(round(afterYears('now', 10))).toBe(444) })
})

describe('第 4 课 森林', () => {
  it('中龄林净吸收 3.0 tC，折合 11.0 t；幼龄 1.0，成熟 0.2', () => {
    expect(round(forestYear('mid').net, 1)).toBe(3); expect(round(forestYear('mid').co2, 1)).toBe(11)
    expect(round(forestYear('young').net, 1)).toBe(1); expect(round(forestYear('old').net, 1)).toBe(0.2)
  })
  it('200 公顷一年 0.22 万吨，占电厂 1.4%；抵掉电厂要 14700 公顷', () => {
    expect(round(parkForest(), 2)).toBe(0.22); expect(round(parkForest() / plantYear('gas') * 100, 1)).toBe(1.4)
    expect(round(forestNeeded(plantYear('gas') * 1e4), -2)).toBe(14700)
  })
  it('一吨干木材折合 1.83 t 二氧化碳', () => { expect(round(woodCO2(1), 2)).toBe(1.83) })
})

describe('第 5 课 海洋', () => {
  it('溶解的二氧化碳：9.5、14.3、26.9 μmol/L', () => {
    expect(round(dissolved(280, 'warm'), 1)).toBe(9.5); expect(round(dissolved(420, 'warm'), 1)).toBe(14.3); expect(round(dissolved(420, 'cold'), 1)).toBe(26.9)
  })
  it('pH 8.2 → 8.1，氢离子是原来的 1.26 倍', () => { expect(round(hRatio(8.2, 8.1), 2)).toBe(1.26) })
})

describe('第 6 课 碳捕集', () => {
  it('每捕 1 吨多排 0.17 吨，净减少 0.83 吨；出塔约 0.4%', () => {
    const c = captureNet(1 / 0.9)
    expect(round(c.got, 2)).toBe(1); expect(round(c.extra, 2)).toBe(0.17); expect(round(c.net, 2)).toBe(0.83)
    expect(round(outletPct(), 1)).toBe(0.4)
  })
  it('500 m 5.0 MPa、30 ℃ 气体；800 m 7.9 MPa、39 ℃ 超临界；1500 m 14.8 MPa、60 ℃', () => {
    const a = reservoir(500), b = reservoir(800), c = reservoir(1500)
    expect(round(a.p, 1)).toBe(5); expect(round(a.T)).toBe(30); expect(a.super).toBe(false)
    expect(round(b.p, 1)).toBe(7.9); expect(round(b.T)).toBe(39); expect(b.super).toBe(true)
    expect(round(c.p, 1)).toBe(14.8); expect(round(c.T)).toBe(60); expect(c.super).toBe(true)
    expect(round(critDepth())).toBe(743)
  })
  it('全年捕到 14.56 万吨，再生热占燃料热 15.6%', () => { const y = captureYear(); expect(round(y.got, 2)).toBe(14.56); expect(round(y.share * 100, 1)).toBe(15.6) })
})

describe('第 7 课 园区的碳账', () => {
  it('石灰窑 3.80 万吨', () => { expect(round(kilnCO2(LIMESTONE_T) / 1e4, 2)).toBe(3.8) })
  it('现在 19.97；算上林 19.75；50% 11.89；90% 5.42', () => {
    expect(ledger(0, false, false).net).toBe(19.97); expect(ledger(0, false, true).net).toBe(19.75)
    expect(ledger(0.5, false, false).net).toBe(11.89); expect(ledger(0.9, false, false).net).toBe(5.42); expect(ledger(0.9, false, false).power).toBe(1.62)
  })
  it('90% 加捕集：捕 4.88、多排 0.84、净 1.38；再算林 1.16，还要约 1060 公顷', () => {
    const a = ledger(0.9, true, false), b = ledger(0.9, true, true)
    expect(a.got).toBe(4.88); expect(a.extra).toBe(0.84); expect(a.net).toBe(1.38); expect(b.net).toBe(1.16); expect(round(b.needHa, -1)).toBe(1060)
  })
})

describe('拓展', () => {
  it('汽油车每公里 160 g；电动车用煤电 151 g、燃气电 49 g、风光电 0', () => {
    expect(round(carPerKm('petrol'))).toBe(160); expect(round(carPerKm('ev', 'coal'))).toBe(151); expect(round(carPerKm('ev', 'gas'))).toBe(49); expect(carPerKm('ev', 'green')).toBe(0)
  })
  it('锯齿：一年高低差约 6 ppm，5 月最高、9 月最低，每年升 2.4 ppm', () => {
    const s = swing(); expect(round(s.range, 1)).toBe(6); expect(s.hiMonth).toBe(5); expect(s.loMonth).toBe(9)
    expect(keeling(3.3) - keeling(2.3)).toBeCloseTo(2.4, 6)
  })
})
