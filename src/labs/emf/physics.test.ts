// 闭合电路实验室的计算核对：这里的数字要和规格卡 docs/specs/emf.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  BAD, I3, I4, LOAD1, MOTOR, NEW, OHMMETER, OLD, PACK4, R5, T1, U0_4, UNKNOWN, axisIntercept, chargeWork, current, deflect7, dial7,
  efficiency, fitLine, lampWith, maxPower, motorAt, ohmScale, outputPower, packWith, potentialLoop, powerRow, row2, row4, shortCurrent, terminal, wireWith,
} from './physics'

describe('第 1 课 电动势', () => {
  it('接上 5.5 Ω：电流 2.00 A，电压 11.00 V', () => {
    const I = current(OLD.E, OLD.r, LOAD1)
    expect(I).toBeCloseTo(2, 6); expect(terminal(OLD.E, OLD.r, I)).toBeCloseTo(11, 6)
  })
  it('10 s 的能量账：20 C、240 J、220 J、20 J', () => {
    const w = chargeWork(OLD.E, 11, 2, T1)
    expect(w.q).toBeCloseTo(20, 6); expect(w.W).toBeCloseTo(240, 6); expect(w.out).toBeCloseTo(220, 6); expect(w.heat).toBeCloseTo(20, 6)
  })
})
describe('第 2 课 闭合电路的欧姆定律', () => {
  it('三只电阻的电流和路端电压', () => {
    expect(row2(23.5).I).toBeCloseTo(0.5, 6); expect(row2(23.5).U).toBeCloseTo(11.75, 6); expect(row2(23.5).Ui).toBeCloseTo(0.25, 6)
    expect(row2(11.5).I).toBeCloseTo(1, 6); expect(row2(5.5).U).toBeCloseTo(11, 6)
  })
  it('5.75 Ω：1.92 A，11.04 V，不是 2.00 A', () => {
    expect(row2(5.75).I.toFixed(2)).toBe('1.92'); expect(row2(5.75).U.toFixed(2)).toBe('11.04')
  })
  it('外电压加内电压等于电动势', () => { for (const R of [23.5, 11.5, 5.5]) { const L = potentialLoop(OLD.E, OLD.r, R); expect(L.inner + L.outer).toBeCloseTo(12, 9) } })
})
describe('第 3 课 路端电压', () => {
  it('旧电池 8 A 时 8.00 V，新电池 11.20 V', () => { expect(terminal(OLD.E, OLD.r, 8)).toBeCloseTo(8, 6); expect(terminal(NEW.E, NEW.r, 8)).toBeCloseTo(11.2, 6) })
  it('图线截距 12.0 V、斜率 0.50 Ω；短路电流 24 A 和 120 A', () => {
    const f = fitLine(I3.map(I => [I, terminal(OLD.E, OLD.r, I)] as [number, number]))
    expect(f.E).toBeCloseTo(12, 6); expect(f.r).toBeCloseTo(0.5, 6)
    expect(shortCurrent(OLD.E, OLD.r)).toBeCloseTo(24, 6); expect(shortCurrent(NEW.E, NEW.r)).toBeCloseTo(120, 6)
  })
})
describe('第 4 课 测电动势和内阻', () => {
  it('六组数据：0.40 A 12.28 V，2.40 A 10.68 V', () => { expect(row4(0.4).U).toBeCloseTo(12.28, 6); expect(row4(2.4).U).toBeCloseTo(10.68, 6) })
  it('画直线得 12.6 V、0.80 Ω', () => { const f = fitLine(I4.map(I => [I, row4(I).U] as [number, number])); expect(f.E).toBeCloseTo(12.6, 6); expect(f.r).toBeCloseTo(0.8, 6) })
  it('纵轴从 10.0 V 画起交在 3.25 A，从 0 画起交在 15.75 A', () => { expect(axisIntercept(UNKNOWN.E, UNKNOWN.r, U0_4)).toBeCloseTo(3.25, 6); expect(axisIntercept(UNKNOWN.E, UNKNOWN.r, 0)).toBeCloseTo(15.75, 6) })
})
describe('第 5 课 输出功率和效率', () => {
  it('R = r 时 72 W，效率 50%', () => { expect(maxPower(OLD.E, OLD.r)).toBeCloseTo(72, 6); expect(outputPower(OLD.E, OLD.r, 0.5)).toBeCloseTo(72, 6); expect(efficiency(OLD.r, 0.5)).toBeCloseTo(0.5, 6) })
  it('六档的输出功率：22.0、46.1、64.0、72.0、64.0、40.0 W', () => { expect(R5.map(R => powerRow(OLD, R).P.toFixed(1))).toEqual(['22.0', '46.1', '64.0', '72.0', '64.0', '40.0']) })
  it('5.5 Ω 效率 91.7%，0.1 Ω 效率 16.7%', () => { expect((efficiency(OLD.r, 5.5) * 100).toFixed(1)).toBe('91.7'); expect((efficiency(OLD.r, 0.1) * 100).toFixed(1)).toBe('16.7') })
})
describe('第 6 课 电动机', () => {
  it('新电池组 48.0 V、0.40 Ω', () => { expect(PACK4.E).toBeCloseTo(48, 9); expect(PACK4.r).toBeCloseTo(0.4, 9) })
  it('正常负载：46 V、230 W、线圈 15 W、机械 215 W、内阻 10 W、总 240 W、U/I 9.2 Ω', () => {
    const m = motorAt('normal')
    expect(m.U).toBeCloseTo(46, 6); expect(m.Pin).toBeCloseTo(230, 6); expect(m.Pcoil).toBeCloseTo(15, 6); expect(m.Pmech).toBeCloseTo(215, 6)
    expect(m.inner).toBeCloseTo(10, 6); expect(m.total).toBeCloseTo(240, 6); expect(m.ratio).toBeCloseTo(9.2, 6)
  })
  it('空转 1 A：47.60 V，U/I 47.6 Ω', () => { expect(motorAt('idle').U).toBeCloseTo(47.6, 6); expect(motorAt('idle').Pmech).toBeCloseTo(47, 6) })
  it('刹死：48 A、28.80 V、线圈发热 1382.4 W、U/I 等于线圈电阻', () => {
    const m = motorAt('stall')
    expect(m.I).toBeCloseTo(48, 6); expect(m.U).toBeCloseTo(28.8, 6); expect(m.Pcoil).toBeCloseTo(1382.4, 6); expect(m.Pmech).toBeCloseTo(0, 6); expect(m.ratio).toBeCloseTo(MOTOR.Rm, 6)
  })
})
describe('第 7 课 多用电表', () => {
  it('×10 挡量 150 Ω 偏转 50%，量 15 Ω 偏转 91%', () => { expect(deflect7('x10', 'A')).toBeCloseTo(0.5, 6); expect((deflect7('x10', 'B') * 100).toFixed(0)).toBe('91') })
  it('×1 挡量 15 Ω 偏转 50%；电压挡量电池组 48.0 V', () => { expect(deflect7('x1', 'B')).toBeCloseTo(0.5, 6); expect(deflect7('v50', 'pack') * 50).toBeCloseTo(48, 6) })
  it('刻度：75% 处 5，50% 处 15，25% 处 45；91% 处约 1.5', () => {
    expect(ohmScale(0.75, OHMMETER.Rin.x1)).toBeCloseTo(5, 6); expect(ohmScale(0.5, 15)).toBeCloseTo(15, 6); expect(ohmScale(0.25, 15)).toBeCloseTo(45, 6)
    expect(dial7(deflect7('x10', 'B'))).toBeCloseTo(1.5, 6)
  })
})
describe('拓展课', () => {
  it('一只坏电池：总电压 46.0 V 变成 38.0 V，坏的那只 3.5 V', () => {
    expect(packWith(false).U).toBeCloseTo(46, 6); expect(packWith(true).U).toBeCloseTo(38, 6); expect(packWith(true).each[3]).toBeCloseTo(3.5, 6); expect(packWith(true).each[0]).toBeCloseTo(11.5, 6)
    expect(BAD.r).toBe(1.7)
  })
  it('车灯：47.80 V 23.8 W；起步瞬间 28.73 V 8.6 W', () => {
    expect(lampWith(false).U.toFixed(2)).toBe('47.80'); expect(lampWith(false).P.toFixed(1)).toBe('23.8')
    expect(lampWith(true).U.toFixed(2)).toBe('28.73'); expect(lampWith(true).P.toFixed(1)).toBe('8.6'); expect(lampWith(true).I.toFixed(1)).toBe('48.2')
  })
  it('导线：1 mm² 0.034 Ω 13.6 W；4 mm² 0.0085 Ω 3.4 W', () => {
    expect(wireWith(1).R).toBeCloseTo(0.034, 9); expect(wireWith(1).P).toBeCloseTo(13.6, 6); expect(wireWith(4).R).toBeCloseTo(0.0085, 9); expect(wireWith(4).U).toBeCloseTo(0.17, 6)
  })
})
