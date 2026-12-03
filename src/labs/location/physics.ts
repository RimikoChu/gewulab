// 产业区位实验室的计算核心。画面、账单、任务判定都从这里取数，界面文件里不做计算。
// 除了气温随海拔的递减率，所有价格、成本、运费率都是为了算得清楚设的示意值，不是统计数据。取值约定写在规格卡 docs/specs/location.md 里。

/** 数字的写法：保留 d 位小数，负号用“−”，千位之间留一个空 */
export const f = (x: number, d = 0) => {
  const r = Math.abs(x) < 0.5 * 10 ** -d ? 0 : x
  const [a, b] = Math.abs(r).toFixed(d).split('.')
  const s = a.length > 4 ? a.replace(/\B(?=(\d{3})+$)/g, ' ') : a
  return (r < 0 ? '−' : '') + s + (b ? '.' + b : '')
}
/** 带小数的时候才写小数：27.5、38 */
export const g1 = (x: number) => f(x, Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 1)

// ---------- 沿江的位置（km）：从上游的水电站量起 ----------
export const KM = { dam: 0, coal: 20, cane: 20, county: 20, iron: 40, city: 80, port: 100 } as const
/** 陆路运费率：元／（t·km） */
export const FREIGHT = 0.5

// ---------- 第 1 课：自然条件 ----------
export type PlotKey = 'plain' | 'terrace' | 'hill' | 'steep'
export type CropKey = 'rice' | 'tea' | 'wood'
export interface Plot { name: string; alt: number; slope: number; water: string; soil: string; irrigate: boolean; drain: boolean; acid: boolean }
export const PLOTS: Record<PlotKey, Plot> = {
  plain:   { name: '河口平原', alt: 5,   slope: 1,  water: '灌溉方便', soil: '深厚肥沃的冲积土', irrigate: true,  drain: false, acid: false },
  terrace: { name: '河谷阶地', alt: 50,  slope: 3,  water: '灌溉方便', soil: '较厚的冲积土',     irrigate: true,  drain: false, acid: false },
  hill:    { name: '丘陵缓坡', alt: 300, slope: 12, water: '排水好',   soil: '酸性红壤',         irrigate: false, drain: true,  acid: true },
  steep:   { name: '山地陡坡', alt: 900, slope: 30, water: '雨水很快流走', soil: '土层很薄',     irrigate: false, drain: true,  acid: true },
}
export const PLOT_KEYS: PlotKey[] = ['plain', 'terrace', 'hill', 'steep']
export const CROPS: Record<CropKey, string> = { rice: '水稻', tea: '茶树', wood: '林木' }
/** 全区的年降水量（mm） */
export const RAIN = 1400
/** 平原的年平均气温（℃），海拔每升高 100 m 约降 0.6 ℃ */
export const T0 = 18, LAPSE = 0.6
export const tempAt = (alt: number) => T0 - LAPSE * alt / 100

/** 适宜不适宜：good 适宜；ok 能长，但可惜了好地；bad 不适宜 */
export interface Fit { level: 'good' | 'ok' | 'bad'; why: string }
export function fit(crop: CropKey, plot: PlotKey): Fit {
  const p = PLOTS[plot]
  if (crop === 'wood') return p.slope <= 5 ? { level: 'ok', why: '树能长，可这是平坦的好耕地，种树可惜了' } : { level: 'good', why: p.slope > 25 ? '树根抓住薄土，坡再陡也稳得住' : '坡地种树，水土稳得住' }
  if (p.slope > 25) return { level: 'bad', why: crop === 'rice' ? '坡太陡，存不住水，土又薄，苗稀稀拉拉' : '坡度超过 25°，不宜开垦，只宜种树' }
  if (crop === 'rice') return p.slope <= 5 && p.irrigate ? { level: 'good', why: '地平，水能留住，灌溉又方便' } : { level: 'bad', why: '坡上存不住水，要修梯田、引水，花费大' }
  return p.slope > 5 && p.drain && p.acid ? { level: 'good', why: '坡上排水好，又是酸性土，正合茶树' } : { level: 'bad', why: '地势低平容易积水，茶树的根受不了，叶子发黄' }
}
/** 一场暴雨冲走多少土：0 轻，1 中，2 重 */
export function erosion(crop: CropKey, plot: PlotKey): 0 | 1 | 2 {
  const s = PLOTS[plot].slope
  if (crop === 'wood' || s <= 5) return 0
  if (s > 25) return 2
  return crop === 'tea' ? 0 : 1
}
export const EROSION = ['轻', '中', '重'] as const
/** 四块地各自最合适的用法 */
export const BEST: Record<PlotKey, CropKey> = { plain: 'rice', terrace: 'rice', hill: 'tea', steep: 'wood' }

