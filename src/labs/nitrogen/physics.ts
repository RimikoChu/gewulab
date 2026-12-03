// 氮的旅程实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 取值约定和每个数的来历写在规格卡 docs/specs/nitrogen.md 里；标了“示意”的数在界面上也标“示意”。

// ---------- 化合价 ----------
export type Species = 'N2' | 'NH3' | 'NH4' | 'N2O' | 'NO' | 'NO2' | 'NO2-' | 'HNO3' | 'NO3' | 'org'
const VALENCE: Record<Species, number> = { N2: 0, NH3: -3, NH4: -3, N2O: 1, NO: 2, NO2: 4, 'NO2-': 3, HNO3: 5, NO3: 5, org: -3 }
/** 物质或离子里氮的化合价 */
export const valence = (s: Species) => VALENCE[s]
/** 从 a 变到 b，每个氮原子失去几个电子（负数是得到） */
export const electrons = (a: Species, b: Species) => VALENCE[b] - VALENCE[a]
/** 化合价的写法：+2、0、−3 */
export const vText = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')

/** 氮原子在这条河谷里走的一圈 */
export interface Stop { key: string; sp: Species; name: string; color: string; where: string }
export const JOURNEY: Stop[] = [
  { key: 'air', sp: 'N2', name: 'N₂', color: '#a9bdd0', where: '空气里' },
  { key: 'nh3', sp: 'NH3', name: 'NH₃', color: '#35c7b3', where: '根瘤、合成氨厂' },
  { key: 'no', sp: 'NO', name: 'NO', color: '#eef2f4', where: '闪电、氧化炉' },
  { key: 'no2', sp: 'NO2', name: 'NO₂', color: '#c8643a', where: '雨云、吸收塔' },
  { key: 'no3', sp: 'NO3', name: 'NO₃⁻', color: '#ff9a3c', where: '雨水、硝酸' },
  { key: 'org', sp: 'org', name: '蛋白质', color: '#7fc35a', where: '庄稼体内' },
  { key: 'nh4', sp: 'NH4', name: 'NH₄⁺', color: '#35c7b3', where: '土壤里' },
  { key: 'no3b', sp: 'NO3', name: 'NO₃⁻', color: '#ff9a3c', where: '土壤水、河水' },
  { key: 'air2', sp: 'N2', name: 'N₂', color: '#a9bdd0', where: '湿地的淤泥' },
]

// ---------- 第 1 课 ----------
export type RouteKey = 'bolt' | 'nodule' | 'plant'
/** 三条固氮的路。year 是全球一年固定的氮（百万吨，约数） */
export const ROUTES: Record<RouteKey, { name: string; l: string; r: string; over: string; rev?: boolean; sp: Species; product: string; cond: string; year: number }> = {
  bolt: { name: '闪电', l: 'N₂ + O₂', r: '2NO', over: '放电', sp: 'NO', product: 'NO', cond: '放电，极高温', year: 5 },
  nodule: { name: '根瘤菌', l: 'N₂', r: 'NH₃', over: '固氮酶', sp: 'NH3', product: 'NH₃', cond: '常温常压，固氮酶', year: 60 },
  plant: { name: '合成氨厂', l: 'N₂ + 3H₂', r: '2NH₃', over: '高温高压催化剂', rev: true, sp: 'NH3', product: 'NH₃', cond: '400–500 ℃，10–30 MPa，铁催化剂', year: 120 },
}

// ---------- 第 2 课：气体体积，mL，同温同压 ----------
/** 试管的容积 */
export const TUBE = 30
/** 把一氧化氮全部变成二氧化氮要的氧气：2NO + O₂ = 2NO₂ */
export const o2ToNO2 = (vNO: number) => vNO / 2
/** 二氧化氮倒扣在水里：3NO₂ + H₂O = 2HNO₃ + NO，剩 ⅓ 一氧化氮，水补进来 ⅔ */
export const no2Water = (vNO2: number) => ({ water: vNO2 * 2 / 3, no: vNO2 / 3 })
/** 让一氧化氮全部变成硝酸要的氧气：4NO + 3O₂ + 2H₂O = 4HNO₃ */
export const o2Needed = (vNO: number) => vNO * 3 / 4
/** 让二氧化氮全部变成硝酸要的氧气：4NO₂ + O₂ + 2H₂O = 4HNO₃ */
export const o2ForNO2 = (vNO2: number) => vNO2 / 4
/** 往剩下的一氧化氮里通 vO2 氧气、都和水反应完以后：还剩多少气体，是什么 */
export function afterO2(vNO: number, vO2: number) {
  const need = o2Needed(vNO)
  return vO2 <= need ? { no: vNO - vO2 * 4 / 3, o2: 0 } : { no: 0, o2: vO2 - need }
}
export const PH = { field: 5.6, works: 4.5, limit: 5.6 }

