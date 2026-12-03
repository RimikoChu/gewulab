// 原子核和核能实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 质量用原子质量单位 u，能量用 MeV；涉及整座电站、太阳时用国际单位。取值约定写在规格卡 docs/specs/nuclear.md 里。
export const U_MEV = 931.5            // 1 u 相当于多少 MeV
export const MEV = 1.6e-13            // 1 MeV 是多少 J
export const NA = 6.02e23             // 阿伏加德罗常数
export const C = 3.0e8                // 光速 m/s
export const M_H = 1.007825           // 氢-1 原子的质量（u）。算质量亏损时用原子质量，电子的质量两边抵消
export const M_N = 1.008665           // 中子的质量（u）
export const M_T = 3.016049           // 氚原子的质量（u）

/** 一种核或粒子：电荷数 z、质量数 a */
export interface Nuc { z: number; a: number }
const SYM: Record<number, string> = { 0: 'n', 1: 'H', 2: 'He', 4: 'Be', 6: 'C', 7: 'N', 8: 'O', 13: 'Al', 15: 'P', 26: 'Fe', 36: 'Kr', 56: 'Ba', 80: 'Hg', 81: 'Tl', 82: 'Pb', 83: 'Bi', 84: 'Po', 85: 'At', 86: 'Rn', 87: 'Fr', 88: 'Ra', 89: 'Ac', 90: 'Th', 91: 'Pa', 92: 'U', 93: 'Np' }
const NAME: Record<number, string> = { 0: '中子', 1: '氢', 2: '氦', 4: '铍', 6: '碳', 7: '氮', 8: '氧', 13: '铝', 15: '磷', 26: '铁', 36: '氪', 56: '钡', 82: '铅', 83: '铋', 84: '钋', 85: '砹', 86: '氡', 88: '镭', 90: '钍', 91: '镤', 92: '铀' }
export const symOf = (z: number) => z === -1 ? 'e' : SYM[z] ?? '?'
export const nameOf = (n: Nuc) => `${NAME[n.z] ?? ''}-${n.a}`

// ---------- 第 1 课：三种射线 ----------
export type RayKey = 'a' | 'b' | 'g'
export type ShieldKey = 'none' | 'paper' | 'al' | 'pb'
export const RAYS: Record<RayKey, { name: string; what: string; q: number; a: number; speed: string; ion: string; stop: string }> = {
  a: { name: 'α', what: '氦核', q: 2, a: 4, speed: '约为光速的十分之一', ion: '很强', stop: '一张纸' },
  b: { name: 'β', what: '电子', q: -1, a: 0, speed: '接近光速', ion: '较弱', stop: '几毫米厚的铝板' },
  g: { name: 'γ', what: '电磁波', q: 0, a: 0, speed: '光速', ion: '很弱', stop: '几厘米厚的铅板（减弱）' },
}
/** 穿过挡板以后还剩多少（示意值：0 全挡住，1 没变化；铅板后面的 γ 只剩一点） */
export const passes = (ray: RayKey, s: ShieldKey) => s === 'none' ? 1 : ray === 'a' ? 0 : ray === 'b' ? (s === 'paper' ? 1 : 0) : s === 'pb' ? 0.22 : 1
/** 在磁场里往哪一边偏：正负号跟着电荷走，0 不偏 */
export const bendSign = (ray: RayKey) => Math.sign(RAYS[ray].q)
/** 带电粒子在磁场里的轨道半径（m）：r = mv/(qB) */
export const orbitRadius = (m: number, v: number, q: number, B: number) => m * v / (q * B)
export const ALPHA_R = orbitRadius(6.64e-27, 3.0e7, 3.2e-19, 1.0)

// ---------- 第 2 课：衰变 ----------
export type DecayKind = 'alpha' | 'beta'
export const ALPHA: Nuc = { z: 2, a: 4 }, BETA: Nuc = { z: -1, a: 0 }
export const alphaDecay = (n: Nuc): Nuc => ({ z: n.z - 2, a: n.a - 4 })
export const betaDecay = (n: Nuc): Nuc => ({ z: n.z + 1, a: n.a })
export const decay = (n: Nuc, k: DecayKind) => k === 'alpha' ? alphaDecay(n) : betaDecay(n)
/** 从一种核变到另一种核，要几次 α 衰变、几次 β 衰变 */
export function decayCounts(from: Nuc, to: Nuc) { const alpha = (from.a - to.a) / 4; return { alpha, beta: to.z - from.z + 2 * alpha } }
export const U238: Nuc = { z: 92, a: 238 }, PB206: Nuc = { z: 82, a: 206 }
/** 铀-238 一路到铅-206，每一步是哪种衰变（主要路径） */
export const URANIUM_CHAIN: DecayKind[] = ['alpha', 'beta', 'beta', 'alpha', 'alpha', 'alpha', 'alpha', 'alpha', 'beta', 'beta', 'alpha', 'beta', 'beta', 'alpha']
/** 走过的每一种核：第 0 个是铀-238，第 14 个是铅-206 */
export const CHAIN: Nuc[] = URANIUM_CHAIN.reduce<Nuc[]>((s, k) => [...s, decay(s[s.length - 1], k)], [U238])
export const sumOf = (ps: Nuc[]) => ps.reduce((s, p) => ({ z: s.z + p.z, a: s.a + p.a }), { z: 0, a: 0 })