// ---------- 第 2 课：离城多远种什么（元／亩·年） ----------
export type FarmKey = 'veg' | 'fruit' | 'grain'
export const FARMS: Record<FarmKey, { name: string; base: number; per: number; perCold: number }> = {
  veg:   { name: '蔬菜', base: 6000, per: 150, perCold: 50 },
  fruit: { name: '水果', base: 3500, per: 50,  perCold: 50 },
  grain: { name: '粮食', base: 1500, per: 10,  perCold: 10 },
}
export const FARM_KEYS: FarmKey[] = ['veg', 'fruit', 'grain']
/** 每亩每年的净收益：不含运输的收益，减去运到城里的花费。cold：已通高速和冷链 */
export const farmIncome = (k: FarmKey, d: number, cold = false) => FARMS[k].base - (cold ? FARMS[k].perCold : FARMS[k].per) * d
export const bestCrop = (d: number, cold = false): FarmKey => FARM_KEYS.reduce((a, b) => farmIncome(b, d, cold) > farmIncome(a, d, cold) ? b : a)
/** 两条收益线相交处离城多远 */
const cross = (a: FarmKey, b: FarmKey, cold: boolean) => { const k = cold ? 'perCold' : 'per'; return (FARMS[a].base - FARMS[b].base) / (FARMS[a][k] - FARMS[b][k]) }
/** 各圈的外边界（km）。没通时：菜地到 25，果园到 50；通了以后菜地一直到 112.5 */
export const edges = (cold = false): number[] => cold ? [cross('veg', 'grain', true)] : [cross('veg', 'fruit', false), cross('fruit', 'grain', false)]
export const STOPS = [10, 30, 55] as const

// ---------- 第 3 课：工厂跟着什么走（元／吨产品） ----------
export type PlantKey = 'sugar' | 'beer' | 'alu'
export interface PlantSpec { name: string; raw: string; product: string; rawT: number; from: number; kwh: number; lead: 'raw' | 'market' | 'power' }
export const PLANTS: Record<PlantKey, PlantSpec> = {
  sugar: { name: '糖厂',     raw: '甘蔗',   product: '糖',   rawT: 8,   from: KM.cane, kwh: 0,      lead: 'raw' },
  beer:  { name: '啤酒厂',   raw: '大麦等', product: '啤酒', rawT: 0.2, from: KM.cane, kwh: 0,      lead: 'market' },
  alu:   { name: '电解铝厂', raw: '氧化铝', product: '铝锭', rawT: 2,   from: KM.port, kwh: 13500, lead: 'power' },
}
export const PLANT_KEYS: PlantKey[] = ['sugar', 'beer', 'alu']
export const LEADS = { raw: '原料', market: '市场', power: '动力' } as const
export type LeadKey = keyof typeof LEADS
/** 电价（元／度）：水电站旁便宜 */
export const tariff = (km: number) => km <= 5 ? 0.3 : 0.5
export interface Bill { raw: number; product: number; power: number; total: number }
export function plantCost(k: PlantKey, km: number): Bill {
  const p = PLANTS[k], raw = FREIGHT * p.rawT * Math.abs(km - p.from), product = FREIGHT * Math.abs(km - KM.city), power = p.kwh * tariff(km)
  return { raw, product, power, total: raw + product + power }
}
export type SpotKey3 = 'raw' | 'market' | 'power'
/** 三个按钮各把工厂放到哪里 */
export const spotKm = (k: PlantKey, s: SpotKey3) => s === 'raw' ? PLANTS[k].from : s === 'market' ? KM.city : KM.dam

// ---------- 第 4 课：钢厂的位置（元／吨钢） ----------
export type Era = 'early' | 'mid' | 'now'
export const ERAS: Record<Era, { name: string; coal: number; ore: number; coalFrom: number; oreFrom: number }> = {
  early: { name: '早期', coal: 4,   ore: 2,   coalFrom: KM.coal, oreFrom: KM.iron },
  mid:   { name: '中期', coal: 1.5, ore: 2,   coalFrom: KM.coal, oreFrom: KM.iron },
  now:   { name: '现代', coal: 0.8, ore: 1.6, coalFrom: KM.port, oreFrom: KM.port },
}
export const ERA_KEYS: Era[] = ['early', 'mid', 'now']
export type SteelSpot = 'coal' | 'iron' | 'port'
export const STEEL_SPOTS: Record<SteelSpot, { name: string; km: number }> = { coal: { name: '煤矿旁', km: KM.coal }, iron: { name: '铁矿旁', km: KM.iron }, port: { name: '港口旁', km: KM.port } }
export const SPOT_KEYS4: SteelSpot[] = ['coal', 'iron', 'port']
export interface SteelBill { coal: number; ore: number; steel: number; total: number }
export function steelCost(era: Era, km: number): SteelBill {
  const e = ERAS[era], coal = FREIGHT * e.coal * Math.abs(km - e.coalFrom), ore = FREIGHT * e.ore * Math.abs(km - e.oreFrom), steel = FREIGHT * Math.abs(km - KM.city)
  return { coal, ore, steel, total: coal + ore + steel }
}
export const steelBest = (era: Era): SteelSpot => SPOT_KEYS4.reduce((a, b) => steelCost(era, STEEL_SPOTS[b].km).total < steelCost(era, STEEL_SPOTS[a].km).total ? b : a)

