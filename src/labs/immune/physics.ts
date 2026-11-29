// 免疫调节实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 抗体水平、病原体数量都是相对值（没有单位），模型和取值写在规格卡 docs/specs/immune.md 里。

// ---------- 第 1 课：免疫系统的组成 ----------
export const PARTS = {
  organ: { name: '免疫器官', role: '免疫细胞生成、成熟或集中分布的场所', items: ['骨髓', '胸腺', '脾', '淋巴结', '扁桃体'] },
  cell: { name: '免疫细胞', role: '执行免疫功能的细胞', items: ['B 细胞', '辅助性 T 细胞', '细胞毒性 T 细胞', '树突状细胞', '巨噬细胞'] },
  mol: { name: '免疫活性物质', role: '由免疫细胞或其他细胞产生、发挥免疫作用的物质', items: ['抗体', '细胞因子', '溶菌酶'] },
} as const
export type PartKey = keyof typeof PARTS
/** 抗原呈递细胞：能摄取、加工处理抗原，并把抗原信息暴露在细胞表面呈递给其他免疫细胞 */
export const APC = ['B 细胞', '树突状细胞', '巨噬细胞'] as const
/** 画面里摆出来的五种免疫细胞中，淋巴细胞有几种、抗原呈递细胞有几种 */
export const cellCount = () => ({ all: PARTS.cell.items.length, lymph: PARTS.cell.items.filter(n => /[BT] 细胞/.test(n)).length, apc: APC.length })

// ---------- 第 2 课：三道防线 ----------
export type Skin = 'intact' | 'broken'
export type Germ = 'bacteria' | 'virus'
export const GERMS: Record<Germ, string> = { bacteria: '细菌', virus: '病毒' }
/** 落到皮肤上的病原体个数；皮肤破损时闯进去的比例；第二道防线清掉的比例（都是画面上数得出来的示意数） */
export const LANDED = 100, BREACH = 0.2, CLEARED = 0.8
/**
 * 一批病原体闯三道防线：皮肤完好时全部挡在外面；破损时闯进 20 个，吞噬细胞和杀菌物质清掉 16 个，剩 4 个要靠第三道防线。
 * 前两道防线不看来的是哪一种病原体（非特异性），所以 germ 不影响结果。
 */
export function defense(skin: Skin, germ: Germ = 'bacteria') {
  void germ
  const entered = skin === 'intact' ? 0 : Math.round(LANDED * BREACH)
  const eaten = Math.round(entered * CLEARED)
  return { landed: LANDED, blocked: LANDED - entered, entered, eaten, left: entered - eaten }
}

// ---------- 第 3 课：体液免疫 ----------
/** B 细胞活化后分裂几次；分裂出来的细胞里浆细胞占多少（其余是记忆 B 细胞）。示意取值 */
export const B_DIVISIONS = 4, PLASMA_SHARE = 0.75
/** 一个细胞分裂 n 次以后有几个 */
export const clone = (n: number) => 2 ** n
/** 体液免疫的结果。helper：有没有辅助性 T 细胞。没有它，B 细胞得不到第二个信号和细胞因子，不能活化 */
export function humoral(helper: boolean) {
  const cells = helper ? clone(B_DIVISIONS) : 1
  const plasma = helper ? Math.round(cells * PLASMA_SHARE) : 0
  return { signal1: true, signal2: helper, cytokine: helper, activated: helper, cells, plasma, memory: helper ? cells - plasma : 0, antibody: plasma > 0 }
}

// ---------- 第 4 课：细胞免疫 ----------
/** 被感染的靶细胞个数、细胞外游离的病毒个数、每个靶细胞裂解后放出几个病毒、细胞毒性 T 细胞分裂几次、其中记忆 T 细胞几个。示意取值 */
export const INFECTED = 6, FREE_VIRUS = 8, BURST = 2, T_DIVISIONS = 3, T_MEMORY = 2
export type Agent = 'antibody' | 'ctl'
/**
 * 派谁去对付已经钻进细胞的病毒。
 * 抗体：只能结合细胞外的病毒，进不了细胞，被感染的细胞一个不少。
 * 细胞毒性 T 细胞：识别并裂解靶细胞，病毒暴露出来，再由抗体结合、被其他细胞吞噬。
 */
export function cellular(agent: Agent) {
  if (agent === 'antibody') return { ctl: 1, killers: 0, memory: 0, bound: FREE_VIRUS, infectedLeft: INFECTED, lysed: 0, released: 0 }
  const ctl = clone(T_DIVISIONS)
  return { ctl, killers: ctl - T_MEMORY, memory: T_MEMORY, bound: FREE_VIRUS, infectedLeft: 0, lysed: INFECTED, released: INFECTED * BURST }
}

