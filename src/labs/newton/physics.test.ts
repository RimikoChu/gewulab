// 牛顿运动定律实验室的计算核对：这里的数字要和规格卡 docs/specs/newton.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  BELT, CHUTE, DROP, HANGER, LIFT, LINERS, PULL, RAMP, RISE, RUBBER_V, TRACK, TRAIN, accelFromGate, accelFromScale, beltLimit, beltRide, chuteForces, chuteRun,
  fallTime, fitOrigin, fitSlope, liftAt, liftTrip, muFromSpeed, pullRun, rampBelt, robotAt, robotTrip, runout, stringTension, trainRun,
} from './physics'

describe('第 1 课 加速度和力', () => {
  it('补偿 4 N 阻力要垫高 61 mm', () => { expect(RISE).toBeCloseTo(61.2, 1) })
  it('10 N：20.00 ms、1.00 m/s、0.50 m/s²', () => { const r = pullRun(10, 20, true); expect(r.ms).toBeCloseTo(20, 2); expect(r.v).toBeCloseTo(1, 3); expect(r.a).toBeCloseTo(0.5, 6) })
  it('20、30、40 N 的遮光时间', () => {
    expect(pullRun(20, 20, true).ms).toBeCloseTo(14.14, 2); expect(pullRun(30, 20, true).ms).toBeCloseTo(11.55, 2); expect(pullRun(40, 20, true).ms).toBeCloseTo(10.0, 2)
  })
  it('图线斜率 0.050，倒数 20 kg', () => { const k = fitOrigin([10, 20, 30, 40].map(F => [F, pullRun(F, 20, true).a])); expect(k).toBeCloseTo(0.05, 6); expect(1 / k).toBeCloseTo(20, 6) })
  it('不垫高：10 N 25.82 ms / 0.30 m/s²，40 N 10.54 ms / 1.80 m/s²，交横轴于 4 N', () => {
    const a = pullRun(10, 20, false), b = pullRun(40, 20, false)
    expect(a.ms).toBeCloseTo(25.82, 2); expect(a.a).toBeCloseTo(0.3, 6); expect(a.v).toBeCloseTo(0.77, 2); expect(b.ms).toBeCloseTo(10.54, 2); expect(b.a).toBeCloseTo(1.8, 6)
    const l = fitSlope([[10, a.a], [40, b.a]]); expect(-l.b / l.k).toBeCloseTo(4, 6)
  })
  it('由遮光时间反推加速度', () => { expect(accelFromGate(TRACK.flag, 20, TRACK.gate)).toBeCloseTo(0.5, 6) })
})

describe('第 2 课 加速度和质量', () => {
  it('20 N 拉 20、40、50、80 kg', () => {
    expect(pullRun(PULL, 20, true).a).toBeCloseTo(1, 6); expect(pullRun(PULL, 40, true).ms).toBeCloseTo(20, 2)
    expect(pullRun(PULL, 50, true).ms).toBeCloseTo(22.36, 2); expect(pullRun(PULL, 80, true).ms).toBeCloseTo(28.28, 2); expect(pullRun(PULL, 80, true).a).toBeCloseTo(0.25, 6)
  })
  it('a–1/m 图线的斜率是 20 N，m × a 都是 20 N', () => {
    expect(fitOrigin([20, 40, 50, 80].map(m => [1 / m, pullRun(PULL, m, true).a]))).toBeCloseTo(20, 6)
    for (const m of [20, 40, 50, 80]) expect(m * pullRun(PULL, m, true).a).toBeCloseTo(20, 6)
  })
})

describe('第 3 课 牛顿第二定律', () => {
  it('三段：1.00 / 0 / −0.50 m/s²，8 + 12 + 16 = 36 m，15 s', () => {
    const [a, b, c] = robotTrip()
    expect(a.a).toBeCloseTo(1, 6); expect(a.v1).toBeCloseTo(4, 6); expect(a.x1).toBeCloseTo(8, 6)
    expect(b.a).toBeCloseTo(0, 6); expect(b.x1 - b.x0).toBeCloseTo(12, 6)
    expect(c.a).toBeCloseTo(-0.5, 6); expect(c.t1 - c.t0).toBeCloseTo(8, 6); expect(c.x1 - c.x0).toBeCloseTo(16, 6); expect(c.t1).toBeCloseTo(15, 6); expect(c.x1).toBeCloseTo(36, 6)
  })
  it('断开动力的那一刻速度还是 4 m/s', () => { expect(robotAt(7.0001).v).toBeCloseTo(4, 3) })
})

describe('第 4 课 牵引车和挂车', () => {
  it('不计阻力：a = 1.00，T₁ = 400 N，T₂ = 200 N', () => { const r = trainRun(false, 0); expect(r.a).toBeCloseTo(1, 6); expect(r.T1).toBeCloseTo(400, 6); expect(r.T2).toBeCloseTo(200, 6) })
  it('B 车 400 kg：a = 0.80，T₁ = 480 N，T₂ = 320 N', () => { const r = trainRun(true, 0); expect(r.a).toBeCloseTo(0.8, 6); expect(r.T1).toBeCloseTo(480, 6); expect(r.T2).toBeCloseTo(320, 6) })
  it('有阻力：a 变成 0.51 / 0.31，挂钩拉力不变', () => {
    const a = trainRun(false, TRAIN.k), b = trainRun(true, TRAIN.k)
    expect(a.drag).toBeCloseTo(392, 6); expect(a.a).toBeCloseTo(0.51, 6); expect(a.T1).toBeCloseTo(400, 6); expect(a.T2).toBeCloseTo(200, 6)
    expect(b.drag).toBeCloseTo(490, 6); expect(b.a).toBeCloseTo(0.31, 6); expect(b.T1).toBeCloseTo(480, 6); expect(b.T2).toBeCloseTo(320, 6)
  })
})

