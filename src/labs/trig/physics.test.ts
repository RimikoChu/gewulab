// 三角函数实验室的计算核对：这里的数字要和规格卡 docs/specs/trig.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  aboveSpan, arcLen, beatDays, cabinAngle, cabinAt, cabinCurve, clock, CURVES, degText, firstPeak, fitTide, fivePoints, groundHeight, HEIGHT19, HIGHS, LOWS,
  m2, meanHeight, mirror, NEAR_AMP, normalize, period, PI, piText, portSpans, pos, quadrant, sectorArea, shift, SPRING_RANGE, NEAP_RANGE, stripAngle,
  tide, tideDev, tideObserved, toDeg, toRad, trigOf, turnMinutes, tv, wave,
} from './physics'

describe('第 1 课 任意角', () => {
  it('30°、390°、−330° 都停在 30°，k 分别是 0、1、−1', () => {
    expect(normalize(30)).toEqual({ pos: 30, k: 0 })
    expect(normalize(390).pos).toBeCloseTo(30, 9); expect(normalize(390).k).toBe(1)
    expect(normalize(-330).pos).toBeCloseTo(30, 9); expect(normalize(-330).k).toBe(-1)
  })
  it('210° 第三象限，−60° 停在 300° 第四象限', () => {
    expect(quadrant(210)).toBe(3)
    expect(normalize(-60)).toEqual({ pos: 300, k: -1 }); expect(quadrant(-60)).toBe(4)
    expect(quadrant(90)).toBe(0)
  })
  it('用时：30° 2 分，390° 26 分，−330° 22 分，210° 14 分，−60° 4 分', () => {
    expect([30, 390, -330, 210, -60].map(turnMinutes)).toEqual([2, 26, 22, 14, 4])
  })
  it('n 号舱在 (n − 1) × 15°', () => {
    expect([1, 3, 7, 19].map(cabinAngle)).toEqual([0, 30, 90, 270])
    expect(cabinAt(150)).toBe(11); expect(cabinAt(-30)).toBe(23); expect(cabinAt(-15)).toBe(24)
  })
})

describe('第 2 课 弧度', () => {
  it('50 m 的灯带贴在半径 50 m 的轮缘上，对 1 rad = 57.30°', () => {
    expect(stripAngle(50, 50)).toBe(1)
    expect(degText(toDeg(1))).toBe('57.30°')
    expect(degText(toDeg(3))).toBe('171.89°')
  })
  it('一圈 314.16 m，6.28 根', () => {
    expect(m2(2 * PI * 50)).toBe('314.16')
    expect((2 * PI * 50 / 50).toFixed(2)).toBe('6.28')
  })
  it('小轮 25 m 灯带也是 1 rad', () => { expect(stripAngle(25, 25)).toBe(1) })
  it('1 号舱到 3 号舱：π/6，弧长 26.18 m，面积 654.50 m²；小轮 13.09 m、163.62 m²', () => {
    const a = toRad(30)
    expect(piText(a)).toBe('π/6')
    expect(m2(arcLen(a, 50))).toBe('26.18'); expect(m2(sectorArea(a, 50))).toBe('654.50')
    expect(m2(arcLen(a, 25))).toBe('13.09'); expect(m2(sectorArea(a, 25))).toBe('163.62')
  })
})