// ---------- 第 5 课：二次免疫；第 6 课：疫苗 ----------
/**
 * 一次免疫应答的抗体水平曲线（相对值）。lag：接触抗原后多少天才测得到抗体；rise：从开始上升到峰值要几天；peak：峰值。
 * 第一次接触是初次应答；以后再接触同一种抗原，记忆细胞迅速增殖分化，应答更快更强。
 */
export const RESP = [
  { lag: 5, rise: 9, peak: 10 },     // 初次
  { lag: 2, rise: 5, peak: 60 },     // 第二次
  { lag: 2, rise: 5, peak: 100 },    // 第三次及以后
] as const
/** 峰值过后，抗体不会掉到零：留下峰值的这么一部分长期维持 */
export const KEEP = 0.08
/** 一次应答在接触抗原后第 tau 天的抗体水平。nth：这是第几次接触同一种抗原（从 1 数起） */
export function response(tau: number, nth: number) {
  const r = RESP[Math.min(nth, RESP.length) - 1]
  if (tau <= r.lag) return 0
  const x = (tau - r.lag) / r.rise, bell = x * Math.exp(1 - x)
  return r.peak * (x <= 1 ? bell : (1 - KEEP) * bell + KEEP)
}
export interface Shot { day: number; antigen: string }
/** 第 t 天血液里针对某种抗原的抗体水平：把每一次接触这种抗原引起的应答加起来。别的抗原不算（抗体和记忆细胞只认原来那一种） */
export function antibody(t: number, shots: Shot[], antigen: string) {
  const mine = shots.filter(s => s.antigen === antigen).sort((a, b) => a.day - b.day)
  return mine.reduce((sum, s, i) => sum + (t > s.day ? response(t - s.day, i + 1) : 0), 0)
}
/** 在 from 到 to 这几天里，抗体水平最高是多少、出现在哪一天（按 0.1 天一格找） */
export function peakIn(shots: Shot[], antigen: string, from: number, to: number) {
  let best = { day: from, level: antibody(from, shots, antigen) }
  for (let t = from; t <= to + 1e-9; t += 0.1) { const v = antibody(t, shots, antigen); if (v > best.level + 1e-9) best = { day: Math.round(t * 10) / 10, level: v } }
  return best
}
/** 一针之后第几天开始测得到新产生的抗体、第几天到峰值 */
export const timing = (nth: number) => { const r = RESP[Math.min(nth, RESP.length) - 1]; return { lag: r.lag, peakAfter: r.lag + r.rise } }
/** 第 5 课的日程：第 0 天第一针，第 28 天第二针，看到第 70 天 */
export const DAY2 = 28, DAYS5 = 70
export type Second = 'same' | 'other'
export const shots5 = (second: Second | null): Shot[] => [{ day: 0, antigen: 'A' }, ...(second ? [{ day: DAY2, antigen: second === 'same' ? 'A' : 'B' }] : [])]

// ---------- 第 6 课：接种疫苗以后再遇到病原体 ----------
/** 接种程序：第 0、1、6 个月各一针（按每月 30 天算）；接种的人在第 240 天遇到病原体 */
export const SCHEDULE = [0, 30, 180], MEET = 240
/** 病原体每天增殖的速率 r（每天翻 e^r 倍）、抗体清除病原体的效率 k、病原体多到这个数就发病、少到这个数算清除干净。相对值，示意 */
export const GROW = 0.9, KILL = 0.25, SICK = 100, GONE = 0.01
/** 保护线：抗体水平高过它，病原体进来就增殖不起来（r − k·A < 0） */
export const guard = () => GROW / KILL
/** 打了 doses 针的人在第 t 天的抗体水平（疫苗也算一次接触抗原） */
export const vaccinated = (t: number, doses: number, meet: number | null = null) =>
  antibody(t, [...SCHEDULE.slice(0, doses).map(day => ({ day, antigen: 'V' })), ...(meet === null ? [] : [{ day: meet, antigen: 'V' }])], 'V')
/**
 * 遇到病原体以后 30 天里，病原体数量 P 和抗体水平 A 怎么变：dP/dt = (r − k·A)·P，P 从 1 开始；A 由接种史和这次感染引起的应答决定。
 * 返回每 0.5 天一个点的两条曲线、病原体的峰值和出现的时间、会不会发病。
 */
