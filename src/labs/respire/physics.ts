// 酶和细胞呼吸实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/respire.md 的总览里：酶的活性是相对值（最适条件 = 100%），气体的量是相对值，数分子按 1 分子葡萄糖计。

// ---------- 第 1 课：比较过氧化氢在不同条件下的分解 ----------
export type Tube = 1 | 2 | 3 | 4
export const SPLINT = ['没有变化', '略微变亮', '复燃', '猛烈复燃'] as const
/** 四支试管各受什么处理（教材实验） */
export const TREAT: Record<Tube, string> = { 1: '不处理（常温）', 2: '90 ℃ 左右水浴', 3: '滴 2 滴氯化铁溶液', 4: '滴 2 滴肝脏研磨液' }
export const BUBBLE_NAME = ['几乎没有', '少量', '较多', '很多'] as const
/** 气泡分档 0–3 和卫生香的表现：1 号基本没有气泡，2 号有少量，3 号较多，4 号很多 */
export function bubbles(t: Tube) { const level = t - 1; return { level, name: BUBBLE_NAME[level], splint: SPLINT[level] } }
/** 变量卡的两道单选：自变量、因变量 */
export const VARS = {
  iv: { q: '自变量是', options: ['对过氧化氢的处理', '过氧化氢溶液的体积', '气泡的多少'], answer: 0 },
  dv: { q: '因变量是', options: ['试管的大小', '过氧化氢分解的快慢', '滴加的滴数'], answer: 1 },
} as const

// ---------- 第 2 课：淀粉酶对淀粉和蔗糖的水解作用 ----------
export type Substrate = 'starch' | 'sucrose'
export const SUBSTRATE: Record<Substrate, string> = { starch: '淀粉溶液', sucrose: '蔗糖溶液' }
/** 加淀粉酶保温后有没有还原糖：淀粉酶只催化淀粉水解成麦芽糖（还原糖）；淀粉、蔗糖本身都不是还原糖 */
export const reducingSugar = (s: Substrate) => s === 'starch'
/** 斐林试剂水浴加热后的颜色 */
export const fehling = (s: Substrate) => reducingSugar(s) ? '砖红色沉淀' : '蓝色'
export const WARM = { T: 60, min: 5 }
/** 能嵌进淀粉酶的活性部位的底物 */
export const fits = (s: Substrate) => s === 'starch'
export const IODINE_Q = { q: '这个实验能不能改用碘液检验？', options: ['能，淀粉遇碘液变蓝', '不能，蔗糖水解没水解，遇碘液都不变色'], answer: 1 }

// ---------- 第 3 课：温度和 pH 对酶活性的影响（示意模型） ----------
export const T_OPT = 60, PH_OPT = 7
export const TEMPS = [0, 20, 40, 60, 80, 100], PHS = [3, 5, 7, 9, 11]
/** 淀粉酶的相对活性（0–1）：T ≤ 60 时 e^(−((T−60)/25)²)，T > 60 时 e^(−((T−60)/12)²)，高温一侧掉得更陡 */
export const activityT = (T: number) => Math.exp(-(((T - T_OPT) / (T <= T_OPT ? 25 : 12)) ** 2))
/** 先在 T0 处理、再放回 60 ℃ 后的相对活性：低温只是抑制，放回后恢复；高温使酶永久失活 */
export const recover = (T0: number) => T0 <= T_OPT ? 1 : activityT(T0)
/** 过氧化氢酶的相对活性：e^(−((pH−7)/1.5)²) */
export const activityPH = (pH: number) => Math.exp(-(((pH - PH_OPT) / 1.5) ** 2))
/** 相对活性写成百分数（四舍五入到整数） */
export const pct = (a: number) => Math.round(a * 100)
/** 碘液检验：活性越高剩下的淀粉越少，蓝得越浅；返回剩下淀粉的比例 */
export const starchLeft = (a: number) => 1 - a