// ---------- 第 3 课：半衰期 ----------
export type IsoKey = 'i131' | 'co60' | 'cs137'
export const ISOS: Record<IsoKey, { name: string; T: number; unit: string }> = {
  i131: { name: '碘-131', T: 8, unit: '天' }, co60: { name: '钴-60', T: 5.3, unit: '年' }, cs137: { name: '铯-137', T: 30, unit: '年' },
}
/** 剩下没衰变的核数：N = N₀(1/2)^(t/T) */
export const remaining = (n0: number, t: number, T: number) => n0 * 0.5 ** (t / T)
/** 剩下这个比例，过了几个半衰期 */
export const halfLivesFor = (frac: number) => Math.log2(1 / frac)
const lcg = (seed: number) => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }
/** 每个核在第几个半衰期里衰变（1 表示第一个半衰期）：每过一个半衰期，各有一半的可能。种子固定，重做结果相同 */
export function decayTimes(n0: number, seed: number) { const r = lcg(seed); for (let i = 0; i < 5; i++) r(); return Array.from({ length: n0 }, () => -Math.log2(1 - r())) }
/** 每过一个半衰期，实际剩下几个 */
export function decayRun(n0: number, steps: number, seed: number) { const t = decayTimes(n0, seed); return Array.from({ length: steps + 1 }, (_, k) => t.filter(x => x > k).length) }
export const MAX_HALF = 5
/** 每一份样品用的随机种子：三种核素各一份，加热的样品另一份 */
export const SEEDS: Record<IsoKey, number> = { i131: 21, co60: 34, cs137: 61 }
export const HOT_SEED = 78
/** 只留 8 个核时，每次重做用的种子 */
export const FEW = 8
export const FEW_SEEDS = [28, 9, 1, 57, 21, 47]

// ---------- 第 4 课：核反应方程 ----------
export type EmitKey = 'p1' | 'n1' | 'n3'
export const PROTON: Nuc = { z: 1, a: 1 }, NEUTRON: Nuc = { z: 0, a: 1 }
export const EMITS: Record<EmitKey, { name: string; p: Nuc; n: number }> = {
  p1: { name: '1 个质子', p: PROTON, n: 1 }, n1: { name: '1 个中子', p: NEUTRON, n: 1 }, n3: { name: '3 个中子', p: NEUTRON, n: 3 },
}
export interface Reaction { target: Nuc; shot: Nuc; out: Nuc[]; fact: string }
export const REACTIONS: Reaction[] = [
  { target: { z: 7, a: 14 }, shot: ALPHA, out: [{ z: 8, a: 17 }], fact: '质子就是用这个反应发现的' },
  { target: { z: 4, a: 9 }, shot: ALPHA, out: [{ z: 6, a: 12 }], fact: '中子就是用这个反应发现的' },
  { target: { z: 13, a: 27 }, shot: ALPHA, out: [{ z: 15, a: 30 }], fact: '磷-30 是人工造出来的放射性同位素' },
  { target: { z: 92, a: 235 }, shot: NEUTRON, out: [{ z: 56, a: 144 }, { z: 36, a: 89 }], fact: '一个中子打进去，放出 3 个中子' },
]
/** 反应式两边各自的质量数、电荷数之和，以及右边还缺多少 */
export function balance(left: Nuc[], right: Nuc[]) {
  const l = sumOf(left), r = sumOf(right)
  return { left: l, right: r, miss: { z: l.z - r.z, a: l.a - r.a }, okA: l.a === r.a, okZ: l.z === r.z, ok: l.a === r.a && l.z === r.z }
}
const times = (k: EmitKey): Nuc[] => Array.from({ length: EMITS[k].n }, () => EMITS[k].p)
/** 第 i 个反应里，放出的粒子选 k 时两边的账 */
export const tryEmit = (i: number, k: EmitKey) => { const R = REACTIONS[i]; return balance([R.target, R.shot], [...R.out, ...times(k)]) }
export const answerOf = (i: number) => (Object.keys(EMITS) as EmitKey[]).find(k => tryEmit(i, k).ok)!

