// 气体和热力学定律实验室的计算核对：这里的数字要和规格卡 docs/specs/gas.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  L1, L2, L3, L3P, benchVolume, benchWork, bagVolume, bottlePressure, chamberPressure, chillerOut, cycle, cornerT, cylVolume, depthPressure, diveMinutes,
  freeVolume, heatCap, histogram, kelvin, liftBuoyancy, meanKinetic, numberDensity, pistonHeight, process, pvt, shareAbove, speeds, tankPressure, usableAir, wrongCelsius,
} from './physics'

describe('气体和热力学定律', () => {
  it('第 1 课：每 10 m 增加 1.0 × 10⁵ Pa，30 m 深是 4.0 × 10⁵ Pa', () => {
    expect(depthPressure(10)).toBeCloseTo(2e5, 6); expect(depthPressure(30)).toBeCloseTo(4e5, 6)
  })
  it('第 1 课：6.0 L 下放到 10、20、30 m 变成 3.0、2.0、1.5 L', () => {
    const pV = depthPressure(0) * L1.V0
    expect([10, 20, 30].map(h => cylVolume(pV, h))).toEqual([3, 2, 1.5].map(v => expect.closeTo(v, 6)))
  })
  it('第 1 课：30 m 处补到 6.0 L，提到 20 m 顶到 8.0 L；到水面会是 24 L', () => {
    const pV = depthPressure(30) * 6
    expect(cylVolume(pV, 20)).toBeCloseTo(8, 6); expect(freeVolume(pV, 0)).toBeCloseTo(24, 6)
  })
  it('第 2 课：7、27、47、67 ℃ 时 14.0、15.0、16.0、17.0 MPa', () => {
    expect(L2.temps.map(t => bottlePressure(t) / 1e6)).toEqual([14, 15, 16, 17].map(v => expect.closeTo(v, 6)))
    expect(bottlePressure(67) / bottlePressure(7)).toBeCloseTo(1.214, 3)
    expect(kelvin(-273)).toBe(0)
  })
  it('第 3 课：缸内 1.2 × 10⁵ Pa；87 ℃ 时活塞高 36.0 cm、3.60 L；对外做功 72 J', () => {
    expect(L3P).toBeCloseTo(1.2e5, 6)
    expect(pistonHeight(87)).toBeCloseTo(0.36, 6); expect(benchVolume(47)).toBeCloseTo(3.2, 6)
    expect(benchWork()).toBeCloseTo(72, 6); expect(L3.temps.length).toBe(4)
  })
  it('第 4 课：pV/T = 800 J/K；刚充完 22.0 MPa、冷却后 20.0 MPa；错算 10.4 MPa', () => {
    expect(pvt(1e5, 2400, 300)).toBeCloseTo(800, 6)
    expect(tankPressure(330) / 1e6).toBeCloseTo(22, 6); expect(tankPressure(300) / 1e6).toBeCloseTo(20, 6)
    expect(wrongCelsius() / 1e6).toBeCloseTo(10.4, 1)
  })
  it('第 4 课：可用 1800 L；水面 90 分钟、10 m 45 分钟、20 m 30 分钟', () => {
    expect(usableAir()).toBeCloseTo(1800, 6)
    expect([0, 10, 20].map(diveMinutes)).toEqual([90, 45, 30].map(v => expect.closeTo(v, 6)))
  })
  it('第 5 课：300 K 时数密度 2.4 × 10²⁵，速率 422 和 517 m/s，平均动能 6.2 × 10⁻²¹ J', () => {
    expect(numberDensity(1e5, 300) / 1e25).toBeCloseTo(2.4, 1)
    const s = speeds(300); expect(Math.round(s.vp)).toBe(422); expect(Math.round(s.vrms)).toBe(517)
    expect(meanKinetic(300) * 1e21).toBeCloseTo(6.2, 1)
    expect(Math.round(speeds(330).vp)).toBe(443); expect(Math.round(speeds(330).vrms)).toBe(542)
  })
  it('第 5 课：速率分布和规格卡一致；加压加热后 2.2 × 10⁵ Pa', () => {
    expect(histogram(300).map(x => +x.toFixed(1))).toEqual([1.0, 6.0, 13.1, 18.3, 19.3, 16.5, 11.8, 7.2, 3.8, 1.7])
    expect(histogram(330).map(x => +x.toFixed(1))).toEqual([0.8, 5.3, 11.8, 16.9, 18.6, 16.7, 12.7, 8.3, 4.8, 2.4])
    expect(shareAbove(300, 600)).toBeCloseTo(25.7, 1); expect(shareAbove(330, 600)).toBeCloseTo(29.9, 1)
    expect(chamberPressure(2, 300)).toBeCloseTo(2e5, 6); expect(chamberPressure(2, 330)).toBeCloseTo(2.2e5, 6)
  })
  it('第 6 课：每 1 K 2.0 J；快压到 450 K、0.87 L、4.1 × 10⁵ Pa', () => {
    expect(heatCap(1e5, 2.4, 300)).toBeCloseTo(2, 6)
    const f = process('fast'); expect(f.T).toBeCloseTo(450, 6); expect(f.V).toBeCloseTo(0.87, 2); expect(f.p / 1e5).toBeCloseTo(4.1, 1); expect(f.dU).toBe(300)
  })
  it('第 6 课：慢压做功 243 J 放热 243 J；锁住加热 400 K；快拉 250 K、3.8 L', () => {
    const s = process('slow'); expect(Math.round(s.W)).toBe(243); expect(s.dU).toBeCloseTo(0, 6); expect(s.p / 1e5).toBeCloseTo(2.8, 1)
    const l = process('lock'); expect(l.T).toBeCloseTo(400, 6); expect(l.p / 1e5).toBeCloseTo(1.33, 2)
    const u = process('pull'); expect(u.T).toBeCloseTo(250, 6); expect(u.V).toBeCloseTo(3.8, 1); expect(u.p / 1e5).toBeCloseTo(0.53, 2)
  })
  it('第 7 课：吸热 2280 J，放热 2040 J，净功 240 J，效率 10.5%', () => {
    const c = cycle()
    expect(c.legs.map(l => Math.round(l.Q))).toEqual([600, 1680, -1200, -840])
    expect(c.legs.map(l => Math.round(l.W))).toEqual([0, -480, 0, 240])
    expect(c.Q1).toBeCloseTo(2280, 6); expect(c.Q2).toBeCloseTo(2040, 6); expect(c.net).toBeCloseTo(240, 6); expect(c.area).toBeCloseTo(240, 6)
    expect(c.eff * 100).toBeCloseTo(10.5, 1); expect(cornerT('C')).toBeCloseTo(1200, 6)
  })
  it('拓展：提升袋 10 L → 15 L → 30 L，浮力 100、150、300 N；冷水机排热 400 J', () => {
    expect([20, 10, 0].map(h => liftBuoyancy(bagVolume(h, false)))).toEqual([100, 150, 300].map(v => expect.closeTo(v, 6)))
    expect(liftBuoyancy(bagVolume(0, true))).toBeCloseTo(100, 6)
    expect(chillerOut()).toBe(400)
  })
})