// ---------- 第 4 课：ATP ----------
export const ATP_KJ = 30.54
export const ATP_PARTS = [
  { id: 'adenine', name: '腺嘌呤' }, { id: 'ribose', name: '核糖' },
  { id: 'p1', name: '磷酸基团' }, { id: 'p2', name: '磷酸基团' }, { id: 'p3', name: '磷酸基团（末端）' },
] as const
export const POOL = { atp: 8, adp: 2 }
/** ATP 和 ADP 的池子：水解 use 个、合成 make 个；不够的不算。ATP + ADP 不变 */
export function atpPool(atp: number, adp: number, use: number, make: number) {
  const u = Math.min(use, atp), a1 = atp - u, d1 = adp + u, k = Math.min(make, d1)
  return { atp: a1 + k, adp: d1 - k }
}
/** 往熄灭的发光器粉末里加东西，发不发光：ATP 是直接能源物质，葡萄糖不是 */
export const glow = (add: 'glucose' | 'atp') => add === 'atp'

// ---------- 第 5 课：探究酵母菌细胞呼吸的方式 ----------
export type Way = 'aer' | 'ana'
/** 消耗 1 分子葡萄糖放出的二氧化碳和酒精分子数 */
export const PER_GLUCOSE: Record<Way, { co2: number; etoh: number }> = { aer: { co2: 6, etoh: 0 }, ana: { co2: 2, etoh: 2 } }
/** 消耗等量葡萄糖时，有氧和无氧放出二氧化碳的比 */
export const co2Ratio = () => PER_GLUCOSE.aer.co2 / PER_GLUCOSE.ana.co2
/** 酸性重铬酸钾溶液遇酒精由橙色变成灰绿色 */
export const dichromate = (w: Way) => PER_GLUCOSE[w].etoh > 0 ? '灰绿色' : '橙色'
export const TURBID = ['澄清', '浑浊', '很浑浊'] as const
/** 石灰水浑浊的程度（三档里的哪一档）：二氧化碳越多越浑 */
export const turbid = (w: Way) => PER_GLUCOSE[w].co2 >= 6 ? 2 : 1
export const NAOH_Q = { q: '甲装置去掉盛氢氧化钠溶液的那一瓶，行不行？', options: ['行，少一瓶更简单', '不行，空气里的二氧化碳会使石灰水变浑'], answer: 1 }

// ---------- 第 6 课：有氧呼吸的三个阶段（按 1 分子葡萄糖） ----------
export interface Stage { n: 1 | 2 | 3; place: string; take: [string, number][]; give: [string, number][]; energy: '少量' | '大量' }
export const STAGES: Stage[] = [
  { n: 1, place: '细胞质基质', take: [['葡萄糖', 1]], give: [['丙酮酸', 2], ['[H]', 4]], energy: '少量' },
  { n: 2, place: '线粒体基质', take: [['丙酮酸', 2], ['H₂O', 6]], give: [['CO₂', 6], ['[H]', 20]], energy: '少量' },
  { n: 3, place: '线粒体内膜', take: [['[H]', 24], ['O₂', 6]], give: [['H₂O', 12]], energy: '大量' },
]
export const stage = (n: 1 | 2 | 3) => STAGES[n - 1]
/** 某种分子在某个阶段进去几个、出来几个 */
export const count = (n: 1 | 2 | 3, mol: string, side: 'take' | 'give') => stage(n)[side].find(([m]) => m === mol)?.[1] ?? 0
/** 总反应式里的分子数：耗 6 O₂、6 H₂O，生成 6 CO₂、12 H₂O，[H] 共 24 */
export function aerobicTotals() {
  const all = (mol: string, side: 'take' | 'give') => STAGES.reduce((s, x) => s + count(x.n, mol, side), 0)
  return { o2: all('O₂', 'take'), h2oIn: all('H₂O', 'take'), co2: all('CO₂', 'give'), h2oOut: all('H₂O', 'give'), h: all('[H]', 'give') }
}
/** 能量：1 mol 葡萄糖彻底氧化分解释放 2870 kJ，977.28 kJ 储存在 ATP 中；分解成乳酸释放 196.65 kJ，61.08 kJ 储存在 ATP 中 */
export const ENERGY = { aer: { total: 2870, atp: 977.28 }, lac: { total: 196.65, atp: 61.08 } } as const
export function energyShare(way: 'aer' | 'lac') { const e = ENERGY[way]; return { share: e.atp / e.total, heat: 1 - e.atp / e.total, molATP: e.atp / ATP_KJ } }