// ---------- 第 5 课：质量亏损和结合能 ----------
export type NucKey = 'd' | 'he' | 'fe' | 'u'
export const MASS = { h2: 2.014102, he4: 4.002602, c12: 12, o16: 15.994915, fe56: 55.934936, kr89: 88.91763, ba144: 143.922953, u235: 235.04393 }
export const NUCS: Record<NucKey, Nuc & { name: string; m: number }> = {
  d: { name: '氘', z: 1, a: 2, m: MASS.h2 }, he: { name: '氦-4', z: 2, a: 4, m: MASS.he4 }, fe: { name: '铁-56', z: 26, a: 56, m: MASS.fe56 }, u: { name: '铀-235', z: 92, a: 235, m: MASS.u235 },
}
/** 曲线上预先画好的灰色参考点 */
export const REFS: (Nuc & { name: string; m: number })[] = [
  { name: '碳-12', z: 6, a: 12, m: MASS.c12 }, { name: '氧-16', z: 8, a: 16, m: MASS.o16 }, { name: '氪-89', z: 36, a: 89, m: MASS.kr89 }, { name: '钡-144', z: 56, a: 144, m: MASS.ba144 },
]
/** 拆成一个个核子以后的总质量（u） */
export const partsMass = (n: Nuc) => n.z * M_H + (n.a - n.z) * M_N
/** 质量亏损（u） */
export const massDefect = (n: Nuc & { m: number }) => partsMass(n) - n.m
/** 结合能和比结合能（MeV） */
export function bindingEnergy(n: Nuc & { m: number }) { const E = massDefect(n) * U_MEV; return { E, per: E / n.a } }

// ---------- 第 6 课：裂变和链式反应 ----------
/** 反应前后的质量差（u）和放出的能量（MeV） */
export function qValue(before: number[], after: number[]) { const dm = before.reduce((s, x) => s + x, 0) - after.reduce((s, x) => s + x, 0); return { dm, E: dm * U_MEV } }
export const FISSION = qValue([MASS.u235, M_N], [MASS.ba144, MASS.kr89, M_N, M_N, M_N])
export const E_FISSION = 200          // MeV：加上碎片后来衰变放出的，估算电站时用
export type RodKey = 'in' | 'crit' | 'up'
/** 控制棒的三个位置：k 是每一代中子数变成上一代的几倍（示意值）；depth 是插进堆芯的深度（占堆芯高度的比例） */
export const RODS: Record<RodKey, { name: string; k: number; depth: number }> = { in: { name: '插到底', k: 0.9, depth: 0.96 }, crit: { name: '临界位置', k: 1, depth: 0.52 }, up: { name: '再提一点', k: 1.1, depth: 0.3 } }
export const N_START = 1000, GENS = 10
export const generations = (n0: number, k: number, g: number) => n0 * k ** g
/** 1 kg 燃料全部反应放出的能量（J）。A：每摩尔的质量（g）；perEvent：每次反应放出的能量（MeV） */
export const energyPerKg = (A: number, perEvent: number) => 1000 / A * NA * perEvent * MEV
export const nucleiPerKg = (A: number) => 1000 / A * NA
export const E_KG_U = energyPerKg(235, E_FISSION)
export const COAL = 2.93e7            // 标准煤的热值 J/kg
export const P_TH = 3.0e9, P_E = 1.0e9   // 机组的热功率、电功率（W），取整的设定
/** 一天消耗多少千克 */
export const dailyFuel = (pth: number, ePerKg: number) => pth * 86400 / ePerKg
export const coalTons = (E: number) => E / COAL / 1000

// ---------- 第 7 课：聚变 ----------
export const FUSION = qValue([MASS.h2, M_T], [MASS.he4, M_N])
/** 每个核子放出的能量（MeV）：聚变按 5 个核子，裂变按 236 个（铀-235 加一个中子） */
export const PER_FUSION = FUSION.E / 5, PER_FISSION = E_FISSION / 236
export const E_KG_DT = energyPerKg(5.03, FUSION.E)
export const P_SUN = 3.8e26           // 太阳的辐射功率 W
/** 辐射这么大的功率，每秒亏损多少质量（kg）：Δm = P/c² */
export const massLossRate = (P: number) => P / (C * C)

// ---------- 拓展课 ----------
/** 离点状放射源 d 处的照射强度，相对于 d0 处（不计空气吸收） */
export const inverseSquare = (d: number, d0 = 1) => (d0 / d) ** 2
export const DISTS = [1, 2, 4] as const
