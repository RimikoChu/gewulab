// 立体几何实验室的计算核对：这里的数字要和规格卡 docs/specs/solid.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  angleLinePlane, angleLines, boxRoute, len, type V3, angleNormals, boxPaths, BOX, coneArea, coneVol, CUTS, cutOf, cylinderArea, cylinderVol, dihedral, distPointPlane,
  footOnWest, frustumArea, planeText, frustumVol, itemResult, obliqueArea, PITCH, postAngle, pours, purlinGaps, pyramidArea, roofNormal, ROOF, rulerAngle,
  sectorAngle, slant, sliceHemisphere, sliceRing, sphereArea, sphereCut, sphereVol, sub, unfoldOf,
} from './physics'

const PI = Math.PI
describe('第 1 课 表面积', () => {
  it('母线和斜高都是 5', () => { expect(slant(3, 4)).toBeCloseTo(5, 9) })
  it('圆柱：矩形长 18.85，侧面 24π ≈ 75.40，表面积 42π ≈ 131.95', () => {
    const a = cylinderArea(3, 4)
    expect(2 * PI * 3).toBeCloseTo(18.85, 2); expect(a.side).toBeCloseTo(75.40, 2); expect(a.total).toBeCloseTo(131.95, 2)
  })
  it('圆锥：圆心角 216°，侧面 15π ≈ 47.12，表面积 24π ≈ 75.40', () => {
    expect(sectorAngle(3, 5).deg).toBeCloseTo(216, 9); expect(coneArea(3, 5).side).toBeCloseTo(47.12, 2); expect(coneArea(3, 5).total).toBeCloseTo(75.40, 2)
  })
  it('圆台：母线 2.5，侧面 11.25π ≈ 35.34 = 15π − 3.75π，表面积 22.5π ≈ 70.69', () => {
    const u = unfoldOf('frus')
    expect(u.l).toBeCloseTo(2.5, 9); expect(frustumArea(3, 1.5, 2.5).side).toBeCloseTo(35.34, 2)
    expect(frustumArea(3, 1.5, 2.5).side).toBeCloseTo(coneArea(3, 5).side - coneArea(1.5, 2.5).side, 9)
    expect(frustumArea(3, 1.5, 2.5).total).toBeCloseTo(70.69, 2)
  })
  it('正四棱锥：斜高 5，侧面 60，表面积 96', () => { expect(pyramidArea(6, 5).side).toBe(60); expect(pyramidArea(6, 5).total).toBe(96); expect(unfoldOf('pyr').hs).toBeCloseTo(5, 9) })
})

describe('第 2 课 体积', () => {
  it('圆柱筒 36π ≈ 113.10，圆锥杯 12π ≈ 37.70，倒 3 次满', () => {
    expect(cylinderVol(3, 4)).toBeCloseTo(113.10, 2); expect(coneVol(3, 4)).toBeCloseTo(37.70, 2); expect(pours(coneVol(3, 4), cylinderVol(3, 4))).toBeCloseTo(3, 9)
  })
  it('半球 18π ≈ 56.55 = 圆柱 27π 挖去圆锥 9π', () => {
    expect(sphereVol(3) / 2).toBeCloseTo(56.55, 2); expect(cylinderVol(3, 3)).toBeCloseTo(84.82, 2); expect(coneVol(3, 3)).toBeCloseTo(28.27, 2)
    expect(cylinderVol(3, 3) - coneVol(3, 3)).toBeCloseTo(sphereVol(3) / 2, 9)
  })
  it('离大圆那一面 1 dm、2 dm：两个截面都是 25.13、15.71', () => {
    expect(sliceHemisphere(3, 1)).toBeCloseTo(25.13, 2); expect(sliceRing(3, 1)).toBeCloseTo(25.13, 2)
    expect(sliceHemisphere(3, 2)).toBeCloseTo(15.71, 2); expect(sliceRing(3, 2)).toBeCloseTo(15.71, 2)
  })
  it('整只球：体积和表面积都是 36π ≈ 113.10', () => { expect(sphereVol(3)).toBeCloseTo(113.10, 2); expect(sphereArea(3)).toBeCloseTo(113.10, 2) })
  it('圆台杯 10.5π ≈ 32.99 = 37.70 − 4.71', () => {
    expect(frustumVol(1.5, 3, 2)).toBeCloseTo(32.99, 2); expect(coneVol(1.5, 2)).toBeCloseTo(4.71, 2)
    expect(frustumVol(1.5, 3, 2)).toBeCloseTo(coneVol(3, 4) - coneVol(1.5, 2), 9)
  })
})

