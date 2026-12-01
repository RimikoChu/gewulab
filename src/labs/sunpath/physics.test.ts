// 昼夜长短和正午太阳高度实验室的计算核对：这里的数字要和规格卡 docs/specs/sunpath.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  TERM, TILT, FRONT_H, POLE, altitudeAt, azimuthRise, clock, dateOf, dayArc, dayLength, dayOfYear, declination, directDays, dms, floorsShaded,
  halfYears, hm, latText, meanSpeed, midnightAltitude, minutes, noonAltitude, overhangShade, polarLimit, receive, shaded, shadow, shadowSide,
  spacing, spacingAt, speed, standYaw, shadowTip, sunVector, sunrise, sunset, tilt, winterNoon,
} from './physics'

const diff = (a: number, b: number) => { const m = minutes(a) - minutes(b); return `${Math.floor(m / 60)} 小时 ${String(m % 60).padStart(2, '0')} 分` }

describe('日期和写法', () => {
  it('二分二至是第 80、173、266、356 天', () => {
    expect([dayOfYear(3, 21), dayOfYear(6, 22), dayOfYear(9, 23), dayOfYear(12, 22)]).toEqual([80, 173, 266, 356])
    expect(dateOf(121)).toEqual([5, 1]); expect(dateOf(274)).toEqual([10, 1])
  })
  it('23.43° 写成 23°26′，82.43° 写成 82°26′', () => { expect(dms(TILT)).toBe('23°26′'); expect(dms(82.43)).toBe('82°26′'); expect(latText(-TILT)).toBe('23°26′S') })
})

describe('第 1 课：直射点一年走到哪', () => {
  it('四个节气：0、23°26′N、0、23°26′S', () => {
    expect(declination(TERM.spring)).toBeCloseTo(0, 9); expect(declination(TERM.summer)).toBeCloseTo(TILT, 9)
    expect(declination(TERM.autumn)).toBeCloseTo(0, 9); expect(declination(TERM.winter)).toBe(-TILT)
  })
  it('春分到秋分 186 天，秋分到春分 179 天', () => { expect(halfYears()).toEqual([186, 179]) })
  it('5 月 1 日约 15°N，10 月 1 日约 3°S', () => { expect(declination(121)).toBeCloseTo(14.96, 1); expect(declination(274)).toBeCloseTo(-3.28, 1) })
  it('春分这天移动约 0.40°，夏至约 0°；全年平均约 0.26°/天', () => {
    expect(speed(TERM.spring)).toBeCloseTo(0.40, 2); expect(speed(TERM.summer)).toBeLessThan(0.005); expect(meanSpeed()).toBeCloseTo(0.257, 3)
  })
  it('支架转盘：地轴朝太阳灯的分量正好是 sin δ', () => {
    for (const N of [10, 80, 121, 173, 220, 266, 300, 356]) {
      const a = standYaw(N), ax = Math.sin(TILT * Math.PI / 180) * Math.cos(a)   // 地轴的 x 分量；太阳灯在 −x
      expect(-ax).toBeCloseTo(Math.sin(declination(N) * Math.PI / 180), 6)
    }
  })
})

describe('第 2 课：昼弧有多长', () => {
  it('夏至 31°N：昼弧约 210.2°，昼长 14 小时 01 分，5:00 日出、19:00 日落', () => {
    expect(dayArc(31, TILT)).toBeCloseTo(210.2, 1); expect(hm(dayLength(31, TILT))).toBe('14 小时 01 分')
    expect(clock(sunrise(31, TILT))).toBe('5:00'); expect(clock(sunset(31, TILT))).toBe('19:00')
  })
  it('冬至 31°N：9 小时 59 分，7:00 日出；春分 180°、12 小时', () => {
    expect(hm(dayLength(31, -TILT))).toBe('9 小时 59 分'); expect(clock(sunrise(31, -TILT))).toBe('7:00'); expect(dayArc(31, 0)).toBeCloseTo(180, 9)
  })
  it('赤道全年 12 小时；北极圈夏至 360°、冬至 0°', () => {
    expect(dayLength(0, TILT)).toBeCloseTo(12, 9); expect(dayArc(90 - TILT, TILT)).toBe(360); expect(dayArc(90 - TILT, -TILT)).toBe(0)
  })
})

describe('第 3 课：昼长怎样变', () => {
  it('海口、上海、北京、漠河的年变化幅度', () => {
    const amp = (lat: number) => diff(dayLength(lat, TILT), dayLength(lat, -TILT))
    expect(hm(dayLength(20, TILT))).toBe('13 小时 13 分'); expect(hm(dayLength(53, TILT))).toBe('16 小时 41 分'); expect(hm(dayLength(40, -TILT))).toBe('9 小时 09 分')
    expect([amp(20), amp(31), amp(40), amp(53)]).toEqual(['2 小时 26 分', '4 小时 02 分', '5 小时 42 分', '9 小时 22 分'])
  })
  it('夏至极昼从 66°34′N 开始；5 月 1 日约从 75°N 开始', () => { expect(dms(polarLimit(TILT))).toBe('66°34′'); expect(polarLimit(declination(121))).toBeCloseTo(75, 0) })
  it('南纬 31° 夏至昼长 9 小时 59 分', () => { expect(hm(dayLength(-31, TILT))).toBe('9 小时 59 分') })
})

