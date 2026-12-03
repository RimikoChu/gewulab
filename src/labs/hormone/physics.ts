// 激素调节和稳态实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 血糖用 mmol/L；激素水平、产热量、散热量都是相对值（平时为 100）；尿量用 mL/min。
// 曲线全部来自示意模型，只有血糖正常范围、血浆 pH 范围、内环境的成分是教材数据。取值约定写在规格卡 docs/specs/hormone.md 里。
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

// ---------- 第 1 课：内环境 ----------
export type Fluid = 'plasma' | 'tissue' | 'lymph'
export const FLUIDS: Record<Fluid, string> = { plasma: '血浆', tissue: '组织液', lymph: '淋巴液' }
/** 一种液体能直接去哪里：血浆和组织液互相渗透；组织液进毛细淋巴管；淋巴液汇入血浆 */
export const nextFluid = (from: Fluid): Fluid[] => from === 'plasma' ? ['tissue'] : from === 'tissue' ? ['plasma', 'lymph'] : ['plasma']
/** 三种液体之间走得通的箭头，一共几条 */
export const ARROWS = (Object.keys(FLUIDS) as Fluid[]).reduce((n, f) => n + nextFluid(f).length, 0)
/** 水分子要走的四步：一圈，再加一次回渗 */
export const TRIP: [Fluid, Fluid][] = [['plasma', 'tissue'], ['tissue', 'lymph'], ['lymph', 'plasma'], ['tissue', 'plasma']]

export type Where = Fluid | 'cell' | 'redcell' | 'gut'
export interface Thing { id: string; name: string; where: Where; why: string }
export const THINGS: Thing[] = [
  { id: 'glucose', name: '葡萄糖', where: 'plasma', why: '溶在血浆、组织液、淋巴液里，是细胞的养料' },
  { id: 'hemoglobin', name: '血红蛋白', where: 'redcell', why: '在红细胞里面，不在血浆里' },
  { id: 'albumin', name: '血浆蛋白', where: 'plasma', why: '溶在血浆里' },
  { id: 'enzyme', name: '呼吸酶', where: 'cell', why: '在组织细胞里面工作' },
  { id: 'urea', name: '尿素', where: 'tissue', why: '细胞的代谢废物，先进组织液，再进血浆' },
  { id: 'amylase', name: '唾液淀粉酶', where: 'gut', why: '分泌到消化道里，消化道和外界相通' },
]
/** 是不是内环境的成分：在血浆、组织液、淋巴液里的才算 */
export const inMilieu = (t: Thing) => t.where in FLUIDS

// ---------- 第 2 课：pH ----------
export const DROP = 0.05, CONC = 0.1, SAMPLE = 25          // 每滴 mL；盐酸、氢氧化钠溶液 mol/L；每份待测液 mL
export const DROPS_MAX = 30
export type Kind = 'acid' | 'base'
export type Stuff = 'water' | 'buffer' | 'liver'
export const STUFFS: Record<Stuff, { name: string; total: number }> = { water: { name: '自来水', total: 0 }, buffer: { name: '缓冲液', total: 2.5 }, liver: { name: '肝匀浆', total: 1.5 } }   // total：缓冲对的总量 mmol
const PK = 7.21
/** 自来水按纯水算 */
export function phWater(drops: number, kind: Kind) {
  if (drops <= 0) return 7
  const c = drops * DROP * CONC / (SAMPLE + drops * DROP)
  return kind === 'acid' ? -Math.log10(c) : 14 + Math.log10(c)
}
/** 缓冲体系：加进去的酸把等量的 HPO₄²⁻ 变成 H₂PO₄⁻，加碱相反 */
export function phBuffer(drops: number, kind: Kind, total: number) {
  const base0 = total / (1 + 10 ** (PK - 7)), d = drops * DROP * CONC * (kind === 'acid' ? -1 : 1), base = base0 + d
  return PK + Math.log10(base / (total - base))
}
export const ph = (s: Stuff, drops: number, kind: Kind) => s === 'water' ? phWater(drops, kind) : phBuffer(drops, kind, STUFFS[s].total)
/** pH 读数怎样写：肝匀浆的数是示意，只保留一位小数 */
export const phText = (s: Stuff, drops: number, kind: Kind) => ph(s, drops, kind).toFixed(s === 'liver' ? 1 : 2)
export const PLASMA_PH: [number, number] = [7.35, 7.45]