// ---------- 第 5 课：集聚（元／件） ----------
export const CLUSTER = { base: 40, share: 120, crowd: 2, max: 20 }
export function clusterCost(n: number) { const share = CLUSTER.share / n, crowd = CLUSTER.crowd * n; return { base: CLUSTER.base, share, crowd, total: CLUSTER.base + share + crowd } }
/** 成本最低时是几家 */
export const clusterBest = () => { let b = 1; for (let n = 2; n <= CLUSTER.max; n++) if (clusterCost(n).total < clusterCost(b).total) b = n; return b }

// ---------- 第 6 课：产业转移（元／件衬衫） ----------
export type Side = 'coast' | 'inland'
export interface ShirtBill { wage: number; rent: number; freight: number; kit: number; total: number }
export function shirtCost(place: Side, y: number, road: boolean): ShirtBill {
  const b = place === 'coast' ? { wage: 15 + 1.6 * y, rent: 3 + 0.3 * y, freight: 1, kit: 0 } : { wage: 8 + 0.6 * y, rent: 1 + 0.05 * y, freight: road ? 3 : 6, kit: 8 - 0.2 * y }
  return { ...b, total: b.wage + b.rent + b.freight + b.kit }
}
export const YEARS = [0, 10, 20] as const

// ---------- 第 7 课：服务业 ----------
export type Zone = 'core' | 'town' | 'edge'
export const ZONES: Record<Zone, { name: string; r: [number, number]; people: number; rent: number }> = {
  core: { name: '中心区', r: [0, 3],  people: 20000, rent: 300 },
  town: { name: '城区',   r: [3, 8],  people: 8000,  rent: 100 },
  edge: { name: '郊区',   r: [8, 20], people: 1500,  rent: 20 },
}
export const ZONE_KEYS: Zone[] = ['core', 'town', 'edge']
/** 便利店：面积（m²）、每月的固定开支（元）、每位居民每月带来的毛利（元）、服务半径（km） */
export const SHOP = { area: 100, fixed: 15000, margin: 5, r: 0.5 }
export const customers = (z: Zone, r = SHOP.r) => ZONES[z].people * Math.PI * r * r
export const threshold = (z: Zone, area = SHOP.area, fixed = SHOP.fixed, margin = SHOP.margin) => (fixed + ZONES[z].rent * area) / margin
export const shopProfit = (z: Zone) => customers(z) * SHOP.margin - SHOP.fixed - ZONES[z].rent * SHOP.area
/** 物流分拨中心：每月的开支（万元） */
export const HUB = { area: 20000, haul: { core: 80, town: 50, edge: 20 } as Record<Zone, number> }
export const hubCost = (z: Zone) => { const rent = ZONES[z].rent * HUB.area / 10000, haul = HUB.haul[z]; return { rent, haul, total: rent + haul } }
/** 软件研发公司：每月的净产出（万元） */
export const LAB = { area: 2000, out: { core: 200, town: 200, edge: 120 } as Record<Zone, number> }
export const labProfit = (z: Zone) => { const rent = ZONES[z].rent * LAB.area / 10000, out = LAB.out[z]; return { rent, out, total: out - rent } }
export type Trade = 'shop' | 'hub' | 'lab'
export const TRADES: Record<Trade, { name: string; best: Zone }> = { shop: { name: '便利店', best: 'core' }, hub: { name: '物流中心', best: 'edge' }, lab: { name: '软件公司', best: 'town' } }
export const TRADE_KEYS: Trade[] = ['shop', 'hub', 'lab']
/** 这一行放在这一圈的合计：便利店是每月盈亏（元），物流是开支（万元，越小越好），软件公司是净产出（万元） */
export const tradeScore = (t: Trade, z: Zone) => t === 'shop' ? shopProfit(z) : t === 'hub' ? hubCost(z).total : labProfit(z).total
