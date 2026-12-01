// 新能源和电网实验室的计算核对：这里的数字要和规格卡 docs/specs/renewable.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  airDensity, airPerSecond, balance, conductorMass, copperSame, dailyEnergy, dayLength, dayWater, hm, hourly, hydroPower, hydroShift, hydrogen, irradiance,
  lineLoss, minVoltage, moduleCount, moduleOut, pumpedWater, pvFarm, ratedSpeed, rhoOf, round, siteYield, solarNoon, storage, sunrise, sunset, thickRatio,
  waterPerKWh, windFarm, windPower, SHIFT_Q, FLOW_NORMAL,
} from './physics'

describe('第 1 课 一块光伏组件', () => {
  it('高原正对太阳：2000 W 照进来，40.0 V、10.50 A、420 W，效率 21%，1580 W 变成热', () => {
    const o = moduleOut(1000, 25)
    expect(o.light).toBe(2000); expect(round(o.U, 1)).toBe(40); expect(round(o.I, 2)).toBe(10.5); expect(round(o.P)).toBe(420)
    expect(round(o.eff * 100, 1)).toBe(21); expect(round(o.heat)).toBe(1580)
  })
  it('云飘过来：300 W/m²，3.15 A，126 W', () => { const o = moduleOut(300, 25); expect(round(o.I, 2)).toBe(3.15); expect(round(o.P)).toBe(126) })
  it('东部屋顶：800 W/m²、60 ℃，35.1 V、8.40 A、295 W，效率 18.4%，比高原少 30%', () => {
    const o = moduleOut(800, 60)
    expect(round(o.U, 1)).toBe(35.1); expect(round(o.I, 2)).toBe(8.4); expect(round(o.P)).toBe(295); expect(round(o.eff * 100, 1)).toBe(18.4)
    expect(round((1 - o.P / 420) * 100)).toBe(30)
    expect(round(moduleOut(240, 60).P)).toBe(88)
  })
  it('园区约 1667 万块组件', () => { expect(round(moduleCount() / 1e4)).toBe(1667) })
})

describe('第 2 课 一台风机', () => {
  it('空气密度：高原 0.878，海边 1.227 kg/m³', () => {
    expect(round(airDensity(70e3, 5), 3)).toBe(0.878); expect(round(airDensity(101.3e3, 15), 3)).toBe(1.227)
  })
  it('高原 5、10、13 m/s：0.25、1.99、3.00 MW；风的功率 0.62、4.97、10.91 MW', () => {
    const r = rhoOf('ridge')
    expect(round(windPower(5, r).elec / 1e6, 2)).toBe(0.25); expect(round(windPower(5, r).wind / 1e6, 2)).toBe(0.62)
    expect(round(windPower(10, r).elec / 1e6, 2)).toBe(1.99); expect(round(windPower(10, r).wind / 1e6, 2)).toBe(4.97)
    expect(round(windPower(13, r).elec / 1e6, 2)).toBe(3); expect(round(windPower(13, r).formula / 1e6, 2)).toBe(4.36); expect(round(windPower(13, r).wind / 1e6, 2)).toBe(10.91)
    expect(round(airPerSecond(10, r), 1)).toBe(99.3)
  })
  it('海边 10 m/s：2.78 MW；额定风速高原 11.5、海边 10.3 m/s', () => {
    expect(round(windPower(10, rhoOf('sea')).elec / 1e6, 2)).toBe(2.78)
    expect(round(ratedSpeed(rhoOf('ridge')), 1)).toBe(11.5); expect(round(ratedSpeed(rhoOf('sea')), 1)).toBe(10.3)
  })
})

