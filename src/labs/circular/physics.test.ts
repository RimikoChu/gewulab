// 圆周运动实验室的计算核对：这里的数字要和规格卡 docs/specs/circular.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { BANK, CAR_W, CONE_SET, FLAT, HUMP_AT, HUMP_LEN, HUMP_SPAN, HUMP_TOP, KART, LOOP, LOOP_V, TRAIN_V, WHEEL, aC, bankAngle, bankFriction, bankGive, bankNormal, bankSlip, chain, coneOmega, coneTension, crestN, deg, demoGrids, dipN, flatTurn, humpAt, lapTime, loopLeave, loopSpeed, loopTop, maxFriction, needForce, normalOnHump, omegaOf, omegaVR, periodOf, rimSpeed, trainDesign, trainTurn, vCritical, vDesign, vMaxFlat } from './physics'

describe('圆周运动', () => {
  it('第 1 课：2 r/s 时 T = 0.5 s，ω = 12.57 rad/s，A 点 3.77 m/s，B 点 1.88 m/s', () => {
    expect(periodOf(2)).toBeCloseTo(0.5, 6); expect(omegaOf(2)).toBeCloseTo(12.566, 2)
    expect(rimSpeed(2, WHEEL.rA)).toBeCloseTo(3.77, 2); expect(rimSpeed(2, WHEEL.rB)).toBeCloseTo(1.885, 2)
    expect(rimSpeed(4, WHEEL.rA)).toBeCloseTo(7.54, 2)
  })
  it('第 1 课：链速 1.51 m/s，两链轮 37.7、12.6 rad/s，后轮轮缘 1.76 m/s', () => {
    const c = chain()
    expect(c.v).toBeCloseTo(1.508, 3); expect(c.w1).toBeCloseTo(37.70, 2); expect(c.w2).toBeCloseTo(12.566, 2); expect(c.n2).toBeCloseTo(2, 6); expect(c.vWheel).toBeCloseTo(1.759, 3)
    expect(c.w1 / c.w2).toBeCloseTo(KART.r2 / KART.r1, 6)
  })
  it('第 2 课：a = v²÷r，三组是 1.96、7.84、3.92 m/s²', () => {
    expect(aC(7, 25)).toBeCloseTo(1.96, 6); expect(aC(14, 25)).toBeCloseTo(7.84, 6); expect(aC(14, 50)).toBeCloseTo(3.92, 6)
    expect(omegaVR(7, 25)).toBeCloseTo(0.28, 6); expect(omegaVR(14, 50)).toBeCloseTo(0.28, 6); expect(lapTime(14, 25)).toBeCloseTo(11.22, 2); expect(lapTime(7, 25)).toBeCloseTo(22.44, 2)
  })
  it('第 3 课：格数之比 2:1、2:1、4:1、9:1', () => {
    expect(demoGrids('mass').left).toBe(2); expect(demoGrids('radius').left).toBe(2); expect(demoGrids('omega2').left).toBe(4); expect(demoGrids('omega3').left).toBe(9)
  })
  it('第 4 课：干路面最多 9408 N、19.8 m/s；湿路面 4704 N、14.0 m/s', () => {
    expect(maxFriction(FLAT.mu.dry)).toBeCloseTo(9408, 6); expect(vMaxFlat(FLAT.mu.dry, FLAT.r)).toBeCloseTo(19.80, 2)
    expect(maxFriction(FLAT.mu.wet)).toBeCloseTo(4704, 6); expect(vMaxFlat(FLAT.mu.wet, FLAT.r)).toBeCloseTo(14.0, 6)
  })
  it('第 4 课：12、18、25 m/s 要 3456、7776、15000 N；干 18 过得去，干 25、湿 18 滑出，湿 12 过得去', () => {
    expect(needForce(12, 50)).toBeCloseTo(3456, 6); expect(needForce(18, 50)).toBeCloseTo(7776, 6); expect(needForce(25, 50)).toBeCloseTo(15000, 6)
    expect(flatTurn(18, 'dry').ok).toBe(true); expect(flatTurn(25, 'dry').ok).toBe(false); expect(flatTurn(18, 'wet').ok).toBe(false); expect(flatTurn(12, 'wet').ok).toBe(true)
    expect(flatTurn(25, 'dry').slideR).toBeCloseTo(79.7, 1)
  })
  it('第 5 课：倾角 22.2°，设计速度 20 m/s，这时摩擦力为 0、支持力 12702 N', () => {
    expect(deg(bankAngle())).toBeCloseTo(22.2, 1); expect(vDesign()).toBeCloseTo(20, 6)
    expect(bankFriction(20)).toBeCloseTo(0, 6); expect(bankNormal(20)).toBeCloseTo(12702, 0); expect(bankGive()).toBeCloseTo(4800, 6); expect(needForce(20, BANK.r)).toBeCloseTo(4800, 6)
  })
  it('第 5 课：25 m/s 摩擦力 2500 N 沿坡向下，15 m/s 是 1944 N 沿坡向上；结冰时 2.08、−1.62 m/s²', () => {
    expect(bankFriction(25)).toBeCloseTo(2500, 0); expect(bankFriction(15)).toBeCloseTo(-1944, 0)
    expect(bankSlip(25)).toBeCloseTo(2.08, 2); expect(bankSlip(15)).toBeCloseTo(-1.62, 2)
  })
  it('第 6 课：桥顶 8760、5010、2040 N；凹底 14760、18510、21480 N；临界 19.8 m/s', () => {
    expect(CAR_W).toBeCloseTo(11760, 6)
    expect(crestN(10)).toBeCloseTo(8760, 6); expect(crestN(15)).toBeCloseTo(5010, 6); expect(crestN(18)).toBeCloseTo(2040, 6)
    expect(dipN(10)).toBeCloseTo(14760, 6); expect(dipN(15)).toBeCloseTo(18510, 6); expect(dipN(18)).toBeCloseTo(21480, 6)
    expect(vCritical(40)).toBeCloseTo(19.80, 2)
  })
  it('第 6 课：竖曲线首尾接平，桥顶高 6.92 m，沿路各处的支持力和桥顶、凹底公式对得上，18 m/s 全程不离地', () => {
    expect(humpAt(HUMP_LEN).y).toBeCloseTo(0, 6); expect(humpAt(HUMP_LEN).u).toBeCloseTo(HUMP_SPAN, 6); expect(humpAt(HUMP_LEN).pitch).toBeCloseTo(0, 9)
    expect(humpAt(HUMP_AT.crest1).y).toBeCloseTo(HUMP_TOP, 6); expect(HUMP_TOP).toBeCloseTo(6.92, 2); expect(humpAt(HUMP_AT.dip).y).toBeCloseTo(0, 6)
    expect(normalOnHump(HUMP_AT.crest1, 18)).toBeCloseTo(crestN(18), 4); expect(normalOnHump(HUMP_AT.dip, 15)).toBeCloseTo(dipN(15), 4)
    for (let l = 0; l <= HUMP_LEN; l += 0.5) expect(normalOnHump(l, 18)).toBeGreaterThan(0)
  })
  it('第 7 课：临界 9.90 m/s；14 m/s 时轨道压车 11760 N；7 m/s 绳模型过不去、杆模型向上托 5880 N', () => {
    expect(vCritical(LOOP.r)).toBeCloseTo(9.899, 3)
    expect(loopTop(LOOP_V.fast, 'rope').N).toBeCloseTo(11760, 6); expect(loopTop(LOOP_V.crit, 'rope').N).toBe(0); expect(loopTop(LOOP_V.crit, 'rope').ok).toBe(true)
    expect(loopTop(7, 'rope').ok).toBe(false); expect(loopTop(7, 'rod').ok).toBe(true); expect(loopTop(7, 'rod').N).toBeCloseTo(-5880, 6)
  })
  it('第 7 课：最低点速度 24.2、22.1、21 m/s；7 m/s 时在离最高点 33.6° 处脱离', () => {
    expect(loopSpeed(14, 0)).toBeCloseTo(24.25, 2); expect(loopSpeed(LOOP_V.crit, 0)).toBeCloseTo(22.14, 2); expect(loopSpeed(7, 0)).toBeCloseTo(21, 6); expect(loopSpeed(7, Math.PI)).toBeCloseTo(7, 6)
    expect(deg(loopLeave(7))).toBeCloseTo(33.6, 1); expect(loopLeave(LOOP_V.crit)).toBeCloseTo(0, 3)
  })
  it('拓展：圆锥摆 30° 时 4.76 rad/s、拉力 1.13 N；60° 时 6.26 rad/s、1.96 N', () => {
    expect(coneOmega(CONE_SET.slow)).toBeCloseTo(4.757, 3); expect(coneTension(CONE_SET.slow)).toBeCloseTo(1.132, 3)
    expect(coneOmega(CONE_SET.fast)).toBeCloseTo(6.261, 3); expect(coneTension(CONE_SET.fast)).toBeCloseTo(1.96, 6)
  })
  it('拓展：火车规定速度 23.4 m/s；30 m/s 挤外轨约 22.0 kN，15 m/s 挤内轨约 20.2 kN', () => {
    expect(trainDesign()).toBeCloseTo(23.4, 1); expect(trainTurn(TRAIN_V.design).rail).toBe('none'); expect(trainTurn(TRAIN_V.design).give / 1000).toBeCloseTo(34.2, 1)
    expect(trainTurn(30).rail).toBe('outer'); expect(trainTurn(30).gap / 1000).toBeCloseTo(22.0, 1); expect(trainTurn(30).need / 1000).toBeCloseTo(56.3, 1)
    expect(trainTurn(15).rail).toBe('inner'); expect(trainTurn(15).gap / 1000).toBeCloseTo(-20.2, 1); expect(trainTurn(15).need / 1000).toBeCloseTo(14.1, 1)
  })
})
