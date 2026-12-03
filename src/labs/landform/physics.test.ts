// 地表形态的塑造实验室的计算核对：这里的数字要和规格卡 docs/specs/landform.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { ARROWS, DIP, ERODE, FOLD_A, FOLD_L, HOLES, LOAD, LOAD_DAM, MAX_SLOPE, NECK, PLANE, REACH, RETREAT, RISE, SAMPLES, SITES, SLIP, STEP, STRAIGHT, UPLIFT, WAVE, balance, canTurn, cutoffYears, deltaRate, eroded, faultThrow, flooded, foldType, grain, height, layerAt, minLength, shorten, slope, valleyRatio, type Act, type Rock } from './physics'

describe('第 1 课 内力和外力', () => {
  const h1 = height(STEP, 0, UPLIFT, ERODE), h2 = height(STEP, h1, UPLIFT, ERODE)
  it('抬升 100 万年约 3161 m，再 100 万年约 4323 m', () => { expect(h1).toBeCloseTo(3160.6, 0); expect(h2).toBeCloseTo(4323.3, 0) })
  it('停止抬升后再过 100 万年约 1590 m', () => { expect(height(STEP, h2, 0, ERODE)).toBeCloseTo(1590.5, 0) })
  it('平衡高度 5000 m；侵蚀加倍 2500 m', () => { expect(balance(UPLIFT, ERODE)).toBeCloseTo(5000, 6); expect(balance(UPLIFT, 2 * ERODE)).toBeCloseTo(2500, 6) })
  it('侵蚀加倍过 300 万年，离 2500 m 不到 10 m', () => { expect(2500 - height(3 * STEP, 0, UPLIFT, 2 * ERODE)).toBeLessThan(10) })
  it('抬升的总量 = 高度 + 削下来的厚度', () => { expect(h1 + eroded(STEP, 0, UPLIFT, ERODE)).toBeCloseTo(5000, 6) })
})
describe('第 2 课 岩石循环', () => {
  const rocks: Rock[] = ['magma', 'igneous', 'sedimentary', 'metamorphic'], acts: Act[] = ['cool', 'outer', 'meta', 'melt']
  it('走得通的正好 8 条', () => { expect(ARROWS.length).toBe(8); expect(rocks.flatMap(r => acts.map(a => canTurn(r, a))).filter(x => 'to' in x).length).toBe(8) })
  it('指向岩浆岩的只有岩浆冷却凝固', () => { expect(ARROWS.filter(a => a.to === 'igneous').map(a => a.from)).toEqual(['magma']) })
  it('岩浆不能直接受外力作用成为沉积岩', () => { expect('no' in canTurn('magma', 'outer')).toBe(true) })
})
describe('第 3 课 褶皱', () => {
  it('挤短约 9%', () => { expect(shorten(FOLD_A, FOLD_L)).toBeCloseTo(0.09, 2) })
  it('五口钻依次打到第 1–5 层', () => { expect(HOLES.map(k => layerAt(k * 1000, PLANE))).toEqual([1, 2, 3, 4, 5]) })
  it('0 km 处是背斜，2 km 处是向斜', () => {
    const at = (c: number) => [-1, -0.5, 0, 0.5, 1].map(d => layerAt((c + d) * 1000, PLANE))
    expect(foldType(at(0))).toBe('anticline'); expect(foldType(at(2))).toBe('syncline')
  })
})
describe('第 4 课 断层', () => {
  it('滑动 1000 m、倾角 60°：错开约 866 m，拉开 500 m', () => { const f = faultThrow(SLIP, DIP); expect(f.down).toBeCloseTo(866, 0); expect(f.apart).toBeCloseTo(500, 6) })
})
describe('第 5 课 河谷', () => {
  it('宽深比 0.5、20、500', () => { expect((['up', 'mid', 'low'] as const).map(k => valleyRatio(REACH[k].w, REACH[k].d))).toEqual([0.5, 20, 500]) })
  it('曲流颈 50 年冲开', () => { expect(cutoffYears(NECK, RETREAT)).toBe(50) })
})
describe('第 6 课 堆积', () => {
  it('五处粒径 16、4、1、0.36、0.04 mm', () => { expect(SAMPLES.map(s => +grain(s.v).d.toFixed(2))).toEqual([16, 4, 1, 0.36, 0.04]) })
  it('分级：砾石、砾石、沙、沙、粉沙和黏土', () => { expect(SAMPLES.map(s => grain(s.v).kind)).toEqual(['砾石', '砾石', '沙', '沙', '粉沙和黏土']) })
  it('三角洲每年 +3 km²；修水库以后 −1 km²', () => { expect(deltaRate(LOAD, WAVE)).toBeCloseTo(3, 9); expect(deltaRate(LOAD_DAM, WAVE)).toBeCloseTo(-1, 9) })
})
describe('第 7 课 聚落和交通', () => {
  it('洪水 +6 m：甲、丙被淹，乙、丁安全', () => { expect((['a', 'b', 'c', 'd'] as const).map(k => flooded(SITES[k].above, 6))).toEqual([true, false, true, false]) })
  it('直路 20%；8% 至少 7.5 km', () => { expect(slope(RISE, STRAIGHT)).toBeCloseTo(20, 9); expect(minLength(RISE, MAX_SLOPE)).toBeCloseTo(7500, 6) })
})