describe('第 4 课：正午的影子', () => {
  it('上海夏至 82°26′、影长 0.27 m；冬至 35°34′、2.80 m；春分 59°、1.20 m', () => {
    expect(dms(noonAltitude(31, TILT))).toBe('82°26′'); expect(shadow(POLE, noonAltitude(31, TILT))).toBeCloseTo(0.27, 2)
    expect(dms(noonAltitude(31, -TILT))).toBe('35°34′'); expect(shadow(POLE, noonAltitude(31, -TILT))).toBeCloseTo(2.80, 2)
    expect(shadow(POLE, noonAltitude(31, 0))).toBeCloseTo(1.20, 2)
  })
  it('漠河冬至 13°34′、影长 8.29 m；夏至 60°26′', () => { expect(dms(noonAltitude(53, -TILT))).toBe('13°34′'); expect(shadow(POLE, noonAltitude(53, -TILT))).toBeCloseTo(8.29, 2); expect(dms(noonAltitude(53, TILT))).toBe('60°26′') })
  it('海口：第 141、205 天直射；夏至 86°34′、影子朝南', () => {
    const [a, b] = directDays(20); expect(Math.round(a)).toBe(141); expect(Math.round(b)).toBe(205)
    expect(dms(noonAltitude(20, TILT))).toBe('86°34′'); expect(shadowSide(20, TILT)).toBe('south'); expect(shadowSide(31, TILT)).toBe('north')
  })
})

describe('第 5 课：两栋楼离多远', () => {
  it('上海、北京、哈尔滨、广州的最小楼间距', () => {
    expect(spacing(FRONT_H, 31)).toBeCloseTo(75.5, 1); expect(spacing(FRONT_H, 40)).toBeCloseTo(108.0, 1)
    expect(spacing(FRONT_H, 46)).toBeCloseTo(143.9, 1); expect(spacing(FRONT_H, 23)).toBeCloseTo(56.8, 1)
    expect(spacing(FRONT_H, 40) / FRONT_H).toBeCloseTo(2.0, 2); expect(dms(winterNoon(23))).toBe('43°34′')
  })
  it('上海间距 50 m，冬至正午后楼被挡 18.2 m，一到六层', () => { const s = shaded(FRONT_H, 50, winterNoon(31)); expect(s).toBeCloseTo(18.2, 1); expect(floorsShaded(s)).toBe(6) })
  it('上海夏至正午，前楼影长 7.2 m', () => { expect(shadow(FRONT_H, noonAltitude(31, TILT))).toBeCloseTo(7.2, 1) })
})

describe('第 6 课：集热板斜多少', () => {
  it('正对太阳的倾角：夏至 7°34′，冬至 54°26′，春秋分 31°', () => { expect(dms(tilt(31, TILT))).toBe('7°34′'); expect(dms(tilt(31, -TILT))).toBe('54°26′'); expect(tilt(31, 0)).toBe(31) })
  it('固定 31°：夏至、冬至约 92%；平放：99%、86%、58%', () => {
    expect(Math.round(receive(31, 31, TILT) * 100)).toBe(92); expect(Math.round(receive(31, 31, -TILT) * 100)).toBe(92); expect(receive(31, 31, 0)).toBeCloseTo(1, 9)
    expect([TILT, 0, -TILT].map(d => Math.round(receive(0, 31, d) * 100))).toEqual([99, 86, 58])
  })
})

describe('第 7 课：太阳一天的路', () => {
  it('上海夏至日出东偏北 27.6°，冬至东偏南 27.6°，春分正东', () => { expect(azimuthRise(31, TILT)).toBeCloseTo(27.6, 1); expect(azimuthRise(31, -TILT)).toBeCloseTo(-27.6, 1); expect(azimuthRise(31, 0)).toBeCloseTo(0, 9) })
  it('9 时的太阳高度：夏至约 49.5°，春分约 37.3°，冬至约 20.6°', () => {
    expect(altitudeAt(31, TILT, 9)).toBeCloseTo(49.5, 1); expect(altitudeAt(31, 0, 9)).toBeCloseTo(37.3, 1); expect(altitudeAt(31, -TILT, 9)).toBeCloseTo(20.6, 1)
  })
  it('正午杆影朝正北，长度和第 4 课一致', () => { const [e, n] = shadowTip(31, -TILT, 12, POLE); expect(e).toBeCloseTo(0, 9); expect(n).toBeCloseTo(2.80, 2) })
  it('正午的太阳方向和正午太阳高度一致；日出时高度为 0', () => {
    expect(Math.asin(sunVector(31, TILT, 12)[2]) * 180 / Math.PI).toBeCloseTo(noonAltitude(31, TILT), 6)
    expect(altitudeAt(31, TILT, sunrise(31, TILT))).toBeCloseTo(0, 6)
  })
})

describe('拓展课', () => {
  it('遮阳板伸出 0.6 m：夏至遮住 4.51 m，冬至 0.43 m', () => { expect(overhangShade(0.6, noonAltitude(31, TILT))).toBeCloseTo(4.51, 2); expect(overhangShade(0.6, noonAltitude(31, -TILT))).toBeCloseTo(0.43, 2) })
  it('悉尼：12 月 22 日 79°26′，6 月 22 日 32°34′，楼间距 84.5 m，昼长 9 小时 44 分', () => {
    expect(dms(noonAltitude(-34, -TILT))).toBe('79°26′'); expect(dms(noonAltitude(-34, TILT))).toBe('32°34′')
    expect(spacingAt(FRONT_H, noonAltitude(-34, TILT))).toBeCloseTo(84.5, 1); expect(hm(dayLength(-34, TILT))).toBe('9 小时 44 分')
  })
  it('夏至午夜：漠河 −13°34′，北纬 69° 2°26′', () => { expect(dms(midnightAltitude(53, TILT))).toBe('−13°34′'); expect(dms(midnightAltitude(69, TILT))).toBe('2°26′') })
})
