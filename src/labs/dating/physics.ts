// 给地球测年龄实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 时间有两种单位：碳十四用“年”，铀铅和地质年代用“亿年”。取值约定写在规格卡 docs/specs/dating.md 里。

// ---------- 半衰期 ----------
/** 碳-14 的半衰期（年） */
export const T_C14 = 5730
/** 铀-238、铀-235 的半衰期（亿年） */
export const T_U238 = 44.68, T_U235 = 7.04
/** 过了时间 t，母体剩下的比例 */
export const remain = (t: number, T: number) => 0.5 ** (t / T)
/** 母体剩下的比例 f → 时间 */
export const ageFromRemain = (f: number, T: number) => T * Math.log2(1 / f)
/** 子体和母体的原子数之比 → 时间（子体全部由母体变来） */
export const ageFromRatio = (dp: number, T: number) => T * Math.log2(1 + dp)
/** 时间 → 子体和母体的原子数之比 */
export const ratioFromAge = (t: number, T: number) => 2 ** (t / T) - 1
/** 从一种核一路变到另一种核，α 衰变和 β 衰变各几次 */
export const decayCounts = (Z1: number, A1: number, Z2: number, A2: number) => { const alpha = (A1 - A2) / 4; return { alpha, beta: Z2 - (Z1 - 2 * alpha) } }

// ---------- 年龄的写法 ----------
/** 亿年，三位有效数字 */
export const yi = (t: number) => t.toPrecision(3)
/** 碳十四的年龄，写到十年 */
export const tens = (t: number) => Math.round(t / 10) * 10

// ---------- 岩壁：高度按米，从谷底的河面算起（示意） ----------
export const TOP = 600, FAULT_DROP = 40
export const LAYERS = {
  l1: { name: '第 1 层', rock: '砂岩和页岩', y0: 100, y1: 220, fossil: 'trilobite' },
  l2: { name: '第 2 层', rock: '石灰岩', y0: 220, y1: 330, fossil: 'coral' },
  l3: { name: '第 3 层', rock: '砂页岩夹煤层', y0: 330, y1: 420, fossil: 'fern' },
  l4: { name: '第 4 层', rock: '红色砂岩', y0: 420, y1: 540, fossil: 'track' },
  l5: { name: '第 5 层', rock: '砂砾岩', y0: 540, y1: 590, fossil: 'tooth' },
} as const
export type LayerKey = keyof typeof LAYERS
export const LKEYS = Object.keys(LAYERS) as LayerKey[]
export type FossilKey = (typeof LAYERS)[LayerKey]['fossil']
export const FOSSILS: Record<FossilKey, string> = { trilobite: '三叶虫', coral: '珊瑚和鱼', fern: '蕨类', track: '恐龙足迹', tooth: '哺乳动物' }
export const ASH_A = 220, ASH_B = 480
export const thick = (k: LayerKey) => LAYERS[k].y1 - LAYERS[k].y0
export const TOTAL_THICK = LKEYS.reduce((s, k) => s + thick(k), 0)
/** 某个高度在北岸是第几层 */
export const layerAt = (y: number) => LKEYS.find(k => y >= LAYERS[k].y0 && y < LAYERS[k].y1) ?? null

// ---------- 第 1 课：谁先谁后 ----------
/** 每千年沉积多少厘米（示意） */
export const RATE = 1
/** 厚度 ÷ 沉积速率 = 时间（年）。厚度按米，速率按 cm/千年 */
export const sedimentTime = (thickness: number, rate = RATE) => thickness * 100 / rate * 1000
export type Body = 'base' | 'l1' | 'ashA' | 'l2' | 'l3' | 'dyke' | 'fault' | 'l4' | 'ashB' | 'l5' | 'hearth'
/** 形成的先后：排在前面的先形成。由三条规则得出：下老上新、切割者新、覆盖者新 */
export const SEQUENCE: Body[] = ['base', 'l1', 'ashA', 'l2', 'l3', 'dyke', 'fault', 'l4', 'ashB', 'l5', 'hearth']
/** 两样东西里先形成的那一个 */
export const order = (a: Body, b: Body): Body => (SEQUENCE.indexOf(a) < SEQUENCE.indexOf(b) ? a : b)
export const BODY: Record<Body, string> = { base: '花岗岩基底', l1: '第 1 层', ashA: '火山灰甲', l2: '第 2 层', l3: '第 3 层', dyke: '岩脉', fault: '断层', l4: '第 4 层', ashB: '火山灰乙', l5: '第 5 层', hearth: '火塘' }

