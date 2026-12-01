// 物质进出细胞实验室的计算核对：这里的数字要和规格卡 docs/specs/membrane.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { kno3Ratio, AREA0, COARSE, FINE, LIPID_RATIO, MEAN, area, bracket, canRecover, carries, facilitated, facilitatedMax, fraction, layers, lipidLayers, mixed, needsEnergy, passive, pump, rbcFate, riseCm, simple, vacuoleRatio, waterFlow, wilts } from './physics'

describe('第 1 课 渗透作用', () => {
  it('漏斗 0.10、0.30、0.50 g/mL，烧杯清水：高度差 4、12、20 cm（示意）', () => {
    expect(riseCm(0.1, 0, 'semi')).toBeCloseTo(4, 6)
    expect(riseCm(0.3, 0, 'semi')).toBeCloseTo(12, 6)
    expect(riseCm(0.5, 0, 'semi')).toBeCloseTo(20, 6)
  })
  it('水向漏斗内渗透；换成纱布、或两侧一样浓：没有净移动，高度差 0', () => {
    expect(waterFlow(0.3, 0, 'semi')).toBe('in')
    expect(waterFlow(0.3, 0, 'gauze')).toBe('none'); expect(riseCm(0.3, 0, 'gauze')).toBe(0)
    expect(waterFlow(0.3, 0.3, 'semi')).toBe('none'); expect(riseCm(0.3, 0.3, 'semi')).toBe(0)
  })
})

describe('第 2 课 质壁分离和复原', () => {
  it('细胞液平均相当于 0.15 g/mL', () => { expect(MEAN).toBeCloseTo(0.15, 9) })
  it('清水里液泡 100%；0.30 g/mL 里约 50%，全部质壁分离；能复原', () => {
    expect(vacuoleRatio(0)).toBe(1)
    expect(vacuoleRatio(0.3)).toBeCloseTo(0.5, 9)
    expect(fraction(0.3).n).toBe(20)
    expect(canRecover(0.3)).toBe(true)
  })
})

describe('第 3 课 细胞液有多浓', () => {
  it('各皿质壁分离的细胞：0.12 → 0，0.14 → 6，0.16 → 14，0.18 → 20', () => {
    expect(FINE.map(c => fraction(c).n)).toEqual([0, 6, 14, 20])
    expect(fraction(0.1).n).toBe(0); expect(fraction(0.2).n).toBe(20)
  })
  it('粗梯度的区间 0.10–0.20，细梯度的区间 0.14–0.16', () => {
    expect(bracket(COARSE)).toEqual([0.1, 0.2])
    expect(bracket(FINE)).toEqual([0.14, 0.16])
  })
  it('平均液泡体积：0.16 约 94%，0.18 约 83%，0.40 约 38%，0.50 为 30%', () => {
    expect(Math.round(vacuoleRatio(0.16) * 100)).toBe(94)
    expect(Math.round(vacuoleRatio(0.18) * 100)).toBe(83)
    expect(vacuoleRatio(0.4)).toBeCloseTo(0.375, 9)
    expect(vacuoleRatio(0.5)).toBeCloseTo(0.3, 9)
  })
  it('0.50 那一皿换回清水不能复原，0.40 能', () => { expect(canRecover(0.5)).toBe(false); expect(canRecover(0.4)).toBe(true) })
})

describe('第 4 课 膜的结构', () => {
  it('单分子层的面积是红细胞表面积的 2 倍', () => { expect(LIPID_RATIO).toBe(2) })
  it('37 ℃：10 min 混匀约 54%，40 min 约 95%；低温 40 min 约 18%', () => {
    expect(Math.round(mixed(10) * 100)).toBe(54)
    expect(Math.round(mixed(40) * 100)).toBe(95)
    expect(Math.round(mixed(40, 'cold') * 100)).toBe(18)
  })
})

describe('第 5 课 被动运输', () => {
  it('自由扩散：浓度差 5、15、45 时速率 1.0、3.0、9.0', () => { expect([5, 15, 45].map(simple)).toEqual([1, 3, 9]) })
  it('协助扩散：5.0、7.5、9.0；转运蛋白加倍，浓度差 45 时 18.0；平台 10', () => {
    expect([5, 15, 45].map(d => facilitated(d))).toEqual([5, 7.5, 9])
    expect(facilitated(45, 2)).toBeCloseTo(18, 9)
    expect(facilitatedMax()).toBe(10)
  })
  it('加呼吸抑制剂，速率不变', () => { expect(passive('facilitated', 45, 2, true)).toBe(passive('facilitated', 45, 2, false)) })
})

describe('第 6 课 主动运输', () => {
  it('氧气 0、5%、10%、21%：速率 2.0、6.0、10.0、10.0', () => { expect([0, 5, 10, 21].map(o => pump(o))).toEqual([2, 6, 10, 10]) })
  it('加呼吸抑制剂为 0；不运钙离子', () => { expect(pump(21, true)).toBe(0); expect(carries('Ca')).toBe(false); expect(carries('K')).toBe(true) })
})

describe('第 7 课 胞吞胞吐', () => {
  it('膜面积：原来 100，胞吞 1 次 99，再胞吐 3 次 102', () => { expect(area(AREA0, 1, 0)).toBe(99); expect(area(AREA0, 1, 3)).toBe(102) })
  it('胞吐穿过 0 层膜，但消耗能量；主动运输穿过 1 层膜 = 2 层磷脂分子', () => {
    expect(layers('exo')).toBe(0); expect(needsEnergy('exo')).toBe(true)
    expect(layers('active')).toBe(1); expect(lipidLayers('active')).toBe(2)
    expect(needsEnergy('facilitated')).toBe(false)
  })
})

describe('拓展', () => {
  it('红细胞：清水涨破，生理盐水不变，浓盐水皱缩；浇过量肥水才蔫', () => {
    expect(rbcFate('water')).toBe('burst'); expect(rbcFate('saline')).toBe('normal'); expect(rbcFate('brine')).toBe('shrink')
    expect(wilts('much')).toBe(true); expect(wilts('some')).toBe(false)
  })
  it('硝酸钾溶液里液泡先变小再复原（示意）', () => { expect(kno3Ratio(0)).toBe(1); expect(kno3Ratio(0.35)).toBeCloseTo(0.55, 6); expect(kno3Ratio(1)).toBeCloseTo(1, 6) })
})
