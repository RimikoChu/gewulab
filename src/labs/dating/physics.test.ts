// 给地球测年龄实验室的计算核对：这里的数字要和规格卡 docs/specs/dating.md 里写的一致。
import { describe, expect, it } from 'vitest'
import * as P from './physics'

describe('给地球测年龄', () => {
  it('第 1 课：四对先后', () => {
    expect(P.order('l3', 'l1')).toBe('l1'); expect(P.order('l3', 'dyke')).toBe('l3'); expect(P.order('fault', 'dyke')).toBe('dyke'); expect(P.order('l4', 'fault')).toBe('fault')
  })
  it('第 1 课：110 m 石灰岩要 1100 万年，490 m 要 4900 万年', () => { expect(P.thick('l2')).toBe(110); expect(P.sedimentTime(110)).toBe(1.1e7); expect(P.TOTAL_THICK).toBe(490); expect(P.sedimentTime(P.TOTAL_THICK)).toBe(4.9e7) })
  it('第 2 课：三处露头各对北岸第 1、3、4 层，丙和第 3 层一样高', () => { expect(P.matchLayer('a')).toBe('l1'); expect(P.matchLayer('b')).toBe('l3'); expect(P.matchLayer('c')).toBe('l4'); expect(P.layerAt(P.OUTCROPS.c.y)).toBe('l3') })
  it('第 3 课：三个半衰期剩 1/8，D/P = 7；模拟的数接近理论', () => {
    expect(P.remain(3, 1)).toBe(1 / 8); expect(P.ratioFromAge(3, 1)).toBe(7); expect((1000 - 120) / P.DECAY_RUN.big[3]).toBeCloseTo(7.33, 2); expect(P.ageFromRatio(7, 1)).toBe(3)
    P.DECAY_RUN.big.forEach((v, i) => expect(Math.abs(v - 1000 * P.remain(i, 1))).toBeLessThan(13))
  })
  it('第 4 课：78% 约 2050 年，25% 是 11460 年，0.1% 约 5.7 万年', () => { expect(P.tens(P.c14Age('log'))).toBe(2050); expect(P.c14Age('coal')).toBe(11460); expect(P.ageFromRemain(P.C14_FLOOR, P.T_C14)).toBeCloseTo(57104, -1); expect(P.ageFromRemain(0.125, P.T_C14)).toBe(17190) })
  it('第 5 课：四个年龄，两只钟对得上', () => {
    expect((['base', 'ashA', 'dyke', 'ashB', 'sand'] as const).map(k => P.yi(P.age238(k)))).toEqual(['16.9', '5.00', '2.60', '1.62', '16.9'])
    expect((['base', 'ashA', 'dyke', 'ashB', 'sand'] as const).map(k => P.yi(P.age235(k)))).toEqual(['16.9', '5.00', '2.60', '1.62', '16.9'])
  })
  it('第 5 课：铀-238 到铅-206 是 8 次 α、6 次 β；铀-235 是 7 次、4 次', () => {
    expect(P.decayCounts(92, 238, 82, 206)).toEqual({ alpha: 8, beta: 6 }); expect(P.decayCounts(92, 235, 82, 207)).toEqual({ alpha: 7, beta: 4 })
    expect(P.CHAIN238.filter(s => s === 'a').length).toBe(8); expect(P.CHAIN238.filter(s => s === 'b').length).toBe(6); expect(P.chainPoints().at(-1)).toEqual([82, 206])
  })
  it('第 6 课：夹出来的上限和下限', () => {
    const f = (u: P.UnitKey) => { const b = P.bracket(u); return [b.old, b.young] }
    expect(f('l1')).toEqual(['base', 'ashA']); expect(f('l23')).toEqual(['ashA', 'dyke']); expect(f('fault')).toEqual(['dyke', 'ashB']); expect(P.bracket('l4').inside).toBe('ashB')
  })
  it('第 7 课：压成一天的时刻', () => {
    expect((['zircon', 'life', 'cambrian', 'dino', 'sapiens'] as const).map(k => P.clockOfDay(P.EVENTS[k].t))).toEqual(['1:03', '5:44', '21:11', '23:39', '最后 6 秒'])
    expect(P.clockOfDay(P.MEASURED.base)).toBe('15:11'); expect(P.clockOfDay(2.52)).toBe('22:41'); expect(P.clockOfDay(P.MEASURED.hearth)).toBe('最后 0.2 秒'); expect(P.PHANEROZOIC).toBeCloseTo(0.117, 3)
  })
  it('拓展：1 mg 现代碳约 6000 万个碳-14，每小时衰变不到 1 个', () => { expect(P.atomsC14(1)).toBeCloseTo(6.02e7, -5); expect(P.decaysPerHour(1)).toBeGreaterThan(0.75); expect(P.decaysPerHour(1)).toBeLessThan(1) })
})
