// 医学影像实验室的计算核对：这里的数字要和规格卡 docs/specs/imaging.md 里写的一致。
import { describe, expect, it } from 'vitest'
import * as P from './physics'

describe('医学影像', () => {
  it('第 1 课：软组织 3.5、7、14 cm 透过 50%、25%、6.25%；骨 1.2 cm 就挡掉一半', () => {
    expect(P.STEPS.soft.map(d => P.transmit([['soft', d]]))).toEqual([0.5, 0.25, 0.0625])
    P.STEPS.bone.forEach((d, i) => expect(P.transmit([['bone', d]])).toBeCloseTo([0.5, 0.25, 0.0625][i], 9))
    expect(P.STEPS.lung.map(d => P.transmit([['lung', d]]))).toEqual([0.5, 0.25])
    expect(P.transmit([['soft', 2.4]])).toBeCloseTo(0.622, 3)
    expect([0.5, 0.25, 0.0625, 0.622].map(P.pct)).toEqual(['50', '25', '6.25', '62'])
  })
  it('第 2 课：四条线和小球那条线的总账', () => {
    const n = (k: P.SpotId) => P.halfLayers(P.SPOTS[k].path), t = (k: P.SpotId) => P.transmit(P.SPOTS[k].path)
    expect(n('A')).toBeCloseTo(5.714, 3); expect(t('A')).toBeCloseTo(0.019, 3)
    expect(n('B')).toBeCloseTo(2.881, 3); expect(t('B')).toBeCloseTo(0.1358, 4)
    expect(n('C')).toBeCloseTo(3.429, 3); expect(t('C')).toBeCloseTo(0.0929, 4)
    expect(n('D')).toBeCloseTo(7.905, 3); expect(t('D')).toBeCloseTo(0.00417, 5)
    expect(n('ball')).toBeCloseTo(3.579, 3); expect(t('ball')).toBeCloseTo(0.084, 3)
    expect((['A', 'B', 'C', 'D'] as const).map(k => P.pct(t(k)))).toEqual(['1.9', '13.6', '9.3', '0.42'])
    expect(P.SPOTS.ball.path.reduce((s, p) => s + p[1], 0)).toBeCloseTo(20, 9)
    for (const d of P.BALL_DEPTHS) expect(P.halfLayers(P.ballPath(d))).toBeCloseTo(n('ball'), 9)       // 前后挪，正位的总账不变
    expect(P.filmGray(t('D'))).toBeLessThan(P.filmGray(t('A'))); expect(P.filmGray(t('A'))).toBeLessThan(P.filmGray(t('B')))
  })
  it('第 3 课：两个方向定不下来，加一条斜线就唯一；方向越多图越准；CT 值', () => {
    const [r, c, d] = [P.project(P.BLOCK, 'rows'), P.project(P.BLOCK, 'cols'), P.project(P.BLOCK, 'diag')]
    expect([r, c, d]).toEqual([[4, 6], [3, 7], [5]])
    expect(P.project(P.IMPOSTOR, 'rows')).toEqual(r); expect(P.project(P.IMPOSTOR, 'cols')).toEqual(c); expect(P.project(P.IMPOSTOR, 'diag')).toEqual([7])
    expect(P.solve4(r, c, d[0])).toEqual(P.BLOCK)
    const e = P.VIEWS.map(k => P.reconError(P.backProject(P.sinogram(k))))
    expect(e[1]).toBeLessThan(e[0] * 0.75); expect(e[2]).toBeLessThan(e[1] * 0.75)
    expect(P.ctNumber(P.HVL.soft)).toBe(0); expect(P.ctNumber(P.HVL.air)).toBe(-1000)
    expect(P.ctNumber(P.HVL.lung)).toBeCloseTo(-708, 0); expect(P.ctNumber(P.HVL.bone)).toBeCloseTo(1917, 0)
    expect([P.ctText('soft'), P.ctText('lung'), P.ctText('bone')]).toEqual(['0', '约 −700', '约 +1900'])
    for (const p of P.PICKS) expect(P.sliceMat(...p.at)).toBe(p.id)
  })
  it('第 4 课：四个回声 26.0、64.9、103.9、155.8 μs；波长；每秒 51 幅', () => {
    expect(P.ECHOES.map(e => P.echoUs(e.depth).toFixed(1))).toEqual(['26.0', '64.9', '103.9', '155.8'])
    expect(P.echoDepth(155.8e-6)).toBeCloseTo(0.12, 3); expect(P.echoDepth(77.9e-6)).toBeCloseTo(0.06, 3)
    expect(P.wavelength(1540, 3.5e6) * 1e3).toBeCloseTo(0.44, 2); expect(P.wavelength(1540, 7e6) * 1e3).toBeCloseTo(0.22, 2)
    expect(Math.floor(P.frameRate(0.15, 100))).toBe(51)
    expect(P.reflectFrac(P.Z.liver, P.Z.air)).toBeGreaterThan(0.999)
    const seen = [1.8, 2.2, 5.2, 7.8, 8.2, 12.2].map(d => P.bellyMat(0, d)); expect(seen).toEqual(['fat', 'liver', 'cyst', 'cyst', 'liver', 'bone'])
  })
  it('第 5 课：频移 3247、812、487 Hz；90° 时为 0；120° 时变成负的', () => {
    expect(P.dopplerShift(P.F_DOP, 1, 60)).toBeCloseTo(3246.8, 1); expect(P.dopplerShift(P.F_DOP, 0.25, 60)).toBeCloseTo(811.7, 1)
    expect(P.dopplerShift(P.F_DOP, 0.15, 60)).toBeCloseTo(487, 0); expect(P.dopplerShift(P.F_DOP, 1, 90)).toBeCloseTo(0, 6)
    expect(P.dopplerShift(P.F_DOP, 1, 120)).toBeCloseTo(-3246.8, 1); expect(P.flowSpeed(3246.75, P.F_DOP, 60)).toBeCloseTo(1, 4)
    expect(P.beatsPerMin()).toBeCloseTo(75, 9)
    const v = Array.from({ length: 200 }, (_, i) => P.flowAt('artery', i * 0.004)); expect(Math.max(...v)).toBeCloseTo(1, 2); expect(Math.min(...v)).toBeCloseTo(0.25, 2)
  })
  it('第 6 课：三种示踪剂的活度、有效半衰期 4.8 小时', () => {
    expect([0, 6, 12, 24].map(t => P.activity('tc', t))).toEqual([400, 200, 100, 25])
    expect(P.activity('iodine', 24)).toBeCloseTo(367, 0); expect(P.activity('fluor', 6)).toBeCloseTo(41.4, 1)
    expect(P.effectiveHalfLife(6, 24)).toBeCloseTo(4.8, 9); expect(P.activity('tc', 24, true)).toBeCloseTo(12.5, 6); expect(P.activity('tc', 18)).toBeCloseTo(50, 9)
  })
  it('第 7 课：换成天然本底的天数；距离和屏蔽', () => {
    expect(P.EXAMS.map(e => P.bgText(e.dose))).toEqual(['约 10 天的本底', '约 8 个月的本底', '约 2 年的本底', '没有电离辐射'])
    expect([P.doseRate(1), P.doseRate(2), P.doseRate(4), P.doseRate(2, P.DOOR_LAYERS)]).toEqual([100, 25, 6.25, 6.25])
    expect(P.energyRatio(P.E_PHOTON)).toBeCloseTo(4412, 0); expect(P.rulerAt(0.1)).toBeCloseTo(1 / 3, 9); expect(6 / 0.08).toBeCloseTo(75, 9); expect(6.4 / 0.08).toBeCloseTo(80, 9)
  })
  it('拓展：一个电子的质量换成 0.51 MeV；1.5 T 是地磁场的三万倍', () => { expect(P.electronMeV()).toBeCloseTo(0.511, 3); expect(P.fieldRatio()).toBeCloseTo(3e4, 3) })
})

// 拍片子按闭合模型算厚度：每条棱两边的三角形方向必须相反，漏一处片子上就是一个黑点
describe('模型闭合', () => {
  it('骨架、肋骨、肺、胃都是闭合的', async () => {
    const { GEN } = await import('./anat')
    for (const k of ['bones', 'ribs', 'lungs', 'stomach'] as const) {
      const it2 = GEN[k](); let r = it2.next(); while (!r.done) r = it2.next()
      const ix = r.value.index!.array, p = r.value.attributes.position, m = new Map<string, number>(), key = (i: number) => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`, ks = Array.from({ length: p.count }, (_, i) => key(i))
      for (let i = 0; i < ix.length; i += 3) for (let j = 0; j < 3; j++) { const a = ks[ix[i + j]], b = ks[ix[i + (j + 1) % 3]]; if (a !== b) { const q = a < b ? `${a}_${b}` : `${b}_${a}`; m.set(q, (m.get(q) ?? 0) + (a < b ? 1 : -1)) } }
      expect([k, [...m.values()].filter(v => v !== 0).length]).toEqual([k, 0])
    }
  }, 60000)
})