describe('第 3 课 单位圆', () => {
  it('大轮 30°：x 43.30，y 25.00，cos 0.866，sin 0.5，tan 0.577，离地 85 m', () => {
    const p = pos(toRad(30), 50), t = trigOf(toRad(30))
    expect(m2(p.x)).toBe('43.30'); expect(m2(p.y)).toBe('25.00')
    expect(tv(t.cos)).toBe('0.866'); expect(tv(t.sin)).toBe('0.5'); expect(tv(t.tan!)).toBe('0.577')
    expect(t.sinExact).toBe('1/2'); expect(t.cosExact).toBe('√3/2')
    expect(groundHeight(toRad(30), 'big')).toBeCloseTo(85, 9)
  })
  it('150°、210°、330° 的正负号；90° 的正切不存在', () => {
    expect(tv(trigOf(toRad(150)).cos)).toBe('−0.866'); expect(tv(trigOf(toRad(210)).tan!)).toBe('0.577'); expect(tv(trigOf(toRad(330)).sin)).toBe('−0.5')
    expect(trigOf(toRad(90)).tan).toBeNull(); expect(groundHeight(toRad(90), 'big')).toBeCloseTo(110, 9)
  })
  it('小轮 30°：x 21.65，y 12.50，离地 47.50 m', () => {
    const p = pos(toRad(30), 25)
    expect(m2(p.x)).toBe('21.65'); expect(m2(p.y)).toBe('12.50'); expect(groundHeight(toRad(30), 'small')).toBeCloseTo(47.5, 9)
  })
  it('sin² + cos² = 1', () => { for (const d of [30, 150, 210, 330, 77]) { const t = trigOf(toRad(d)); expect(t.sin ** 2 + t.cos ** 2).toBeCloseTo(1, 12) } })
})

describe('第 4 课 诱导公式', () => {
  it('3 号舱的四只对称舱：11、15、23、5 号', () => {
    expect((['vert', 'center', 'horiz', 'diag'] as const).map(k => mirror(k, toRad(30)).cabin)).toEqual([11, 15, 23, 5])
  })
  it('2 号舱的四只对称舱：12、14、24、6 号；50 sin 15° = 12.94，50 cos 15° = 48.30', () => {
    expect((['vert', 'center', 'horiz', 'diag'] as const).map(k => mirror(k, toRad(15)).cabin)).toEqual([12, 14, 24, 6])
    const p = pos(toRad(15), 50); expect(m2(p.y)).toBe('12.94'); expect(m2(p.x)).toBe('48.30')
  })
  it('对任意角都成立', () => {
    for (const d of [15, 30, 100, 250]) {
      const a = toRad(d)
      expect(Math.sin(mirror('vert', a).rad)).toBeCloseTo(Math.sin(a), 12); expect(Math.cos(mirror('vert', a).rad)).toBeCloseTo(-Math.cos(a), 12)
      expect(Math.sin(mirror('diag', a).rad)).toBeCloseTo(Math.cos(a), 12)
    }
  })
})

describe('第 5 课 正弦曲线', () => {
  it('五点', () => {
    expect(fivePoints('sin').map(p => p[1])).toEqual([0, 1, 0, -1, 0])
    expect(fivePoints('cos').map(p => p[1])).toEqual([1, 0, -1, 0, 1])
  })
  it('sin x ≥ ½：π/6 到 5π/6，一圈的 1/3，8 分', () => {
    const [[a, b]] = aboveSpan(0.5, 1, 1, 0, 0, 0, 2 * PI)
    expect(a).toBeCloseTo(PI / 6, 6); expect(b).toBeCloseTo(5 * PI / 6, 6)
    expect((b - a) / (PI / 12)).toBeCloseTo(8, 5)
  })
})

describe('第 6 课 A、ω、φ', () => {
  it('周期：24 分和 12 分；平移：3 号舱 2 分、快一倍的 3 号舱 1 分、19 号舱向右 6 分', () => {
    expect(period(CURVES.base.w)).toBeCloseTo(24, 9); expect(period(CURVES.fast.w)).toBeCloseTo(12, 9)
    expect(shift(CURVES.c3.w, CURVES.c3.phi)).toBeCloseTo(2, 9); expect(shift(CURVES.fast3.w, CURVES.fast3.phi)).toBeCloseTo(1, 9)
    expect(shift(CURVES.c19.w, CURVES.c19.phi)).toBeCloseTo(-6, 9)
  })
  it('第一次到最高点：6、6、3、4、2、12 分', () => {
    expect(Object.values(CURVES).map(c => Math.round(firstPeak(c) * 1e6) / 1e6)).toEqual([6, 6, 3, 4, 2, 12])
  })
  it('19 号舱离地：0 分 10 m，4 分 35 m，8 分 85 m，12 分 110 m', () => {
    const h = wave(HEIGHT19.A, HEIGHT19.w, HEIGHT19.phi, HEIGHT19.b)
    expect([0, 4, 6, 8, 12].map(t => Math.round(h(t) * 1e6) / 1e6)).toEqual([10, 35, 60, 85, 110])
    expect(cabinCurve(19).phi).toBeCloseTo(-PI / 2, 12)
  })
})