// ---------- 第 2 课：南岸的三处露头 ----------
export const OUTCROPS = {
  a: { name: '露头甲', y: 150, fossil: 'trilobite' }, b: { name: '露头乙', y: 300, fossil: 'fern' }, c: { name: '露头丙', y: 360, fossil: 'track' },
} as const
export type OutKey = keyof typeof OUTCROPS
/** 这处露头和北岸哪一层化石相同 */
export const matchLayer = (k: OutKey) => LKEYS.find(l => LAYERS[l].fossil === OUTCROPS[k].fossil)!

// ---------- 第 3 课：一次固定下来的随机衰变 ----------
/** 1000 个核每过一个半衰期剩多少；第 6 次是加热加压以后的；few 是 10 个核做两次 */
export const DECAY_RUN = { big: [1000, 496, 238, 120, 67, 34], hot: 18, few: [[10, 3, 2, 0, 0], [10, 7, 4, 1, 1]] } as const
export const N0 = 1000

// ---------- 第 4 课：碳十四 ----------
export const C14 = {
  twig: { name: '树枝', long: '刚折下的树枝', f: 1 }, log: { name: '古木', long: '洞口的古木', f: 0.78 },
  coal: { name: '炭屑', long: '火塘里的炭屑', f: 0.25 }, bone: { name: '恐龙骨', long: '第 4 层里的恐龙骨头', f: 0 },
} as const
export type CKey = keyof typeof C14
export const c14Age = (k: CKey) => ageFromRemain(C14[k].f, T_C14)
/** 能测的下限（剩下的比例） */
export const C14_FLOOR = 0.001

// ---------- 第 5 课：铀铅 ----------
export const UPB = {
  base: { name: '基底', long: '基底花岗岩', r238: 0.3, r235: 4.29 }, ashA: { name: '火山灰甲', long: '火山灰甲', r238: 0.0807, r235: 0.636 },
  dyke: { name: '岩脉', long: '岩脉', r238: 0.0412, r235: 0.292 }, ashB: { name: '火山灰乙', long: '火山灰乙', r238: 0.0254, r235: 0.173 },
  sand: { name: '第 1 层', long: '第 1 层砂岩', r238: 0.3, r235: 4.29 },
} as const
export type UKey = keyof typeof UPB
export const age238 = (k: UKey) => ageFromRatio(UPB[k].r238, T_U238)
export const age235 = (k: UKey) => ageFromRatio(UPB[k].r235, T_U235)
/** 铀-238 到铅-206 的一路：每一步是 α（质量数减 4、电荷数减 2）还是 β（电荷数加 1） */
export const CHAIN238 = ['a', 'b', 'b', 'a', 'a', 'a', 'a', 'a', 'b', 'b', 'a', 'b', 'b', 'a'] as const
export const chainPoints = () => { let Z = 92, A = 238; return [[Z, A], ...CHAIN238.map(s => { if (s === 'a') { Z -= 2; A -= 4 } else Z += 1; return [Z, A] })] as [number, number][] }
export const ELEMENT: Record<number, string> = { 82: 'Pb', 83: 'Bi', 84: 'Po', 85: 'At', 86: 'Rn', 87: 'Fr', 88: 'Ra', 89: 'Ac', 90: 'Th', 91: 'Pa', 92: 'U' }