describe('第 3 课 水电站', () => {
  it('峡谷：一台 0.42、两台 0.85、三台 1.27 GW；平原三台 0.11 GW', () => {
    expect(round(hydroPower(400, 120) / 1e9, 2)).toBe(0.42); expect(round(hydroPower(800, 120) / 1e9, 2)).toBe(0.85)
    expect(round(hydroPower(1200, 120) / 1e9, 2)).toBe(1.27); expect(round(hydroPower(1200, 10) / 1e9, 2)).toBe(0.11)
  })
  it('1 m³ 水发 0.294 度，1 度要 3.40 m³', () => { const w = waterPerKWh(120); expect(round(w.kwh, 3)).toBe(0.294); expect(round(w.m3, 2)).toBe(3.4) })
})

describe('第 4 课 一天的出力', () => {
  it('太阳正午 13:20；北纬 36° 夏至昼长约 14.45 h', () => {
    expect(hm(solarNoon(100))).toBe('13:20'); expect(round(dayLength(36, 23.44), 2)).toBe(14.45); expect(round(dayLength(36, -23.44), 2)).toBe(9.55)
  })
  it('夏至晴天：6:08 到 20:32，最大 5.95 GW，一天 42.84 GW·h，6.12 h', () => {
    expect(hm(sunrise('summer'))).toBe('6:08'); expect(hm(sunset('summer'))).toBe('20:32')
    expect(round(pvFarm(solarNoon(100)), 2)).toBe(5.95)
    const d = dailyEnergy(hourly(t => pvFarm(t)), 7)
    expect(round(d.E, 2)).toBe(42.84); expect(round(d.hours, 2)).toBe(6.12)
  })
  it('多云 30.29、阴 8.57 GW·h；冬至 8:32—18:08，最大 5.06 GW，一天 24.27 GW·h', () => {
    expect(round(dailyEnergy(hourly(t => pvFarm(t, 'summer', 'cloudy'))).E, 2)).toBe(30.29)
    expect(round(dailyEnergy(hourly(t => pvFarm(t, 'summer', 'overcast'))).E, 2)).toBe(8.57)
    expect(hm(sunrise('winter'))).toBe('8:32'); expect(hm(sunset('winter'))).toBe('18:08')
    expect(round(pvFarm(solarNoon(100), 'winter'), 2)).toBe(5.06)
    expect(round(dailyEnergy(hourly(t => pvFarm(t, 'winter'))).E, 2)).toBe(24.27)
    expect(irradiance(3, 'summer')).toBe(0)
  })
  it('风电：2 点 1.29 GW，14 点 0.08 GW，一天 13.56 GW·h', () => {
    expect(round(windFarm(2), 2)).toBe(1.29); expect(round(windFarm(14), 2)).toBe(0.08)
    expect(round(dailyEnergy(hourly(windFarm)).E, 2)).toBe(13.56)
  })
})

describe('第 5 课 选址', () => {
  it('光伏：A 1615 h、16.15 亿度，B 1488 h', () => {
    expect(round(siteYield('A', 'pv').hours)).toBe(1615); expect(round(siteYield('A', 'pv').yi, 2)).toBe(16.15); expect(round(siteYield('B', 'pv').hours)).toBe(1488)
  })
  it('风电：A 1314 h，B 2884 h，C 685 h，D 2084 h；C、D 不能建', () => {
    expect(round(siteYield('A', 'wind').hours)).toBe(1314); expect(round(siteYield('B', 'wind').hours)).toBe(2884)
    expect(round(siteYield('C', 'wind').hours)).toBe(685); expect(round(siteYield('D', 'wind').hours)).toBe(2084)
    expect(siteYield('C', 'pv').ok).toBe(false); expect(siteYield('D', 'wind').ok).toBe(false)
  })
})

