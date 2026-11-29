// 免疫调节实验室的计算核对：这里的数字要和规格卡 docs/specs/immune.md 里写的一致。
import { describe, expect, it } from 'vitest'
import { AIDS_LINE, AUTO, DAY2, allergy, antibody, cellCount, cellular, clone, defense, effective, guard, herdLine, hiv, humoral, infection, outbreak, peakIn, response, shots5, strip, timing, vaccinated } from './physics'

describe('免疫调节', () => {
  it('第 1 课：五种免疫细胞里淋巴细胞 3 种，抗原呈递细胞 3 种', () => { expect(cellCount()).toEqual({ all: 5, lymph: 3, apc: 3 }) })
  it('第 2 课：皮肤完好，100 个病原体一个也进不去', () => { expect(defense('intact')).toMatchObject({ blocked: 100, entered: 0, left: 0 }) })
  it('第 2 课：皮肤破损闯进 20 个，第二道防线清掉 16 个，剩 4 个', () => { expect(defense('broken')).toMatchObject({ entered: 20, eaten: 16, left: 4 }) })
  it('第 2 课：前两道防线不分病原体的种类', () => { expect(defense('broken', 'virus')).toEqual(defense('broken', 'bacteria')) })
  it('第 3 课：B 细胞分裂 4 次得 16 个：12 个浆细胞、4 个记忆 B 细胞', () => { expect(clone(4)).toBe(16); expect(humoral(true)).toMatchObject({ cells: 16, plasma: 12, memory: 4, antibody: true }) })
  it('第 3 课：没有辅助性 T 细胞，B 细胞不能活化，没有抗体', () => { expect(humoral(false)).toMatchObject({ signal1: true, signal2: false, activated: false, plasma: 0, antibody: false }) })
  it('第 4 课：抗体进不了细胞，6 个靶细胞一个不少', () => { expect(cellular('antibody')).toMatchObject({ bound: 8, infectedLeft: 6, lysed: 0 }) })
  it('第 4 课：细胞毒性 T 细胞分裂 3 次得 8 个，裂解 6 个靶细胞，放出 12 个病毒', () => { expect(cellular('ctl')).toMatchObject({ ctl: 8, killers: 6, memory: 2, lysed: 6, infectedLeft: 0, released: 12 }) })
  it('第 5 课：初次应答第 5 天后才有抗体，第 14 天到峰值 10', () => {
    expect(response(5, 1)).toBe(0); expect(response(14, 1)).toBeCloseTo(10, 6); expect(timing(1)).toEqual({ lag: 5, peakAfter: 14 })
    const p = peakIn(shots5(null), 'A', 0, 28); expect(p.day).toBeCloseTo(14, 1); expect(p.level).toBeCloseTo(10, 2)
  })
  it('第 5 课：第 28 天再注射同种抗原，7 天到峰值，约 64', () => {
    const p = peakIn(shots5('same'), 'A', DAY2, 70); expect(p.day).toBeCloseTo(35, 0); expect(Math.round(p.level)).toBe(64); expect(timing(2)).toEqual({ lag: 2, peakAfter: 7 })
  })
  it('第 5 课：第二针换成另一种抗原，对它只是初次应答', () => {
    const s = shots5('other'); expect(peakIn(s, 'B', DAY2, 70).level).toBeCloseTo(10, 2); expect(peakIn(s, 'B', DAY2, 70).day).toBeCloseTo(42, 1)
    expect(antibody(35, s, 'A')).toBeLessThan(5)
  })
  it('第 6 课：保护线 3.6；打 0、1、3 针的人遇到病原体前抗体是 0、0.8、13.6', () => {
    expect(guard()).toBeCloseTo(3.6, 6); expect(vaccinated(240, 1)).toBeCloseTo(0.8, 2); expect(vaccinated(240, 3)).toBeCloseTo(13.6, 1); expect(infection(0).before).toBe(0)
  })
  it('第 6 课：没接种的人病原体峰值过了发病线，接种过的人没有', () => {
    const a = infection(0), b = infection(1), c = infection(3)
    expect(Math.round(a.peak)).toBe(167); expect(a.sick).toBe(true); expect(a.cleared).toBe(true)
    expect(b.peak).toBeGreaterThan(3); expect(b.peak).toBeLessThan(5); expect(b.sick).toBe(false)
    expect(c.peak).toBe(1); expect(c.sick).toBe(false)
  })
  it('第 7 课：第一次接触过敏原没有症状，再次接触才释放组胺', () => { expect(allergy(1)).toMatchObject({ coated: 12, histamine: 0, symptom: false }); expect(allergy(2).symptom).toBe(true) })
  it('第 7 课：自身免疫病的 12 个抗体里 4 个结合到自身细胞上', () => { expect(AUTO.onGerm + AUTO.onSelf).toBe(AUTO.antibodies) })
  it('第 7 课：感染 HIV 第 1 年辅助性 T 细胞 750，第 8 年降到 200，第 9 年 125', () => {
    expect(hiv(1).t).toBe(750); expect(hiv(8).t).toBe(AIDS_LINE); expect(hiv(9)).toMatchObject({ t: 125, aids: true }); expect(hiv(1).aids).toBe(false)
  })
  it('拓展：R0 = 4 时群体免疫的门槛是 75%', () => { expect(herdLine()).toBeCloseTo(0.75, 6); expect(effective(0.5)).toBeCloseTo(2, 6); expect(effective(0.8)).toBeCloseTo(0.8, 6) })
  it('拓展：接种率越高，被传上的人越少；过了门槛疫情传不开', () => {
    const a = outbreak(0), b = outbreak(0.5), c = outbreak(0.8)
    expect(a.infected).toBeGreaterThan(90); expect(b.infected).toBeLessThan(a.infected); expect(b.infected).toBeGreaterThan(c.infected); expect(c.infected).toBeLessThanOrEqual(5)
  })
  it('拓展：试纸有抗原两条线，没有抗原只有质控线', () => { expect(strip(true)).toMatchObject({ C: true, T: true }); expect(strip(false)).toMatchObject({ C: true, T: false }) })
})
