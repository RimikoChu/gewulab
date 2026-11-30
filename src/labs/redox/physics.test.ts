// 氧化还原反应实验室的计算核对：这里的数字要和规格卡 docs/specs/redox.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  CARDS, DISINFECT, DOSES, L2_REACT, L3_REACT, L5, L5_REACT, MIX, SKELETONS, SP, WASTE, availableChlorine, balance, basicType, bridge, chlorineFor,
  countRedox, electrons, electronsFor, etchBoard, ironCopper, ironDose, isRedox, mnHcl, ox, oxidationStates, rank, roles, tubePair, titrate, valenceMove, willReact,
} from './physics'

describe('化合价', () => {
  it('常见物质的化合价', () => {
    expect(oxidationStates(SP['MnO4-']).Mn).toBe(7)
    expect(ox('Fe2O3').Fe).toBe(3)
    expect(ox('CO').C).toBe(2)
    expect(ox('HNO3').N).toBe(5)
    expect(ox('NaClO').Cl).toBe(1)
    expect(ox('ClO2').Cl).toBe(4)
    expect(ox('ClO3-').Cl).toBe(5)
    expect(ox('H2O2').O).toBe(-1)
    expect(ox('Cl2').Cl).toBe(0)
  })
})

describe('第 1 课：化合价变了没有', () => {
  it('九张牌里 5 张是氧化还原反应', () => { expect(countRedox(CARDS.map((_, i) => i))).toBe(5) })
  it('基本反应类型', () => {
    expect(CARDS.map(basicType)).toEqual(['置换', '置换', '化合', '化合', '分解', '分解', '复分解', '复分解', '都不是'])
  })
  it('铁和硫酸铜：铁升 2 价，铜降 2 价', () => {
    const c = isRedox(CARDS[0])
    expect(c.up).toEqual(['Fe']); expect(c.down).toEqual(['Cu'])
    expect(c.changes.find(x => x.el === 'Fe')!.perUp).toBe(2)
  })
  it('过氧化氢分解：O 从 −1 变成 −2 和 0', () => {
    const c = isRedox(CARDS[4]).changes.find(x => x.el === 'O')!
    expect(c.up).toBe(2); expect(c.down).toBe(2)
  })
})

describe('第 2 课：电子去哪儿了', () => {
  it('100 mL 1.0 mol/L 硫酸铜溶液加足量铁粉', () => {
    const r = ironCopper()
    expect(r.mFe).toBeCloseTo(5.6, 6); expect(r.mCu).toBeCloseTo(6.4, 6); expect(r.eMol).toBeCloseTo(0.2, 6)
    expect(r.eCount).toBeCloseTo(1.204e23, -19); expect(r.dm).toBeCloseTo(0.8, 6)
  })
  it('三个反应都转移电子', () => {
    expect(electrons(L2_REACT.fe).n).toBe(2); expect(electrons(L2_REACT.na).n).toBe(2); expect(electrons(L2_REACT.h).n).toBe(2)
  })
  it('n(e⁻) = n × 变价数', () => { expect(electronsFor(0.1, 2).mol).toBeCloseTo(0.2, 9) })
})

describe('第 3 课：氧化剂和还原剂', () => {
  it('蚀刻反应的两剂两产物', () => {
    expect(roles(L3_REACT.etch)).toEqual({ oxidant: 'FeCl3', reductant: 'Cu', oxProduct: 'CuCl2', redProduct: 'FeCl2' })
    expect(roles(L3_REACT.blast)).toEqual({ oxidant: 'Fe2O3', reductant: 'CO', oxProduct: 'CO2', redProduct: 'Fe' })
    expect(roles(L3_REACT.mn)).toEqual({ oxidant: 'MnO2', reductant: 'HCl', oxProduct: 'Cl2', redProduct: 'MnCl2' })
  })
  it('双线桥上写的电子数', () => {
    expect(bridge(L3_REACT.etch).lose.text).toBe('失 2e⁻'); expect(bridge(L3_REACT.etch).gain.text).toBe('得 2×e⁻')
    expect(bridge(L3_REACT.blast).lose.text).toBe('失 3×2e⁻'); expect(bridge(L3_REACT.blast).gain.text).toBe('得 2×3e⁻')
    expect(bridge(L3_REACT.mn).lose.text).toBe('失 2×e⁻'); expect(bridge(L3_REACT.mn).gain.text).toBe('得 2e⁻')
  })
  it('蚀掉 6.4 g 铜用掉 0.200 mol 氯化铁、转移 0.200 mol 电子', () => {
    const b = etchBoard(6.4); expect(b.nFeCl3).toBeCloseTo(0.2, 9); expect(b.eMol).toBeCloseTo(0.2, 9)
  })
  it('1 mol 二氧化锰：2 mol HCl 被氧化、2 mol 起酸作用，生成 22.4 L 氯气', () => {
    const m = mnHcl(1); expect(m.oxidized).toBe(2); expect(m.acid).toBe(2); expect(m.eMol).toBe(2); expect(m.vCl2).toBeCloseTo(22.4, 9)
  })
})