// ---------- 第 3 课：氮肥 ----------
const AR = { H: 1, C: 12, N: 14, O: 16, S: 32 }
export type FertKey = 'urea' | 'an' | 'as' | 'abc'
export const FERT: Record<FertKey, { name: string; formula: string; n: number; M: number; look: string }> = {
  urea: { name: '尿素', formula: 'CO(NH₂)₂', n: 2, M: AR.C + AR.O + 2 * (AR.N + 2 * AR.H), look: '白色小圆粒' },
  an: { name: '硝酸铵', formula: 'NH₄NO₃', n: 2, M: 2 * AR.N + 4 * AR.H + 3 * AR.O, look: '白色颗粒' },
  as: { name: '硫酸铵', formula: '(NH₄)₂SO₄', n: 2, M: 2 * (AR.N + 4 * AR.H) + AR.S + 4 * AR.O, look: '白色晶体' },
  abc: { name: '碳酸氢铵', formula: 'NH₄HCO₃', n: 1, M: AR.N + 5 * AR.H + AR.C + 3 * AR.O, look: '白色粉状晶体' },
}
/** 含氮量（%） */
export const nPercent = (f: FertKey) => FERT[f].n * AR.N / FERT[f].M * 100
/** 要施 kgN 千克氮，得用多少千克这种肥 */
export const fertNeeded = (f: FertKey, kgN: number) => kgN / (nPercent(f) / 100)
export const BAG = 50
export const DOSE = 150
/** 碳酸氢铵受热分解：NH₄HCO₃ = NH₃↑ + H₂O + CO₂↑（g） */
export const decompose = (m: number) => { const n = m / FERT.abc.M; return { nh3: n * 17, h2o: n * 18, co2: n * 44, left: 0 } }
export const SAMPLE = 7.9

// ---------- 第 4 课 ----------
/** 1 份氨最多得到多少份硝酸（质量）：NH₃ + 2O₂ = HNO₃ + H₂O，一氧化氮循环利用 */
export const acidFromAmmonia = (tNH3: number) => tNH3 * 63 / 17
/** 做硝酸铵要多少氨，其中多少先做成硝酸：NH₃ + HNO₃ = NH₄NO₃ */
export const ammoniaForAN = (tAN: number) => ({ total: tAN * 34 / 80, toAcid: tAN * 17 / 80, acid: tAN * 63 / 80 })
/** 硝化作用进行不进行：硝化细菌要氧气 */
export const nitrify = (oxygen: boolean) => oxygen
export interface Stage4 { from: Species; to: Species; l: string; r: string; over: string; who: string }
export const WORKS: Stage4[] = [
  { from: 'NH3', to: 'NO', l: '4NH₃ + 5O₂', r: '4NO + 6H₂O', over: '催化剂、加热', who: '催化剂，加热' },
  { from: 'NO', to: 'NO2', l: '2NO + O₂', r: '2NO₂', over: '', who: '冷却，遇空气' },
  { from: 'NO2', to: 'HNO3', l: '3NO₂ + H₂O', r: '2HNO₃ + NO', over: '', who: '吸收塔，淋水' },
]
export const SOIL: Stage4[] = [
  { from: 'NH4', to: 'NO2-', l: 'NH₄⁺', r: 'NO₂⁻', over: '细菌', who: '第一类硝化细菌，要氧气' },
  { from: 'NO2-', to: 'NO3', l: 'NO₂⁻', r: 'NO₃⁻', over: '细菌', who: '第二类硝化细菌，要氧气' },
]

// ---------- 第 5 课 ----------
/** 这块试验田的产量（t/公顷），N 是每公顷施的纯氮（kg，0–300）。示意的曲线 */
export const yieldOf = (N: number) => 3 + 0.04 * N - 0.0001 * N * N
/** 产量最高时的施氮量和产量 */
export const bestN = () => { const N = 0.04 / (2 * 0.0001); return { N, y: yieldOf(N) } }
/** 从 N1 加到 N2，每多施 1 kg 氮多打多少千克粮 */
export const gainPerKg = (N1: number, N2: number) => (yieldOf(N2) - yieldOf(N1)) * 1000 / (N2 - N1)
export type Dose = '0' | '150' | '300'
export interface Part5 { key: 'crop' | 'soil' | 'nh3' | 'n2' | 'water'; name: string; pct: number; color: string }
const SHARE: Record<'150' | '300', number[]> = { 150: [35, 13, 11, 34, 7], 300: [20, 13, 15, 38, 14] }
const PARTS: Omit<Part5, 'pct'>[] = [
  { key: 'crop', name: '作物吸收', color: '#7fc35a' }, { key: 'soil', name: '留在土里', color: '#a47a4c' }, { key: 'nh3', name: '变成氨气飞走', color: '#35c7b3' },
  { key: 'n2', name: '被细菌变成氮气等', color: '#a9bdd0' }, { key: 'water', name: '随水流走', color: '#ff9a3c' },
]
/** 肥料氮的五个去向：各占百分之几（示意） */
export const fate = (d: '150' | '300'): Part5[] => PARTS.map((p, i) => ({ ...p, pct: SHARE[d][i] }))
export const fateKg = (d: '150' | '300', key: Part5['key']) => fate(d).find(p => p.key === key)!.pct * Number(d) / 100

