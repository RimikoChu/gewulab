// 卫星定位实验室的计算核对：这里的数字要和规格卡 docs/specs/gnss.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  BEACONS, C, CONSTELLATION, FIELD_BIAS, GEO_R, HOME, MEO_H, MEO_R, PHONE, PLACES, SATS, SIDEREAL, SPACE_BIAS, SPOTS,
  arcLength, circle2, clockDrift, dist2, dist3, elevation, elevationGEO, errorDiamond, fixes, groundTrack, locate2d, locate2dBias, locate4,
  lonDegAt, moved, section, VISIBLE, norm3, orbitSpeed, periodByKepler, pseudo, range, satRange, shrinkFix, slantRange, sphere3, threeSatFix, toGeodetic, toSec, toXYZ, travelTime, ORBITS, westShift,
} from './physics'

describe('第 1 课 用时间量距离', () => {
  it('头顶的卫星：21528 km，71.81 ms', () => { expect(slantRange(MEO_H, 90)).toBeCloseTo(21528, 6); expect(travelTime(21528) * 1e3).toBeCloseTo(71.81, 2) })
  it('天边的卫星：27162 km，90.60 ms', () => { expect(slantRange(MEO_H, 0)).toBeCloseTo(27162, 0); expect(travelTime(slantRange(MEO_H, 0)) * 1e3).toBeCloseTo(90.60, 2) })
  it('钟快 1 μs 多 300 m，快 1 ms 多 300 km，1 ns 是 0.30 m', () => { expect(range(1e-6) * 1e3).toBeCloseTo(299.8, 1); expect(range(1e-3)).toBeCloseTo(299.8, 1); expect(range(1e-9) * 1e3).toBeCloseTo(0.30, 2) })
})

describe('第 2 课 一个距离一个圆', () => {
  it('到 A、B 都是 5 km（16.68 μs），到 C 13 km（43.36 μs）', () => {
    expect(dist2(SPOTS[0], BEACONS[0])).toBeCloseTo(5, 9); expect(dist2(SPOTS[0], BEACONS[1])).toBeCloseTo(5, 9); expect(dist2(SPOTS[0], BEACONS[2])).toBeCloseTo(13, 9)
    expect(travelTime(5) * 1e6).toBeCloseTo(16.68, 2); expect(travelTime(13) * 1e6).toBeCloseTo(43.36, 2)
  })
  it('A、B 两个圆交在 (4, 3) 和 (4, −3)；(4, −3) 到 C 是 16.28 km', () => {
    const p = circle2(BEACONS[0], 5, BEACONS[1], 5).sort((a, b) => b[1] - a[1])
    expect(p[0][0]).toBeCloseTo(4, 9); expect(p[0][1]).toBeCloseTo(3, 9); expect(p[1][1]).toBeCloseTo(-3, 9)
    expect(dist2([4, -3], BEACONS[2])).toBeCloseTo(16.28, 2)
  })
  it('三个距离解出 (4, 3)；挪到 (10, 5) 后距离是 11.18、5.39、6.71 km', () => {
    const p = locate2d(BEACONS, [5, 5, 13]); expect(p[0]).toBeCloseTo(4, 9); expect(p[1]).toBeCloseTo(3, 9)
    expect(BEACONS.map(b => +dist2(SPOTS[1], b).toFixed(2))).toEqual([11.18, 5.39, 6.71])
  })
})

describe('第 3 课 三个球面交出一个点', () => {
  it('手机在 (−2139.5, 4386.6, 4095.2)，离地心 6371.05 km', () => {
    expect(PHONE.map(v => +v.toFixed(1))).toEqual([-2139.5, 4386.6, 4095.2]); expect(norm3(PHONE)).toBeCloseTo(6371.05, 6)
  })
  it('四颗卫星的坐标、距离、仰角和规格卡一致', () => {
    expect(SATS[0].map(v => +v.toFixed(1))).toEqual([-6115.1, 12537.7, 24161.2])
    expect(SATS[3].map(v => +v.toFixed(1))).toEqual([-19427.9, 3425.7, 19727.6])
    expect([0, 1, 2, 3].map(i => +satRange(i).toFixed(1))).toEqual([22020.3, 23103.3, 23599.3, 23327.7])
    expect([0, 1, 2, 3].map(i => +(travelTime(satRange(i)) * 1e3).toFixed(2))).toEqual([73.45, 77.06, 78.72, 77.81])
    expect([0, 1, 2, 3].map(i => Math.round(elevation(i)))).toEqual([64, 44, 37, 41])
  })
  it('三个球面交于两点：一个就是手机（离地心 6371 km），另一个离地心 39770 km', () => {
    const [a, b] = sphere3(SATS.slice(0, 3), [0, 1, 2].map(satRange))
    expect(dist3(a, PHONE)).toBeLessThan(1e-6); expect(norm3(b)).toBeCloseTo(39770, -1)
  })
})