describe('第 5 课 滑槽', () => {
  it('不锈钢 2 kg：分力 11.8、支持力 15.7、摩擦力 3.9、合力 7.8 N', () => { const f = chuteForces(2, LINERS.steel.mu); expect(f.along).toBeCloseTo(11.76, 6); expect(f.N).toBeCloseTo(15.68, 6); expect(f.f).toBeCloseTo(3.92, 6); expect(f.net).toBeCloseTo(7.84, 6) })
  it('不锈钢：a = 3.92，到底 6.26 m/s，1.60 s，水平段 8.0 m', () => { const r = chuteRun(LINERS.steel.mu); expect(r.a).toBeCloseTo(3.92, 6); expect(r.v).toBeCloseTo(6.26, 2); expect(r.t).toBeCloseTo(1.6, 2); expect(r.run).toBeCloseTo(8, 6) })
  it('10 kg 各力乘 5，加速度不变', () => { const f = chuteForces(10, LINERS.steel.mu); expect(f.along).toBeCloseTo(58.8, 6); expect(f.N).toBeCloseTo(78.4, 6); expect(f.net / 10).toBeCloseTo(3.92, 6) })
  it('橡胶：量到 4.43 m/s，反推 a = 1.96、μ = 0.50，水平段 2.0 m', () => { expect(RUBBER_V).toBe(4.43); expect(muFromSpeed(RUBBER_V)).toBeCloseTo(0.5, 2); expect(runout(chuteRun(0.5).v, 0.5)).toBeCloseTo(2, 6); expect(CHUTE.L).toBe(5) })
  it('毛毡：滑不动，最大静摩擦力 12.5 N，实际 11.8 N', () => { const f = chuteForces(2, LINERS.felt.mu); expect(f.stuck).toBe(true); expect(f.max).toBeCloseTo(12.5, 1); expect(f.f).toBeCloseTo(11.76, 6); expect(chuteRun(0.8).a).toBe(0) })
})

describe('第 6 课 货梯', () => {
  it('上行：540、490、440 N；下行反过来', () => {
    expect(liftTrip('up').legs.map(l => l.N)).toEqual([540, 490, 440].map(n => expect.closeTo(n, 6)))
    expect(liftTrip('down').legs.map(l => l.N)).toEqual([440, 490, 540].map(n => expect.closeTo(n, 6)))
  })
  it('一趟 7 s、10 m、最大 2.0 m/s；由 540 N 反推 1.0 m/s²', () => {
    const t = liftTrip('up'); expect(t.T).toBe(7); expect(t.h).toBeCloseTo(10, 6); expect(t.vmax).toBeCloseTo(2, 6)
    expect(liftAt('up', 7).h).toBeCloseTo(10, 6); expect(liftAt('down', 7).h).toBeCloseTo(-10, 6); expect(accelFromScale(540, LIFT.m)).toBeCloseTo(1, 6)
  })
})

describe('第 7 课 传送带', () => {
  it('2.0 m/s：加速 1.02 s 走 1.02 m，总时间 3.01 s，划痕 1.02 m', () => { const r = beltRide(2); expect(r.a).toBeCloseTo(1.96, 6); expect(r.t1).toBeCloseTo(1.02, 2); expect(r.x1).toBeCloseTo(1.02, 2); expect(r.t).toBeCloseTo(3.01, 2); expect(r.scratch).toBeCloseTo(1.02, 2) })
  it('4.0 m/s：加速 2.04 s 走 4.08 m，总时间 2.27 s', () => { const r = beltRide(4); expect(r.t1).toBeCloseTo(2.04, 2); expect(r.x1).toBeCloseTo(4.08, 2); expect(r.t).toBeCloseTo(2.27, 2); expect(r.scratch).toBeCloseTo(4.08, 2) })
  it('6.0 m/s：全程加速，2.26 s，出口 4.43 m/s，划痕 8.55 m；界限 4.43 m/s', () => { const r = beltRide(6); expect(r.full).toBe(true); expect(r.t).toBeCloseTo(2.26, 2); expect(r.vOut).toBeCloseTo(4.43, 2); expect(r.scratch).toBeCloseTo(8.55, 2); expect(beltLimit()).toBeCloseTo(4.43, 2); expect(BELT.m * BELT.mu * 9.8).toBeCloseTo(9.8, 6) })
})

describe('拓展', () => {
  it('槽码 20 g：拉力 0.187 N，a = 0.47；200 g：1.31 N，a = 3.27', () => {
    const a = stringTension(HANGER.M, HANGER.light), b = stringTension(HANGER.M, HANGER.heavy)
    expect(a.T).toBeCloseTo(0.187, 3); expect(a.a).toBeCloseTo(0.47, 2); expect((a.W - a.T) / a.W).toBeCloseTo(0.048, 3)
    expect(b.T).toBeCloseTo(1.31, 2); expect(b.a).toBeCloseTo(3.27, 2); expect((b.W - b.T) / b.W).toBeCloseTo(0.333, 3)
  })
  it('跌落 0.80 m：0.40 s，3.96 m/s', () => { const r = fallTime(DROP.h); expect(r.t).toBeCloseTo(0.4, 2); expect(r.v).toBeCloseTo(3.96, 2) })
  it('爬坡皮带：光面 −0.86，花纹 1.96 m/s²，0.51 s 跟上', () => { expect(rampBelt(RAMP.smooth)).toBeCloseTo(-0.86, 2); expect(rampBelt(RAMP.ribbed)).toBeCloseTo(1.96, 2); expect(RAMP.v / rampBelt(RAMP.ribbed)).toBeCloseTo(0.51, 2) })
})