// ---------- 第 6 课 ----------
export const HECTARES = 2000
/** 湖的容积（m³）：10 km² × 3 m */
export const VOLUME = 10e6 * 3
export type Plan = 'n300' | 'n150' | 'buffer'
export const PLAN: Record<Plan, { name: string; loss: number; cut: number; top: number; bottom: number; look: string }> = {
  n300: { name: '每公顷 300 kg', loss: fateKg('300', 'water'), cut: 0, top: 12, bottom: 1, look: '蓝绿色浮沫，水草死了，鱼浮头' },
  n150: { name: '每公顷 150 kg', loss: fateKg('150', 'water'), cut: 0, top: 9, bottom: 5, look: '略微发绿，水草还在' },
  buffer: { name: '150 kg 加缓冲带', loss: fateKg('150', 'water'), cut: 0.5, top: 9, bottom: 7, look: '清，水草和鱼都在' },
}
/** 一年流进湖的氮（t） */
export const lakeLoad = (ha: number, lossPerHa: number, cut = 0) => ha * lossPerHa * (1 - cut) / 1000
/** 这些氮都留在湖里、和湖水混匀，浓度升高多少（mg/L） */
export const lakeRise = (tonN: number, volume = VOLUME) => tonN * 1e6 / volume
/** 湖、库水质标准里总氮的限值（mg/L） */
export const LIMITS: [string, number][] = [['Ⅱ', 0.5], ['Ⅲ', 1.0], ['Ⅳ', 1.5], ['Ⅴ', 2.0]]
export const waterClass = (c: number) => { const k = LIMITS.find(l => c <= l[1]); return k ? `${k[0]}类以内` : '超过Ⅴ类' }
export const planOf = (p: Plan) => { const t = lakeLoad(HECTARES, PLAN[p].loss, PLAN[p].cut), c = lakeRise(t); return { t, c, cls: waterClass(c) } }
export const DEPTH = 3
/** 某一深度（m）的溶解氧（mg/L）：从表层到底层平滑过渡（示意） */
export function oxygenAt(p: Plan, d: number) {
  const { top, bottom } = PLAN[p], x = Math.min(1, Math.max(0, d / DEPTH)), k = x * x * (3 - 2 * x)
  return top + (bottom - top) * k
}

// ---------- 第 7 课 ----------
export const INFLOW = 10
/** 河水流过湿地以后硝态氮还剩多少（mg/L）：淤泥缺氧时去掉 70%，通了气只去掉 5%（示意） */
export const wetland = (c: number, anoxic: boolean) => c * (1 - (anoxic ? 0.7 : 0.05))
export const removed = (c: number, anoxic: boolean) => (1 - wetland(c, anoxic) / c) * 100
/** 全球一年固定的氮（百万吨，约数） */
export const GLOBAL = {
  nature: [{ name: '陆地上的生物', v: 58 }, { name: '闪电', v: 5 }],
  human: [{ name: '合成氨', v: 120 }, { name: '农田里的豆科作物等', v: 60 }, { name: '燃烧', v: 30 }],
}
const sum = (l: { v: number }[]) => l.reduce((s, x) => s + x.v, 0)
export const globalNature = () => sum(GLOBAL.nature)
export const globalHuman = () => sum(GLOBAL.human)
export interface Link { key: string; name: string; change: string; who: string; where: string; color: string }
export const CYCLE: Link[] = [
  { key: 'fix', name: '固氮', change: 'N₂（0 价）→ NH₃（−3）、NO（+2）', who: '固氮细菌、闪电、合成氨厂', where: '云、豆田、工厂', color: '#a9bdd0' },
  { key: 'nit', name: '硝化', change: 'NH₄⁺（−3）→ NO₃⁻（+5）', who: '硝化细菌，要氧气', where: '麦田的土壤', color: '#ff9a3c' },
  { key: 'up', name: '作物吸收', change: 'NO₃⁻、NH₄⁺ → 蛋白质等（−3）', who: '植物的根，耗能量', where: '麦田', color: '#7fc35a' },
  { key: 'rot', name: '分解', change: '蛋白质等（−3）→ NH₄⁺（−3）', who: '分解者，把蛋白质变回铵根', where: '落叶和秸秆', color: '#c79a5c' },
  { key: 'den', name: '反硝化', change: 'NO₃⁻（+5）→ N₂（0 价）', who: '反硝化细菌，要缺氧', where: '湿地的淤泥', color: '#6fa8e8' },
]

// ---------- 拓展 ----------
/** 催化转化器：2NO + 2CO = N₂ + 2CO₂（g） */
export const exhaust = (gNO: number) => ({ n2: gNO * 28 / 60, co: gNO * 56 / 60 })