describe('第 4 课：谁的氧化性强', () => {
  it('A、B、C 三支试管连出 Cl₂ > Fe³⁺ > Cu²⁺ > Fe²⁺', () => {
    expect(tubePair('A')).toEqual(['Cl2', 'Fe3+']); expect(tubePair('B')).toEqual(['Fe3+', 'Cu2+']); expect(tubePair('C')).toEqual(['Cu2+', 'Fe2+'])
    expect(rank([tubePair('A'), tubePair('B'), tubePair('C')]).order).toEqual(['Cl2', 'Fe3+', 'Cu2+', 'Fe2+'])
  })
  it('只做 A、B 时排不全', () => { expect(rank([tubePair('A'), tubePair('B')]).order).toBeNull() })
  it('D 管不反应、E 管能反应', () => {
    const order = rank([tubePair('A'), tubePair('B'), tubePair('C')]).order!
    expect(willReact(order, 'Fe2+', 'Cu')).toBe(false); expect(willReact(order, 'Fe3+', 'Fe')).toBe(true)
    expect(tubePair('D')).toEqual(['Cu2+', 'Fe2+'])
  })
})

describe('第 5 课：中间价态两头走', () => {
  it('高锰酸钾滴定过氧化氢：终点 20.0 mL，放出氧气 22.4 mL，电子 2.0×10⁻³ mol', () => {
    const t = titrate(L5.vH2O2 / 1000 * L5.cH2O2, L5.cKMnO4)
    expect(t.vEnd).toBeCloseTo(20.0, 6); expect(t.vO2).toBeCloseTo(22.4, 6); expect(t.eLost).toBeCloseTo(2e-3, 9); expect(t.eGain).toBeCloseTo(2e-3, 9)
  })
  it('过氧化氢遇高锰酸钾升价、遇碘化钾降价', () => {
    expect(valenceMove(L5_REACT.mno4, 'H2O2', 'O')).toEqual({ from: -1, to: 0, role: '还原剂' })
    expect(valenceMove(L5_REACT.ki, 'H2O2', 'O')).toEqual({ from: -1, to: -2, role: '氧化剂' })
    expect(valenceMove(L5_REACT.cl, 'Fe2+', 'Fe').to).toBe(3); expect(valenceMove(L5_REACT.zn, 'Fe2+', 'Fe').to).toBe(0)
  })
})

describe('第 6 课：得失电子要相等', () => {
  it('投 56.0 g 铁粉：析出铜 51.2 g，还剩 Cu²⁺ 0.20 mol', () => {
    const d = ironDose(WASTE.fe3, WASTE.cu2, DOSES.a, WASTE.fe2)
    expect(d.step1).toBeCloseTo(0.2, 9); expect(d.mCu).toBeCloseTo(51.2, 6); expect(d.cu2Left).toBeCloseTo(0.2, 9)
  })
  it('投 67.2 g 铁粉：铜 64.0 g，Fe²⁺ 3.60 mol，失 2.40 mol = 得 2.40 mol', () => {
    const d = ironDose(WASTE.fe3, WASTE.cu2, DOSES.b, WASTE.fe2)
    expect(d.mCu).toBeCloseTo(64, 6); expect(d.fe2).toBeCloseTo(3.6, 9); expect(d.eLost).toBeCloseTo(2.4, 9); expect(d.eGainFe3 + d.eGainCu).toBeCloseTo(2.4, 9)
  })
  it('再生要氯气 1.80 mol、40.3 L、127.8 g', () => {
    const c = chlorineFor(3.6)
    expect(c.n).toBeCloseTo(1.8, 9); expect(c.v).toBeCloseTo(40.32, 6); expect(c.m).toBeCloseTo(127.8, 6); expect(c.eGain).toBeCloseTo(c.eLost, 9)
  })
})

describe('第 7 课：配平', () => {
  it('3Cu + 8HNO₃ = 3Cu(NO₃)₂ + 2NO↑ + 4H₂O', () => {
    const b = balance(SKELETONS[0].r)
    expect(b.coef).toEqual({ Cu: 3, HNO3: 8, CuNO32: 3, NO: 2, H2O: 4 }); expect(b.lcm).toBe(6); expect(b.e).toBe(6)
  })
  it('MnO₄⁻ + 5Fe²⁺ + 8H⁺ = Mn²⁺ + 5Fe³⁺ + 4H₂O，电荷两边都是 +17', () => {
    const b = balance(SKELETONS[1].r)
    expect(b.coef).toEqual({ 'MnO4-': 1, 'Fe2+': 5, 'H+': 8, 'Mn2+': 1, 'Fe3+': 5, H2O: 4 }); expect(b.check.chargeL).toBe(17)
  })
  it('ClO₃⁻ + 6Fe²⁺ + 6H⁺ = Cl⁻ + 6Fe³⁺ + 3H₂O', () => {
    const b = balance(SKELETONS[2].r)
    expect(b.coef).toEqual({ 'ClO3-': 1, 'Fe2+': 6, 'H+': 6, 'Cl-': 1, 'Fe3+': 6, H2O: 3 }); expect(b.check.chargeR).toBe(17); expect(b.e).toBe(6)
  })
})

describe('拓展：消毒剂', () => {
  it('次氯酸钠和盐酸：每生成 1 mol Cl₂ 转移 1 mol 电子', () => { expect(electrons(MIX).n).toBe(1) })
  it('有效氯：氯气 0.0282，二氧化氯 2.63 倍，次氯酸钠 0.95 倍', () => {
    const c = availableChlorine(DISINFECT.cl2.M, DISINFECT.cl2.e), d = availableChlorine(DISINFECT.clo2.M, DISINFECT.clo2.e), n = availableChlorine(DISINFECT.naclo.M, DISINFECT.naclo.e)
    expect(c.perGram).toBeCloseTo(0.0282, 4); expect(c.ratio).toBeCloseTo(1, 9)
    expect(d.perGram).toBeCloseTo(0.0741, 4); expect(d.ratio.toFixed(2)).toBe('2.63')
    expect(n.perGram).toBeCloseTo(0.0268, 4); expect(n.ratio.toFixed(2)).toBe('0.95')
  })
})