describe('第 6 课 对账和储能', () => {
  it('不储能：多 17.47、缺 15.87 GW·h；水电一天 20.32', () => {
    const b = balance()
    expect(round(b.surplus, 2)).toBe(17.47); expect(round(b.deficit, 2)).toBe(15.87)
    expect(round(b.hydro.reduce((a, x) => a + x, 0), 2)).toBe(20.32)
    expect(round(b.gen.reduce((a, x) => a + x, 0), 2)).toBe(76.73); expect(round(b.load.reduce((a, x) => a + x, 0), 2)).toBe(75.12)
  })
  it('电池：充进 12.00、放出 10.20、亏 1.80，剩弃电 5.47、缺口 5.67', () => {
    const s = storage('battery', balance().diff)
    expect(round(s.inE, 2)).toBe(12); expect(round(s.outE, 2)).toBe(10.2); expect(round(s.lost, 2)).toBe(1.8)
    expect(round(s.curtail, 2)).toBe(5.47); expect(round(s.gap, 2)).toBe(5.67)
    expect(s.out.slice(0, 10).every(x => x === 0)).toBe(true)
  })
  it('抽水蓄能：放出 9.00，缺口 6.87；12 GW·h 要抬约 1100 万 m³ 水', () => {
    const s = storage('pumped', balance().diff)
    expect(round(s.outE, 2)).toBe(9); expect(round(s.gap, 2)).toBe(6.87)
    expect(round(pumpedWater(12) / 100) * 100).toBe(1100)
    expect(round(15.87 / 0.85, 2)).toBe(18.67)
  })
})

describe('第 7 课 特高压', () => {
  it('线路总电阻 17.4 Ω；±500 kV：4000 A、278.4 MW、6.96%', () => {
    const a = lineLoss(500)
    expect(round(a.R, 1)).toBe(17.4); expect(round(a.I)).toBe(4000); expect(round(a.loss / 1e6, 1)).toBe(278.4); expect(round(a.frac * 100, 2)).toBe(6.96)
    expect(round(a.drop / 1e3, 1)).toBe(69.6); expect(round(a.arrive / 1e9, 2)).toBe(3.72)
  })
  it('±800 kV：2500 A、108.8 MW、2.72%；±1100 kV：1818 A、57.5 MW、1.44%', () => {
    const b = lineLoss(800), c = lineLoss(1100)
    expect(round(b.I)).toBe(2500); expect(round(b.loss / 1e6, 1)).toBe(108.8); expect(round(b.frac * 100, 2)).toBe(2.72)
    expect(round(c.I)).toBe(1818); expect(round(c.loss / 1e6, 1)).toBe(57.5); expect(round(c.frac * 100, 2)).toBe(1.44)
  })
  it('损耗 5%：每极至少 590 kV；铝 4.05 万吨，加粗 2.56 倍要 10.37 万吨；同电阻的铜 2931 mm²、7.83 万吨', () => {
    expect(round(minVoltage(0.05))).toBe(590)
    expect(round(conductorMass() / 1e4, 2)).toBe(4.05); expect(round(thickRatio(), 2)).toBe(2.56)
    expect(round(conductorMass(5000 * thickRatio()) / 1e4, 2)).toBe(10.37)
    expect(round(copperSame())).toBe(2931); expect(round(conductorMass(copperSame(), 'cu') / 1e4, 2)).toBe(7.83)
  })
})

describe('拓展', () => {
  it('水光互补：水量不变，弃电 14.93、缺口 13.33；加电池后 2.93、3.13', () => {
    expect(dayWater(SHIFT_Q)).toBe(dayWater(FLOW_NORMAL)); expect(dayWater(FLOW_NORMAL)).toBe(6912)
    const b = hydroShift(); expect(round(b.surplus, 2)).toBe(14.93); expect(round(b.deficit, 2)).toBe(13.33)
    const s = storage('battery', b.diff); expect(round(s.curtail, 2)).toBe(2.93); expect(round(s.gap, 2)).toBe(3.13); expect(round(s.outE, 2)).toBe(10.2)
  })
  it('绿电制氢：每千克 39.7、实际 56.7 kW·h；5.47 GW·h 得 96.5 t 氢、用 868 t 水、放 772 t 氧', () => {
    const h = hydrogen(5.47)
    expect(round(h.ideal, 1)).toBe(39.7); expect(round(h.real, 1)).toBe(56.7); expect(round(h.h2, 1)).toBe(96.5); expect(round(h.water)).toBe(868); expect(round(h.o2)).toBe(772)
  })
})