// ---------- 第 3 课：促胰液素 ----------
export type Step3 = 'lumen' | 'vein' | 'cut' | 'extract'
/** 胰腺分不分泌胰液：要有小肠黏膜在盐酸作用下产生的促胰液素，并且它能进到血液里 */
export const secretes = (s: { acidOnMucosa: boolean; intoBlood: boolean }) => s.acidOnMucosa && s.intoBlood
export const STEPS3: Record<Step3, { name: string; acidOnMucosa: boolean; intoBlood: boolean; says: string }> = {
  lumen: { name: '稀盐酸 → 小肠肠腔', acidOnMucosa: true, intoBlood: true, says: '酸性的东西进小肠，胰腺就分泌胰液' },
  vein: { name: '稀盐酸 → 静脉', acidOnMucosa: false, intoBlood: true, says: '起作用的不是盐酸本身' },
  cut: { name: '切除神经，稀盐酸 → 肠腔', acidOnMucosa: true, intoBlood: true, says: '没有神经也分泌：不是靠神经' },
  extract: { name: '黏膜提取液 → 静脉', acidOnMucosa: true, intoBlood: true, says: '黏膜产生的一种物质，随血液到达胰腺' },
}
export const GLANDS = [
  { id: 'hypo', name: '下丘脑', hormone: '促甲状腺激素释放激素' }, { id: 'pit', name: '垂体', hormone: '促甲状腺激素、生长激素' }, { id: 'thy', name: '甲状腺', hormone: '甲状腺激素' },
  { id: 'adr', name: '肾上腺', hormone: '肾上腺素、醛固酮' }, { id: 'pan', name: '胰岛', hormone: '胰岛素、胰高血糖素' }, { id: 'gon', name: '性腺', hormone: '性激素' },
] as const
export type GlandId = typeof GLANDS[number]['id']

// ---------- 第 4 课：血糖 ----------
export const NORMAL: [number, number] = [3.9, 6.1]          // 正常空腹血糖 mmol/L（教材）
export type Case = 'healthy' | 'damaged'
const OGTT: Record<Case, { b: number; A: number; tau: number }> = { healthy: { b: 5, A: 2.8, tau: 45 }, damaged: { b: 9, A: 9, tau: 90 } }
/** 喝葡萄糖水以后 t 分钟的血糖 */
export const glucose = (t: number, c: Case) => { const k = OGTT[c]; return k.b + k.A * (t / k.tau) * Math.exp(1 - t / k.tau) }
export const peakOf = (c: Case) => ({ t: OGTT[c].tau, g: OGTT[c].b + OGTT[c].A })
/** 空腹运动 t 分钟后的血糖 */
export const fasting = (t: number) => 5 - 0.8 * (t / 30) * Math.exp(1 - t / 30)
export const insulin = (g: number, c: Case) => c === 'damaged' ? 20 : Math.max(30, 100 * (1 + 3 * (g - 5) / 2.8))
export const glucagon = (g: number) => g < 5 ? 100 * (1 + 2 * (5 - g) / 0.8) : Math.max(40, 100 * (1 - 0.2 * (g - 5)))
export const TESTS_DRINK = [0, 30, 60, 120], TESTS_RUN = [30, 60]
export type Trial = 'drink' | 'run'
export const sugarAt = (trial: Trial, t: number, c: Case) => trial === 'drink' ? glucose(t, c) : fasting(t)
/** 肝糖原的多少（0–1，示意）：胰岛素多就合成，胰高血糖素多就分解 */
export const glycogen = (ins: number, glu: number) => clamp(0.5 + 0.13 * (ins - 100) / 100 - 0.16 * (glu - 100) / 100, 0.08, 0.95)

// ---------- 第 5 课：下丘脑—垂体—甲状腺轴 ----------
export interface Axis { trh: number; tsh: number; th: number; own: number }
/** 稳定以后三种激素的相对值。gland 甲状腺的合成能力，pituitary 垂体在不在，extra 外来的甲状腺激素 */
export function axis(gland: number, pituitary: number, extra: number): Axis {
  const up = (T: number) => { const trh = 200 / (1 + T / 100), tsh = pituitary * 2 * trh / (1 + T / 100); return { trh, tsh } }
  let lo = 0, hi = 2000
  for (let i = 0; i < 80; i++) { const T = (lo + hi) / 2; if (gland * up(T).tsh + extra > T) lo = T; else hi = T }
  const th = (lo + hi) / 2, u = up(th)
  return { ...u, th, own: gland * u.tsh }
}
export type Cond = 'normal' | 'iodine' | 'nopit' | 'pills'
export const CONDS: Record<Cond, { name: string; g: number; p: number; x: number }> = {
  normal: { name: '正常', g: 1, p: 1, x: 0 }, iodine: { name: '缺碘饮食', g: 0.25, p: 1, x: 0 }, nopit: { name: '切除垂体', g: 1, p: 0, x: 0 }, pills: { name: '服用过量甲状腺激素', g: 1, p: 1, x: 150 },
}
export const axisOf = (c: Cond) => axis(CONDS[c].g, CONDS[c].p, CONDS[c].x)
/** 比平时高（1）、低（−1）还是不变（0） */
export const trend = (v: number) => v > 103 ? 1 : v < 97 ? -1 : 0
/** 甲状腺的大小（正常为 1）：促甲状腺激素越多，催得越大（示意） */
export const thyroidSize = (tsh: number) => clamp(1 + 0.55 * (tsh - 100) / 100, 0.72, 1.6)