describe('第 4 课 手机的钟不准', () => {
  it('试验场：钟快 1 μs，三个伪距 5.30、5.30、13.30 km；三个交点', () => {
    const rho = [5, 5, 13].map(d => d + range(FIELD_BIAS))
    expect(rho.map(r => +r.toFixed(2))).toEqual([5.3, 5.3, 13.3])
    const near = (ps: [number, number][]) => ps.sort((p, q) => dist2(p, SPOTS[0]) - dist2(q, SPOTS[0]))[0].map(v => +v.toFixed(2))
    expect(near(circle2(BEACONS[0], rho[0], BEACONS[1], rho[1]))).toEqual([4, 3.48])
    expect(near(circle2(BEACONS[0], rho[0], BEACONS[2], rho[2]))).toEqual([3.26, 4.18])
    expect(near(circle2(BEACONS[1], rho[1], BEACONS[2], rho[2]))).toEqual([3.66, 3.04])
  })
  it('对钟：解出 (4, 3)，钟差 1.00 μs', () => {
    const s = locate2dBias(BEACONS, [5, 5, 13].map(d => d + range(FIELD_BIAS)))
    expect(s.p[0]).toBeCloseTo(4, 6); expect(s.p[1]).toBeCloseTo(3, 6); expect(travelTime(s.bias) * 1e6).toBeCloseTo(1, 6)
  })
  it('太空：伪距多 29.98 km；只用三颗星偏 41.2 km、在地下 39.2 km', () => {
    expect([0, 1, 2, 3].map(i => +pseudo(i).toFixed(1))).toEqual([22050.2, 23133.3, 23629.3, 23357.7])
    const f = threeSatFix(); expect(dist3(f, PHONE)).toBeCloseTo(41.2, 1); expect(norm3(f)).toBeCloseTo(6331.8, 1)
    expect(dist3(shrinkFix(SPACE_BIAS), PHONE)).toBeLessThan(1e-6)
  })
  it('四颗星：解出北纬 40°、东经 116°、海拔 50 m，钟差 0.100 ms', () => {
    const s = locate4(SATS, [0, 1, 2, 3].map(i => pseudo(i))), g = toGeodetic(s.p)
    expect(g.lat).toBeCloseTo(40, 6); expect(g.lon).toBeCloseTo(116, 6); expect(g.h * 1e3).toBeCloseTo(50, 3); expect(travelTime(s.bias) * 1e3).toBeCloseTo(0.1, 6)
  })
})

describe('第 5 课 卫星在哪儿', () => {
  it('静止轨道：23 时 56 分 4 秒，3.07 km/s；北纬 40° 看它仰角约 44°', () => {
    expect(orbitSpeed(GEO_R, SIDEREAL)).toBeCloseTo(3.07, 2); expect(elevationGEO(40)).toBeCloseTo(43.7, 1)
    const g = [0, 20000, 60000].map(t => groundTrack(ORBITS.geo.orbit, t))
    for (const p of g) { expect(p.lat).toBeCloseTo(0, 6); expect(p.lon).toBeCloseTo(116, 6) }
  })
  it('中圆轨道：周期 46376 s（12.88 小时），速度 3.78 km/s，每圈西移约 194°', () => {
    const T = periodByKepler(MEO_R); expect(T).toBeCloseTo(46376, -1); expect(T / 3600).toBeCloseTo(12.88, 2)
    expect(orbitSpeed(MEO_R, T)).toBeCloseTo(3.78, 2); expect(westShift(T)).toBeCloseTo(193.8, 1)
  })
  it('倾斜同步轨道的星下点南北到 55°，一天回到原处；星座 30 颗', () => {
    let hi = -90, lo = 90; for (let t = 0; t <= SIDEREAL; t += 600) { const p = groundTrack(ORBITS.igso.orbit, t); hi = Math.max(hi, p.lat); lo = Math.min(lo, p.lat) }
    expect(hi).toBeCloseTo(55, 0); expect(lo).toBeCloseTo(-55, 0)
    expect(groundTrack(ORBITS.igso.orbit, SIDEREAL).lon).toBeCloseTo(116, 6)
    expect(CONSTELLATION.meo + CONSTELLATION.geo + CONSTELLATION.igso).toBe(30)
  })
})