describe('第 7 课 潮汐模型', () => {
  it('高潮 5.80 m、低潮 2.20 m，高潮 4:08、16:32，低潮 10:20、22:44', () => {
    expect(tide(HIGHS[0])).toBeCloseTo(5.8, 9); expect(tide(LOWS[0])).toBeCloseTo(2.2, 9)
    expect(HIGHS.map(clock)).toEqual(['4:08', '16:32']); expect(LOWS.map(clock)).toEqual(['10:20', '22:44'])
  })
  it('由四个数定出 A = 1.8，b = 4.0，T = 12.4，ω = 5π/31，φ = −π/6', () => {
    const f = fitTide(5.8, 2.2, HIGHS[0], HIGHS[1])
    expect(f.A).toBeCloseTo(1.8, 9); expect(f.b).toBeCloseTo(4, 9); expect(f.T).toBeCloseTo(12.4, 9)
    expect(f.w).toBeCloseTo(5 * PI / 31, 9); expect(f.w.toFixed(3)).toBe('0.507'); expect(f.phi).toBeCloseTo(-PI / 6, 9)
  })
  it('整点水深：0 时 3.10，4 时 5.80，10 时 2.23，24 时 2.56', () => {
    expect([0, 4, 10, 17, 24].map(t => tide(t).toFixed(2))).toEqual(['3.10', '5.80', '2.23', '5.75', '2.56'])
  })
  it('实测偏差不超过 0.05 m，高潮低潮时刻为 0', () => {
    for (let t = 0; t <= 24; t += 0.05) expect(Math.abs(tideDev(t))).toBeLessThanOrEqual(0.05)
    for (const t of [...HIGHS, ...LOWS]) expect(tideObserved(t)).toBeCloseTo(tide(t), 9)
  })
  it('水深不低于 4.9 m：2:04–6:12、14:28–18:36', () => {
    expect(portSpans().map(([a, b]) => `${clock(a)}–${clock(b)}`)).toEqual(['2:04–6:12', '14:28–18:36'])
  })
})

describe('拓展', () => {
  it('大潮潮差 4.8 m，小潮 2.4 m，一轮回约 14.8 天', () => {
    expect(SPRING_RANGE).toBeCloseTo(4.8, 9); expect(NEAP_RANGE).toBeCloseTo(2.4, 9)
    expect(beatDays(12, 12.42).toFixed(1)).toBe('14.8'); expect((beatDays(12, 12.42) * 24).toFixed(2)).toBe('354.86')
  })
  it('1、9、17 号舱平均高度永远是 60 m；1、2、3 号舱 72.65、108.86、60.00', () => {
    for (const d of [0, 37, 75, 165, 300]) expect(meanHeight([1, 9, 17], toRad(d))).toBeCloseTo(60, 9)
    expect([0, 75, 165].map(d => m2(meanHeight([1, 2, 3], toRad(d))))).toEqual(['72.65', '108.86', '60.00'])
    expect(m2(NEAR_AMP)).toBe('48.86')
  })
})

describe('写法', () => {
  it('弧度写成 π 的倍数', () => { expect([30, 150, -90, 180, 360, 0].map(d => piText(toRad(d)))).toEqual(['π/6', '5π/6', '−π/2', 'π', '2π', '0']); expect(piText(1)).toBe('1') })
})
