// 电动汽车实验室的计算核对：这里的数字要和规格卡 docs/specs/ev.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  AH_PER_MOL, CAR, CELL, CHARGE, LOAD3, MODEL, MOTOR, PACK, REGEN, SLOPE,
  accelMax, baseSpeed, batteryAt, cableR, chargeAh, charging, coulombs, cruiseForce, cruisePower, currentFor, drag, driveForce, energyWh,
  heatPower, hoursAt, kinetic, maxGrade, modelMoved, molBack, molOf, mps, pack, per100, rangeKm, recovered, sideForce, slopeR, stopDist, stopTime,
  terminal, timeTo, torque, tractionMax, wheelTorque,
} from './physics'

describe('电动汽车', () => {
  it('第 1 课：模型里从充满放到放完迁移 18 个 Li⁺；1 mol 电子合 26.8 A·h', () => {
    expect(modelMoved(MODEL.empty)).toBe(18)
    expect(AH_PER_MOL).toBeCloseTo(26.8, 1)
  })
  it('第 2 课：50 A 时 3.625 V，200 A 时 3.40 V，发热 60 W', () => {
    expect(terminal(CELL.E, CELL.r, 50)).toBeCloseTo(3.625, 6)
    expect(terminal(CELL.E, CELL.r, 200)).toBeCloseTo(3.4, 6)
    expect(heatPower(200, CELL.r)).toBeCloseTo(60, 6)
    expect(heatPower(50, CELL.r)).toBeCloseTo(3.75, 6)
  })
  it('第 2 课：由两组数据求出内阻 1.5 mΩ；100 A·h 以 50 A 放 2 h，合 370 W·h、3.73 mol、26 g 锂', () => {
    expect(slopeR([50, 3.625], [200, 3.4])).toBeCloseTo(1.5e-3, 9)
    expect(hoursAt(CELL.Q, 50)).toBe(2)
    expect(energyWh(CELL.E, CELL.Q)).toBeCloseTo(370, 6)
    expect(coulombs(CELL.Q)).toBe(3.6e5)
    expect(molOf(coulombs(CELL.Q))).toBeCloseTo(3.73, 2)
    expect(molOf(coulombs(CELL.Q)) * 7).toBeCloseTo(26.1, 1)
  })
  it('第 3 课：100 串 370 V、100 A·h、37 kW·h、0.15 Ω；再并一组 200 A·h、74 kW·h、0.075 Ω', () => {
    const a = pack(100, 1), b = pack(100, 2)
    expect(a.E).toBeCloseTo(370, 6); expect(a.Q).toBe(100); expect(a.kWh).toBeCloseTo(37, 6); expect(a.r).toBeCloseTo(0.15, 9)
    expect(b.E).toBeCloseTo(370, 6); expect(b.Q).toBe(200); expect(b.kWh).toBeCloseTo(74, 6); expect(b.r).toBeCloseTo(0.075, 9)
    expect(PACK.n).toBe(200)
  })
  it('第 3 课：74 kW 的负载，370 V 时 200 A，全并联 3.7 V 时 20000 A；电缆 2 mΩ，发热 80 W 和 800 kW', () => {
    const c = pack(1, 200)
    expect(c.E).toBeCloseTo(3.7, 6); expect(c.kWh).toBeCloseTo(74, 6)
    expect(currentFor(LOAD3, PACK.E)).toBeCloseTo(200, 6)
    expect(currentFor(LOAD3, c.E)).toBeCloseTo(20000, 4)
    expect(cableR()).toBeCloseTo(2e-3, 9)
    expect(heatPower(200, cableR())).toBeCloseTo(80, 6)
    expect(heatPower(20000, cableR())).toBeCloseTo(8e5, 2)
  })
  it('第 4 课：250 A 时每条边 30 N，转矩 300 N·m，车轮上 2970 N·m，驱动力 9000 N；电流减半转矩减半', () => {
    expect(sideForce(MOTOR.I)).toBeCloseTo(30, 6)
    expect(torque(MOTOR.I)).toBeCloseTo(300, 6)
    expect(torque(MOTOR.I / 2)).toBeCloseTo(150, 6)
    expect(wheelTorque(MOTOR.I)).toBeCloseTo(2970, 6)
    expect(driveForce(MOTOR.I)).toBeCloseTo(9000, 6)
    expect(torque(-MOTOR.I)).toBeCloseTo(-300, 6)
  })
  it('第 5 课：60 km/h 时达到最大功率；120 km/h 时牵引力 4500 N；阻力 300 N 和 600 N', () => {
    expect(baseSpeed() * 3.6).toBeCloseTo(60, 6)
    expect(tractionMax(mps(30)) * mps(30)).toBeCloseTo(75e3, 3)
    expect(tractionMax(mps(120))).toBeCloseTo(4500, 6)
    expect(drag(mps(60))).toBeCloseTo(300, 6)
    expect(drag(mps(120))).toBeCloseTo(600, 6)
    expect(accelMax(mps(60))).toBeCloseTo(4.83, 2)
    expect(accelMax(mps(120))).toBeCloseTo(2.17, 2)
  })
  it('第 5 课：60 km/h 匀速，平路 5 kW，10% 的坡 34.4 kW；最大功率时电池 501 A、332 V', () => {
    expect(cruisePower(mps(60))).toBeCloseTo(5000, 3)
    expect(cruiseForce(mps(60), SLOPE)).toBeCloseTo(2064, 6)
    expect(cruisePower(mps(60), SLOPE) / 1000).toBeCloseTo(34.4, 1)
    expect(maxGrade()).toBeCloseTo(0.5, 2)
    const b = batteryAt(CAR.Pmax)
    expect(b.I).toBeCloseTo(501, 0); expect(b.U).toBeCloseTo(332.4, 1); expect(b.U * b.I).toBeCloseTo(b.Pe, 3)
    expect(timeTo(mps(60))).toBeGreaterThan(3.3); expect(timeTo(mps(60))).toBeLessThan(3.5)
    expect(timeTo(mps(120))).toBeGreaterThan(8); expect(timeTo(mps(120))).toBeLessThan(9.5)
  })
  it('第 6 课：100 km/h 的动能 694 kJ，回收 417 kJ；50 km/h 只有四分之一', () => {
    expect(kinetic(mps(100)) / 1000).toBeCloseTo(694.4, 1)
    expect(recovered(mps(100)) / 1000).toBeCloseTo(416.7, 1)
    expect(kinetic(mps(50)) / 1000).toBeCloseTo(173.6, 1)
    expect(recovered(mps(50)) / 1000).toBeCloseTo(104.2, 1)
    expect(stopTime(mps(100))).toBeCloseTo(9.26, 2)
    expect(stopDist(mps(100))).toBeCloseTo(128.6, 1)
    expect(molBack(recovered(mps(100)))).toBeCloseTo(0.0117, 4)
    expect(REGEN.eta).toBe(0.6)
  })
  it('第 7 课：充 120 A·h，慢充 6 h、30 W，快充 0.4 h、6750 W、升温 21.6 ℃', () => {
    expect(chargeAh()).toBeCloseTo(120, 6)
    const s = charging(CHARGE.slow), f = charging(CHARGE.fast)
    expect(s.hours).toBeCloseTo(6, 6); expect(s.U).toBeCloseTo(371.5, 6); expect(s.P / 1000).toBeCloseTo(7.43, 2); expect(s.heat).toBeCloseTo(30, 6); expect(s.dT).toBeCloseTo(1.44, 2)
    expect(f.hours).toBeCloseTo(0.4, 6); expect(f.U).toBeCloseTo(392.5, 6); expect(f.P / 1000).toBeCloseTo(117.75, 2); expect(f.heat).toBeCloseTo(6750, 6); expect(f.dT).toBeCloseTo(21.6, 1)
    expect(f.stored).toBeCloseTo(44.4, 6)
    expect(f.heat / s.heat).toBeCloseTo(225, 6)
  })
  it('拓展课：百公里电耗 9.3、14.7、18.5 kW·h，续航 799、502、400 km；冬天 16.7 kW·h、376 km', () => {
    expect(per100(60)).toBeCloseTo(9.26, 2); expect(per100(100)).toBeCloseTo(14.75, 2); expect(per100(120)).toBeCloseTo(18.52, 2)
    expect(rangeKm(60)).toBeCloseTo(799, 0); expect(rangeKm(100)).toBeCloseTo(502, 0); expect(rangeKm(120)).toBeCloseTo(400, 0)
    expect(per100(100, true)).toBeCloseTo(16.75, 2); expect(rangeKm(100, true)).toBeCloseTo(376, 0)
  })
})
