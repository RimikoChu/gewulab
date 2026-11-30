// 元素周期律实验室的计算核对：这里的数字要和规格卡 docs/specs/periodic.md 里写的一致。
import { describe, expect, it } from 'vitest'
import {
  CL_ISOTOPES, GE, NAMES, SYMBOLS, atPosition, averageMass, capacity, cellOf, cumulative, displaces, fix, gePredict, locate,
  massNumber, metallicRank, periodLength, radius, shells, trend, valence, validShells,
} from './physics'

describe('元素表', () => {
  it('118 个符号、103 个中文名', () => { expect(SYMBOLS.length).toBe(118); expect(NAMES.length).toBe(103); expect(SYMBOLS[31]).toBe('Ge'); expect(NAMES[31]).toBe('锗') })
  it('格子位置：氢、氦、钠、氪、镧、铪', () => {
    expect(cellOf(1)).toEqual({ row: 1, col: 1 }); expect(cellOf(2)).toEqual({ row: 1, col: 18 }); expect(cellOf(11)).toEqual({ row: 3, col: 1 })
    expect(cellOf(36)).toEqual({ row: 4, col: 18 }); expect(cellOf(57)).toEqual({ row: 8, col: 3 }); expect(cellOf(72)).toEqual({ row: 6, col: 4 }); expect(cellOf(118)).toEqual({ row: 7, col: 18 })
  })
})

describe('第 1 课 电子一层层排', () => {
  it('每层最多 2n²：K 2、L 8、M 18、N 32', () => { expect([1, 2, 3, 4].map(capacity)).toEqual([2, 8, 18, 32]) })
  it('钠 2、8、1；氯 2、8、7；氩 2、8、8；钾 2、8、8、1；钙 2、8、8、2', () => {
    expect(shells(11)).toEqual([2, 8, 1]); expect(shells(17)).toEqual([2, 8, 7]); expect(shells(18)).toEqual([2, 8, 8])
    expect(shells(19)).toEqual([2, 8, 8, 1]); expect(shells(20)).toEqual([2, 8, 8, 2])
  })
  it('稀有气体：氪 2、8、18、8；氡 2、8、18、32、18、8', () => { expect(shells(36)).toEqual([2, 8, 18, 8]); expect(shells(86)).toEqual([2, 8, 18, 32, 18, 8]) })
  it('2、8、9 不行：最外层超过 8 个', () => { expect(validShells([2, 8, 9])).toEqual({ ok: false, rule: 'outer', layer: 3 }); expect(validShells([2, 8, 8, 1]).ok).toBe(true) })
})

describe('第 2 课 排进周期表', () => {
  it('三层、最外层 7 个：第三周期第 ⅦA 族，17 号氯', () => { expect(atPosition(3, 7).Z).toBe(17); expect(locate(17)).toEqual({ period: 3, group: 7 }) })
  it('第四周期第 ⅠA 族：19 号钾，2、8、8、1', () => { expect(atPosition(4, 1)).toEqual({ Z: 19, shells: [2, 8, 8, 1] }) })
  it('34 号：第四周期第 ⅥA 族', () => { expect(locate(34)).toEqual({ period: 4, group: 6 }) })
  it('1~18 号：第一周期 2 种、第二周期 8 种、第三周期 8 种', () => {
    const rows = [1, 2, 3].map(p => Array.from({ length: 18 }, (_, i) => i + 1).filter(z => shells(z).length === p).length)
    expect(rows).toEqual([2, 8, 8])
  })
})

describe('第 3 课 核素', () => {
  it('碳-14 的中子数是 8', () => { expect(massNumber(6, 8)).toBe(14) })
  it('氯的相对原子质量 35.45；用质量数近似 35.48', () => {
    expect(averageMass(CL_ISOTOPES)).toBeCloseTo(35.453, 3)
    expect(fix(averageMass(CL_ISOTOPES.map(x => ({ mass: x.A, abundance: x.abundance }))), 2)).toBe('35.48')
  })
})

describe('第 4 课 碱金属', () => {
  it('半径 0.152、0.186、0.227 nm，逐渐增大', () => { expect([3, 11, 19].map(radius)).toEqual([0.152, 0.186, 0.227]); expect(trend([3, 11, 19, 37, 55].map(radius)).dir).toBe('up') })
  it('金属性：钾 > 钠 > 锂', () => { expect(metallicRank([3, 11, 19])).toEqual([19, 11, 3]) })
  it('密度：钾比钠小，是例外', () => { expect(trend([0.534, 0.97, 0.86, 1.532, 1.879])).toEqual({ dir: 'mixed', except: [2] }) })
})

describe('第 5 课 卤素', () => {
  it('氯能置换溴、碘；溴能置换碘；碘不能置换溴', () => { expect(displaces('Cl', 'Br')).toBe(true); expect(displaces('Br', 'I')).toBe(true); expect(displaces('I', 'Br')).toBe(false) })
})

describe('第 6 课 第三周期', () => {
  it('半径从 0.186 减小到 0.099 nm', () => { expect(trend([11, 12, 13, 14, 15, 16, 17].map(radius)).dir).toBe('down') })
  it('氯的最高正价 +7、最低负价 −1；钠只有 +1', () => { expect(valence(17)).toEqual({ max: 7, min: -1 }); expect(valence(11)).toEqual({ max: 1, min: null }) })
  it('金属性：钠 > 镁 > 铝', () => { expect(metallicRank([13, 11, 12])).toEqual([11, 12, 13]) })
})

describe('第 7 课 周期律和预测', () => {
  it('氧、氟没有最高正价；最高正价和最低负价绝对值之和为 8', () => {
    expect(valence(8)?.max).toBeNull(); expect(valence(9)?.max).toBeNull()
    for (const z of [6, 7, 14, 15, 16, 17]) { const v = valence(z)!; expect(v.max! - v.min!).toBe(8) }
  })
  it('用四个邻居预测锗：72.9 和 5.32 g/cm³；实测 72.6，相差 0.3', () => {
    const p = gePredict(); expect(fix(p.mass, 1)).toBe('72.9'); expect(fix(p.rho, 2)).toBe('5.32'); expect(fix(p.mass - GE.mass, 1)).toBe('0.3')
  })
})

describe('拓展', () => {
  it('各周期 2、8、8、18、18、32、32，合起来 118', () => { expect([1, 2, 3, 4, 5, 6, 7].map(periodLength)).toEqual([2, 8, 8, 18, 18, 32, 32]); expect(cumulative(7)).toBe(118) })
})