describe('第 6 课 把坐标变成经纬度', () => {
  it('坐标换成北纬 40.00°、东经 116.00°、海拔 50 m', () => {
    const g = toGeodetic(PHONE); expect(g.lon).toBeCloseTo(116, 9); expect(g.lat).toBeCloseTo(40, 9); expect(g.h * 1e3).toBeCloseTo(50, 6); expect(g.r).toBeCloseTo(6371.05, 6)
    const back = toXYZ(HOME.lat, HOME.lon, HOME.h); expect(dist3(back, PHONE)).toBeLessThan(1e-9)
  })
  it('纬度 1° 111.2 km、1″ 30.9 m；北纬 40° 经度 1° 85.2 km、1″ 23.7 m', () => {
    const a = arcLength(40)
    expect(a.latDeg).toBeCloseTo(111.2, 1); expect(a.latSec * 1e3).toBeCloseTo(30.9, 1); expect(a.lonDeg).toBeCloseTo(85.2, 1); expect(a.lonSec * 1e3).toBeCloseTo(23.7, 1)
  })
  it('往东 10 m 经度 +0.42″（0.00012°），往北 10 m 纬度 +0.32″（0.00009°）', () => {
    const e = moved(0.01, 0), n = moved(0, 0.01)
    expect(toSec(e.lon - HOME.lon)).toBeCloseTo(0.42, 2); expect(+(e.lon - HOME.lon).toFixed(5)).toBe(0.00012)
    expect(toSec(n.lat - HOME.lat)).toBeCloseTo(0.32, 2); expect(+(n.lat - HOME.lat).toFixed(5)).toBe(0.00009)
  })
})

describe('第 7 课 为什么有时不准', () => {
  it('菱形：广场 14.1 × 14.1，窄街 38.6 × 10.4，深谷 114.7 × 10.0（m）', () => {
    const d = (k: keyof typeof PLACES) => { const x = errorDiamond(10, PLACES[k].angle); return [+x.long.toFixed(1), +x.short.toFixed(1)] }
    expect(d('plaza')).toEqual([14.1, 14.1]); expect(d('street')).toEqual([38.6, 10.4]); expect(d('canyon')).toEqual([114.7, 10.0])
  })
  it('50 个定位点都落在菱形里', () => {
    const h = 15 * Math.PI / 180
    for (const [x, y] of fixes(10, 30)) { expect(Math.abs(-Math.sin(h) * x + Math.cos(h) * y)).toBeLessThanOrEqual(5 + 1e-9); expect(Math.abs(Math.sin(h) * x + Math.cos(h) * y)).toBeLessThanOrEqual(5 + 1e-9) }
    expect(fixes(10, 30).length).toBe(50)
  })
})

describe('拓展和随堂检测', () => {
  it('星上的钟：慢约 7 μs、快约 46 μs，合计每天快约 39 μs，约 12 km', () => {
    const d = clockDrift(); expect(d.sr).toBeCloseTo(-6.9, 1); expect(d.gr).toBeCloseTo(46.4, 1); expect(d.net).toBeCloseTo(39.5, 1); expect(range(d.net * 1e-6)).toBeCloseTo(11.9, 1)
  })
  it('第 6 题北纬 60° 经度 1° 约 56 km；第 8 题静止卫星下方晚 119 ms', () => {
    expect(lonDegAt(60)).toBeCloseTo(55.6, 1); expect(travelTime(35793) * 1e3).toBeCloseTo(119.4, 1); expect(GEO_R).toBe(42164); expect(C).toBe(299792.458)
  })
})

describe('第 4 课的剖面', () => {
  it('只用三颗星：交点在手机脚下约 39 km；钟差对准后回到手机', () => {
    const a = section(0); expect(a.depth).toBeCloseTo(-39.2, 1); expect(a.p[1]).toBeLessThan(-38)
    const b = section(SPACE_BIAS); expect(Math.hypot(...b.p)).toBeLessThan(1e-6)
    expect(Math.abs(b.lines[3].p[0] - b.p[0]) + Math.abs(b.lines[3].p[1] - b.p[1])).toBeLessThan(1e-6)
  })
})

describe('第 7 课的天空', () => {
  it('看得见的卫星：广场 10 颗、窄街 5 颗、深谷 4 颗', () => {
    for (const k of Object.keys(PLACES) as (keyof typeof PLACES)[]) expect(VISIBLE[k].filter(Boolean).length).toBe(PLACES[k].sats)
  })
})
