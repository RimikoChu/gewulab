// 酶和细胞呼吸实验室的计算核对：这里的数字要和规格卡 docs/specs/respire.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { activityPH, activityT, aerobicTotals, atpPool, atpRank, atpYield, bubbles, co2Ratio, count, dichromate, energyShare, fehling, gas, glow, mode, pct, recover, reducingSugar, split, stage, storage, storageMin } from './physics'

describe('酶和细胞呼吸', () => {
  it('第 1 课：1 号几乎没有气泡，4 号很多，卫生香猛烈复燃', () => {
    expect(bubbles(1).level).toBe(0); expect(bubbles(3).splint).toBe('复燃'); expect(bubbles(4)).toMatchObject({ level: 3, splint: '猛烈复燃' })
  })
  it('第 2 课：淀粉酶只水解淀粉，斐林试剂检验一红一蓝', () => {
    expect(reducingSugar('starch')).toBe(true); expect(reducingSugar('sucrose')).toBe(false)
    expect(fehling('starch')).toBe('砖红色沉淀'); expect(fehling('sucrose')).toBe('蓝色')
  })
  it('第 3 课：温度曲线 20 ℃ 约 8%、40 ℃ 约 53%、60 ℃ 100%、80 ℃ 约 6%', () => {
    expect(pct(activityT(0))).toBe(0); expect(activityT(0)).toBeCloseTo(0.003, 3)
    expect(pct(activityT(20))).toBe(8); expect(pct(activityT(40))).toBe(53); expect(pct(activityT(60))).toBe(100); expect(pct(activityT(80))).toBe(6); expect(pct(activityT(100))).toBe(0)
  })
  it('第 3 课：冰过的放回 60 ℃ 恢复到 100%，煮过的约 0；pH 5、9 约 17%', () => {
    expect(recover(0)).toBe(1); expect(pct(recover(100))).toBe(0)
    expect(pct(activityPH(5))).toBe(17); expect(pct(activityPH(9))).toBe(17); expect(pct(activityPH(7))).toBe(100); expect(pct(activityPH(3))).toBe(0)
  })
  it('第 4 课：ATP 8、ADP 2，拆 3 个后 5、5，装回 3 个后 8、2；只有 ATP 能让发光器粉末发光', () => {
    const a = atpPool(8, 2, 3, 0); expect(a).toEqual({ atp: 5, adp: 5 }); expect(atpPool(a.atp, a.adp, 0, 3)).toEqual({ atp: 8, adp: 2 })
    expect(glow('atp')).toBe(true); expect(glow('glucose')).toBe(false)
  })
  it('第 5 课：等量葡萄糖，有氧和无氧放出二氧化碳 3 : 1；只有无氧时重铬酸钾变灰绿色', () => {
    expect(co2Ratio()).toBe(3); expect(dichromate('ana')).toBe('灰绿色'); expect(dichromate('aer')).toBe('橙色')
  })
  it('第 6 课：三个阶段的分子数和总反应式', () => {
    expect(count(1, '[H]', 'give')).toBe(4); expect(count(2, 'CO₂', 'give')).toBe(6); expect(count(2, 'H₂O', 'take')).toBe(6); expect(count(3, 'H₂O', 'give')).toBe(12)
    expect(stage(3).place).toBe('线粒体内膜'); expect(stage(3).energy).toBe('大量')
    expect(aerobicTotals()).toEqual({ o2: 6, h2oIn: 6, co2: 6, h2oOut: 12, h: 24 })
  })
  it('第 6 课：977.28 kJ 占 2870 kJ 约 34%，相当于 32 mol ATP；乳酸发酵约 31%、2 mol', () => {
    expect(energyShare('aer').share).toBeCloseTo(0.3405, 4); expect(energyShare('aer').molATP).toBeCloseTo(32, 6)
    expect(Math.round(energyShare('lac').share * 100)).toBe(31); expect(energyShare('lac').molATP).toBeCloseTo(2, 6)
  })
  it('第 7 课：三种通气的算账', () => {
    const f = gas('full'), l = gas('low'), s = gas('seal')
    expect(split(f.o2, f.co2)).toEqual({ aerGlu: 2, anaCO2: 0, anaGlu: 0, etoh: 0 }); expect(mode(f.o2, f.co2)).toBe('aer'); expect(atpYield(f.o2, f.co2)).toBe(64)
    expect(split(l.o2, l.co2)).toEqual({ aerGlu: 1, anaCO2: 2, anaGlu: 1, etoh: 2 }); expect(mode(l.o2, l.co2)).toBe('both'); expect(atpYield(l.o2, l.co2)).toBe(34)
    expect(split(s.o2, s.co2)).toEqual({ aerGlu: 0, anaCO2: 6, anaGlu: 3, etoh: 6 }); expect(mode(s.o2, s.co2)).toBe('ana'); expect(atpYield(s.o2, s.co2)).toBe(6)
    expect(gas('seal', 'lacto')).toEqual({ o2: 0, co2: 0 }); expect(atpRank('full')).toBe('多'); expect(atpRank('seal')).toBe('很少')
  })
  it('拓展 1：0、5%、21% 时二氧化碳释放总量 10、约 6.8、约 9.7，最低在 4% 附近', () => {
    expect(storage(0).total).toBeCloseTo(10, 6); expect(storage(5).total).toBeCloseTo(6.8, 1); expect(storage(21).total).toBeCloseTo(9.7, 1)
    const m = storageMin(); expect(Math.round(m.x)).toBe(4); expect(m.total).toBeCloseTo(6.7, 1)
  })
})