// ---------- 第 7 课：用气体的量算两种呼吸消耗的葡萄糖（酵母菌，相对值） ----------
export type Air = 'full' | 'low' | 'seal'
export const AIR_NAME: Record<Air, string> = { full: '充分通气', low: '少量通气', seal: '密封' }
export type Microbe = 'yeast' | 'lacto'
/** 罐上读到的气体的量（相对值，为了好算取的） */
export function gas(air: Air, mic: Microbe = 'yeast') {
  if (mic === 'lacto') return { o2: 0, co2: 0 }      // 乳酸菌：无氧呼吸只产生乳酸，不吸氧气也不放气体
  return { full: { o2: 12, co2: 12 }, low: { o2: 6, co2: 8 }, seal: { o2: 0, co2: 6 } }[air]
}
/** 有氧 C₆H₁₂O₆ ~ 6 O₂ ~ 6 CO₂；无氧 C₆H₁₂O₆ ~ 2 C₂H₅OH ~ 2 CO₂ */
export function split(o2: number, co2: number) {
  const ana = co2 - o2
  return { aerGlu: o2 / 6, anaCO2: ana, anaGlu: ana / 2, etoh: ana }
}
export type Mode = 'aer' | 'both' | 'ana' | 'none'
export const MODE_NAME: Record<Mode, string> = { aer: '只有有氧呼吸', both: '有氧、无氧都有', ana: '只有无氧呼吸', none: '没有气体进出' }
export function mode(o2: number, co2: number): Mode {
  if (o2 === 0 && co2 === 0) return 'none'
  if (o2 === 0) return 'ana'
  return co2 > o2 ? 'both' : 'aer'
}
/** 生成的 ATP：每份有氧葡萄糖按 32、每份无氧葡萄糖按 2（977.28 ÷ 30.54 = 32；61.08 ÷ 30.54 = 2） */
export const ATP_PER = { aer: 32, ana: 2 }
export function atpYield(o2: number, co2: number) { const s = split(o2, co2); return s.aerGlu * ATP_PER.aer + s.anaGlu * ATP_PER.ana }
/** 三种通气情况按生成 ATP 排出的“多、少、很少” */
export function atpRank(air: Air) { const g = gas(air), all = (['full', 'low', 'seal'] as Air[]).map(a => atpYield(gas(a).o2, gas(a).co2)).sort((a, b) => b - a); return ['多', '少', '很少'][all.indexOf(atpYield(g.o2, g.co2))] }

// ---------- 拓展 1：果蔬冷库里的氧气（示意模型） ----------
export const O2_LEVELS = [0, 5, 21]
/** 氧气浓度 x（%）时，果实有氧呼吸放出的 CO₂ = 12x ÷ (x + 5)，无氧呼吸放出的 CO₂ = 10 e^(−x/2)，两者之和 */
export function storage(x: number) { const aer = 12 * x / (x + 5), ana = 10 * Math.exp(-x / 2); return { aer, ana, total: aer + ana } }
/** 曲线最低处（按 0.1% 找） */
export function storageMin() { let best = { x: 0, total: Infinity }; for (let x = 0; x <= 21; x += 0.1) { const t = storage(x).total; if (t < best.total) best = { x: Math.round(x * 10) / 10, total: t } } return best }
/** 拓展 2：密封后罐里有没有气体放出 */
export const releasesGas = (m: Microbe) => m === 'yeast'
/** 拓展 3：慢跑和冲刺时腿部肌肉里乳酸的多少（档：0 很少、2 很多） */
export const lactate = (run: 'jog' | 'sprint') => run === 'sprint' ? 2 : 0