// ---------- 第 6 课：夹出年龄 ----------
/** 量出来的五个年龄（亿年） */
export const MEASURED = { base: age238('base'), ashA: age238('ashA'), dyke: age238('dyke'), ashB: age238('ashB'), hearth: c14Age('coal') / 1e8 }
export type MKey = keyof typeof MEASURED
export const UNITS = {
  l1: { name: '第 1 层', from: 'l1', to: 'l1', inside: null }, l23: { name: '第 2、3 层', from: 'l2', to: 'l3', inside: null },
  fault: { name: '断层', from: 'fault', to: 'fault', inside: null }, l4: { name: '第 4 层', from: 'l4', to: 'l4', inside: 'ashB' },
} as const
export type UnitKey = keyof typeof UNITS
/** 一套地层或一条断层的年龄：排在它前面的、最近的一个量出的年龄是上限 old，排在它后面的、最近的一个是下限 young */
export function bracket(u: UnitKey) {
  const U = UNITS[u], i0 = SEQUENCE.indexOf(U.from), i1 = SEQUENCE.indexOf(U.to), ms = Object.keys(MEASURED) as MKey[]
  const old = ms.filter(m => SEQUENCE.indexOf(m) < i0).sort((a, b) => MEASURED[a] - MEASURED[b])[0]
  const young = ms.filter(m => SEQUENCE.indexOf(m) > i1).sort((a, b) => MEASURED[b] - MEASURED[a])[0]
  return { old, young, inside: U.inside as MKey | null, oldAge: MEASURED[old], youngAge: MEASURED[young] }
}

// ---------- 第 7 课：年代表 ----------
/** 地球的年龄（亿年） */
export const EARTH = 46
export const EVENTS = {
  zircon: { name: '已知最老的矿物', t: 44, say: '约 44 亿年前' }, life: { name: '最早的生命迹象', t: 35, say: '约 35 亿年前' },
  cambrian: { name: '寒武纪开始', t: 5.39, say: '约 5.39 亿年前' }, dino: { name: '恐龙灭绝', t: 0.66, say: '约 6600 万年前' }, sapiens: { name: '智人出现', t: 0.003, say: '约 30 万年前' },
} as const
export type EKey = keyof typeof EVENTS
/** 三个代开始的时间（亿年前） */
export const ERAS = [{ name: '古生代', t: 5.39 }, { name: '中生代', t: 2.52 }, { name: '新生代', t: 0.66 }] as const
/** 长廊：1 m 代表 1 亿年，离“今天”多少米 */
export const galleryM = (t: number) => t
/** 把地球的历史压成一天：距今 t 亿年是一天里的第几秒 */
export const secondOfDay = (t: number, total = EARTH) => 86400 * (1 - t / total)
/** 写成几时几分；最后一分钟里写到秒 */
export function clockOfDay(t: number, total = EARTH) {
  const s = secondOfDay(t, total), two = (n: number) => String(n).padStart(2, '0')
  if (s > 86340) { const left = 86400 - s; return `最后 ${left < 1 ? left.toFixed(1) : Math.round(left)} 秒` }
  const m = Math.round(s / 60); return `${Math.floor(m / 60)}:${two(m % 60)}`
}
/** 显生宙占地球历史的比例 */
export const PHANEROZOIC = EVENTS.cambrian.t / EARTH
export const MOON = 20

// ---------- 拓展：1 mg 现代的碳 ----------
const NA = 6.02e23, C14_PER_C = 1.2e-12, HOURS = 365.25 * 24
export const atomsC14 = (mg: number) => mg * 1e-3 / 12 * NA * C14_PER_C
export const decaysPerHour = (mg: number) => atomsC14(mg) * Math.LN2 / T_C14 / HOURS
/** 树桩：一共多少圈，从外往里第几圈特别窄（示意） */
export const RINGS = 137, NARROW = 41