describe('第 3 课 截面', () => {
  it('截一个角：正三角形，边长 2.83，面积 3.46', () => {
    const c = cutOf(CUTS.corner.pts)!
    expect(c.poly.n).toBe(3); expect(c.name).toBe('正三角形'); expect(c.poly.sides[0]).toBeCloseTo(2.83, 2); expect(c.poly.area).toBeCloseTo(3.46, 2)
  })
  it('沿对角面：矩形 4 × 5.66，面积 22.63', () => {
    const c = cutOf(CUTS.diag.pts)!
    expect(c.poly.n).toBe(4); expect(c.name).toBe('矩形'); expect([...c.poly.sides].sort()[0]).toBeCloseTo(4, 6); expect(Math.max(...c.poly.sides)).toBeCloseTo(5.66, 2); expect(c.poly.area).toBeCloseTo(22.63, 2)
  })
  it('过两个中点和 D₁：五边形，平面 2x − 2y + 3z = 4，面积 19.24', () => {
    const c = cutOf(CUTS.penta.pts)!
    expect(c.poly.n).toBe(5); expect(c.poly.area).toBeCloseTo(19.24, 2)
    const k = c.pl.n[0] / 2
    expect(c.pl.n.map(x => x / k)).toEqual([2, -2, 3].map(x => expect.closeTo(x, 9))); expect(c.pl.d / k).toBeCloseTo(4, 9)
    expect([...c.poly.sides].map(s => +s.toFixed(2)).sort()).toEqual([2.4, 2.4, 2.83, 4.81, 4.81])
    for (const p of c.sec.pts) expect(2 * p[0] - 2 * p[1] + 3 * p[2]).toBeCloseTo(4, 9)
    expect(planeText(c.pl)).toBe('2x − 2y + 3z = 4'); expect(planeText(cutOf(CUTS.corner.pts)!.pl)).toBe('x + y + z = 2'); expect(planeText(cutOf(CUTS.diag.pts)!.pl)).toBe('x − y = 0'); expect(planeText(cutOf(CUTS.hexa.pts)!.pl)).toBe('x + y + z = 6')
  })
  it('过六条棱的中点：正六边形，边长 2.83，面积 20.78；截面最多六条边', () => {
    const c = cutOf(CUTS.hexa.pts)!
    expect(c.poly.n).toBe(6); expect(c.name).toBe('正六边形'); expect(c.poly.sides[0]).toBeCloseTo(2.83, 2); expect(c.poly.area).toBeCloseTo(20.78, 2)
    expect(new Set(c.sec.faces).size).toBe(6)
  })
})

describe('第 4 课 平行', () => {
  it('平行时三处都是 1.50 m', () => { const g = purlinGaps(1.5, 1.5); expect([g.south, g.mid, g.north]).toEqual([1.5, 1.5, 1.5]); expect(g.parallel).toBe(true) })
  it('一头高：1.50、1.80、2.10 m，延长线在南端以南 30 m 穿过楼板', () => { const g = purlinGaps(1.5, 2.1); expect(g.mid).toBeCloseTo(1.8, 9); expect(g.hit!).toBeCloseTo(30, 9); expect(g.parallel).toBe(false) })
})

describe('第 5 课 垂直', () => {
  it('歪 5°：沿南北 90°，沿东西 85°，柱顶偏 0.26 m', () => {
    expect(postAngle(5, 90).angle).toBeCloseTo(90, 9); expect(postAngle(5, 0).angle).toBeCloseTo(85, 9); expect(postAngle(5, 0).offset).toBeCloseTo(0.26, 2)
  })
  it('沿 30°、60° 方向：85.67°、87.50°；扶正后处处 90°', () => {
    expect(postAngle(5, 30).angle).toBeCloseTo(85.67, 2); expect(postAngle(5, 60).angle).toBeCloseTo(87.50, 2); expect(postAngle(0, 135).angle).toBeCloseTo(90, 9)
  })
})