// ---------- 第 6 课：体温 ----------
export type Env = 25 | 5 | 38
export type Phase = 'enter' | 'settled'
const HEAT: Record<Env, Record<Phase, [number, number]>> = { 25: { enter: [100, 100], settled: [100, 100] }, 5: { enter: [100, 160], settled: [130, 130] }, 38: { enter: [100, 60], settled: [100, 100] } }
export const BODY_T = 37.0
/** 产热量、散热量（相对值）；tend：两者相差多少，正的体温有上升的趋势 */
export function heat(env: Env, phase: Phase) { const [make, lose] = HEAT[env][phase]; return { make, lose, tend: Math.sign(make - lose) } }
/** 调节进行到 s（0–1）时的产热量和散热量 */
export function heatAt(env: Env, s: number) { const a = heat(env, 'enter'), b = heat(env, 'settled'), k = clamp(s, 0, 1), m = k * k * (3 - 2 * k); return { make: a.make + (b.make - a.make) * m, lose: a.lose + (b.lose - a.lose) * m } }
export const PATHS6: { id: string; name: string; way: 'nerve' | 'hormone' }[] = [
  { id: 'vessel', name: '皮肤血管收缩、舒张', way: 'nerve' }, { id: 'shiver', name: '骨骼肌战栗', way: 'nerve' }, { id: 'sweat', name: '汗腺分泌', way: 'nerve' },
  { id: 'thyroid', name: '甲状腺激素使代谢加快', way: 'hormone' }, { id: 'adrenal', name: '肾上腺素使代谢加快', way: 'hormone' },
]

// ---------- 第 7 课：水盐平衡 ----------
export const adh = (d: number) => Math.max(20, 100 + 50 * d)
export const urine = (a: number) => 100 / a
export const aldosterone = (naLoss: boolean) => naLoss ? 180 : 100
export type Drink = 'water' | 'salty' | 'saline' | 'sweat'
export const DRINKS: Record<Drink, { name: string; short: string; d: number; naLoss: boolean }> = {
  water: { name: '喝 1 L 清水', short: '喝清水', d: -3, naLoss: false }, salty: { name: '吃得很咸', short: '吃咸的', d: 3, naLoss: false },
  saline: { name: '喝 1 L 生理盐水', short: '喝盐水', d: 0, naLoss: false }, sweat: { name: '大量出汗', short: '大出汗', d: 2, naLoss: true },
}
export function water(k: Drink | null) { const c = k ? DRINKS[k] : { d: 0, naLoss: false }, a = adh(c.d); return { d: c.d, adh: a, ald: aldosterone(c.naLoss), urine: urine(a) } }
export const T7 = 60, RAMP7 = 30       // 看 60 分钟；激素和尿量用 30 分钟变到位（示意）
/** 喝下（吃下）以后第 t 分钟的尿量、抗利尿激素 */
export function waterAt(k: Drink, t: number) {
  const s = clamp(t / RAMP7, 0, 1), m = s * s * (3 - 2 * s), w = water(k)
  return { d: w.d * m, adh: 100 + (w.adh - 100) * m, ald: 100 + (w.ald - 100) * m, urine: 1 + (w.urine - 1) * m }
}
/** 到第 t 分钟一共排了多少尿（mL） */
export function urineSum(k: Drink, t: number) { let s = 0; const n = 120; for (let i = 0; i < n; i++) s += waterAt(k, t * (i + 0.5) / n).urine * t / n; return s }

// ---------- 拓展课 ----------
/** 同样的剂量：口服在消化道里被分解，血糖和不用药时一样；注射后走健康人的那条曲线（示意） */
export const treated = (t: number, how: 'oral' | 'inject') => glucose(t, how === 'inject' ? 'healthy' : 'damaged')
/** 吓一跳以后的心率（0–1，只画形状）：神经引起的尖峰，加上肾上腺素留下的慢慢落下的尾巴 */
export function scare(t: number, blocked: boolean) { if (t <= 0) return 0; const spike = 0.62 * (1 - Math.exp(-t / 0.6)) * Math.exp(-t / 4), tail = blocked ? 0 : 0.75 * (1 - Math.exp(-t / 5)) * Math.exp(-t / 26); return spike + tail }
/** 换成加碘盐以后第 m 个月：甲状腺的合成能力从缺碘的 0.25 慢慢回到 1（示意） */
export const iodized = (m: number) => axis(0.25 + 0.75 * clamp(m / 6, 0, 1), 1, 0)