export function infection(doses: number) {
  const DT = 0.05, SPAN = 30, t0 = doses > 0 ? MEET : 0
  const P: [number, number][] = [], A: [number, number][] = []
  let p = 1, peak = 1, peakDay = 0
  for (let i = 0; i <= SPAN / DT; i++) {
    const t = i * DT, a = vaccinated(t0 + t, doses, t0)
    if (i % 10 === 0) { P.push([t, p]); A.push([t, a]) }
    if (p > peak) { peak = p; peakDay = t }
    p = p < GONE ? 0 : p * Math.exp((GROW - KILL * a) * DT)
  }
  return { P, A, before: vaccinated(t0, doses), peak, peakDay: Math.round(peakDay * 10) / 10, sick: peak >= SICK, cleared: p < GONE }
}

// ---------- 第 7 课：免疫失调 ----------
export type Disorder = 'allergy' | 'auto' | 'hiv'
export const DISORDERS: Record<Disorder, { name: string; kind: string }> = {
  allergy: { name: '过敏', kind: '免疫过强：对过敏原起反应' },
  auto: { name: '自身免疫病', kind: '免疫过强：敌我不分' },
  hiv: { name: '艾滋病', kind: '免疫缺陷：免疫功能不足' },
}
/** 肥大细胞表面吸附了几个抗体、一次释放几粒组胺（画面上的个数，示意） */
export const IGE = 12, HISTAMINE = 30
/** 第 nth 次接触同一种过敏原：第一次只产生抗体、吸附在细胞表面，没有症状；再次接触才释放组胺等物质 */
export const allergy = (nth: number) => ({ coated: nth >= 1 ? IGE : 0, histamine: nth >= 2 ? HISTAMINE : 0, symptom: nth >= 2 })
/** 自身免疫病（风湿性心脏病的例子）：产生的 12 个抗体里，8 个结合了病菌，4 个结合到结构相似的自身细胞上 */
export const AUTO = { antibodies: 12, onGerm: 8, onSelf: 4 }
/** 艾滋病期的界线：辅助性 T 细胞少于这个数（个/μL） */
export const AIDS_LINE = 200
const along = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0) }
  return pts[pts.length - 1][1]
}
const T_CURVE: [number, number][] = [[0, 1000], [0.25, 500], [1, 750], [8, 200], [10, 50]]
const V_CURVE: [number, number][] = [[0, 0], [0.25, 100], [1, 5], [8, 60], [10, 100]]
/** 感染 HIV 后第 year 年：辅助性 T 细胞数量（个/μL）、HIV 浓度（相对值）。折线模型，示意 */
export const hiv = (year: number) => ({ t: Math.round(along(T_CURVE, year)), virus: Math.round(along(V_CURVE, year)), aids: along(T_CURVE, year) < AIDS_LINE })
export const HIV_YEARS = 10

// ---------- 拓展：群体免疫、抗原检测 ----------
/** 模型里的传染病：一个病人在全是易感者的人群里平均传给 R0 个人 */
export const R0 = 4, PEOPLE = 100
/** 群体免疫的门槛：接种率超过 1 − 1/R0，疫情就传不开 */
export const herdLine = (r0 = R0) => 1 - 1 / r0
/** 有效传染数：接种率 p 时，一个病人平均还能传给几个人 */
export const effective = (p: number, r0 = R0) => r0 * (1 - p)
function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
/**
 * 100 个人里先有 1 个病人，一代一代往下传：每个病人随机接触 R0 个人，碰到没接种、也没得过的就传上。
 * 接种的人是固定挑好的（同一个接种率每次结果一样）。返回每个人的状态和每一代新增的病人。
 */
export function outbreak(coverage: number) {
  const rnd = rng(20261127), order = Array.from({ length: PEOPLE }, (_, i) => i)
  for (let i = PEOPLE - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  const first = order[PEOPLE - 1]                                   // 第一个病人：不在接种的人里
  const vax = new Set(order.slice(0, Math.round(PEOPLE * coverage)))
  const got = new Set([first]), waves: number[][] = [[first]]
  for (let g = 0; g < 30; g++) {
    const next: number[] = []
    for (const who of waves[g]) for (let c = 0; c < R0; c++) {
      const other = Math.floor(rnd() * PEOPLE)
      if (other !== who && !vax.has(other) && !got.has(other)) { got.add(other); next.push(other) }
    }
    if (!next.length) break
    waves.push(next)
  }
  return { vax, waves, infected: got.size, spared: PEOPLE - vax.size - got.size }
}
/** 抗原检测试纸：样本里有病毒抗原，检测线（T）和质控线（C）都显色；没有，只有质控线显色 */
export const strip = (antigen: boolean) => ({ C: true, T: antigen, result: antigen ? '阳性' : '阴性' })