describe('第 6 课 二面角', () => {
  it('坡角 36.87°；斜着量 31.31°、25.10°、17.46°；屋脊 106.26°', () => {
    expect(PITCH).toBeCloseTo(36.87, 2); expect(rulerAngle(PITCH, 90)).toBeCloseTo(36.87, 2)
    expect(rulerAngle(PITCH, 60)).toBeCloseTo(31.31, 2); expect(rulerAngle(PITCH, 45)).toBeCloseTo(25.10, 2); expect(rulerAngle(PITCH, 30)).toBeCloseTo(17.46, 2)
    expect(180 - 2 * PITCH).toBeCloseTo(106.26, 2)
  })
})

describe('第 7 课 空间向量', () => {
  it('法向量 (−3, 0, 4) 和 (3, 0, 4)', () => { expect(roofNormal('west')).toEqual([-3, 0, 4]); expect(roofNormal('east')).toEqual([3, 0, 4]) })
  it('屋面和楼板 36.87°；法向量夹角 73.74°，二面角 106.26°', () => {
    expect(itemResult('roof').value).toBeCloseTo(36.87, 2); expect(itemResult('roof').cos).toBeCloseTo(0.8, 9)
    expect(angleNormals([-3, 0, 4], [3, 0, 4])).toBeCloseTo(73.74, 2); expect(dihedral([-3, 0, 4], [3, 0, 4], true)).toBeCloseTo(106.26, 2); expect(itemResult('ridge').cos).toBeCloseTo(7 / 25, 9)
  })
  it('斜撑 AE 和东坡：sin ≈ 0.615，37.92°；和东檐口 39.81°', () => {
    const r = itemResult('brace')
    expect(r.sin!).toBeCloseTo(0.615, 3); expect(r.value).toBeCloseTo(37.92, 2); expect(r.dotv).toBe(24); expect(r.ae!).toBeCloseTo(7.81, 2)
    expect(angleLinePlane(sub(ROOF.E, ROOF.A), [3, 0, 4])).toBeCloseTo(37.92, 2); expect(angleLines(sub(ROOF.E, ROOF.A), [0, 12, 0])).toBeCloseTo(39.81, 2)
  })
  it('灯 P 到西坡 2.4 m，垂足在屋面上', () => {
    expect(itemResult('lamp').value).toBeCloseTo(2.4, 9); expect(distPointPlane(ROOF.P, { n: [-3, 0, 4], d: 0 })).toBeCloseTo(2.4, 9)
    const f = footOnWest(); expect(f[0]).toBeCloseTo(2.56, 9); expect(f[2]).toBeCloseTo(1.92, 9)
  })
})

describe('拓展', () => {
  it('三种摊法的红线：交点在共用的棱上，两段加起来就是线长', () => {
    for (const w of [0, 1, 2] as const) { const r = boxRoute(w), S: V3 = [0, 0, 0], E: V3 = [BOX.a, BOX.c, BOX.b]; expect(len(sub(r.q, S)) + len(sub(E, r.q))).toBeCloseTo(r.len, 9) }
    expect(boxRoute(0).len).toBeCloseTo(6.40, 2)
  })
  it('纸盒三条路线 6.40、6.71、7.28 dm，最短 6.40', () => { const b = boxPaths(BOX.a, BOX.b, BOX.c); expect(b.paths.map(x => +x.toFixed(2))).toEqual([6.4, 6.71, 7.28]); expect(b.min).toBeCloseTo(6.40, 2) })
  it('球：离球心 0、1.8 dm，截面 28.27、18.10 dm²；3 dm 只碰到一点', () => { expect(sphereCut(3, 0).area).toBeCloseTo(28.27, 2); expect(sphereCut(3, 1.8).r).toBeCloseTo(2.4, 9); expect(sphereCut(3, 1.8).area).toBeCloseTo(18.10, 2); expect(sphereCut(3, 3).r).toBe(0) })
  it('斜二测：16 dm² 画成 5.66 dm²', () => { expect(obliqueArea(16)).toBeCloseTo(5.66, 2) })
})
