// 碳循环和碳中和实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/carbonzero.md 的“总览”里。园区的账用万吨二氧化碳，全球的账用 GtC（十亿吨碳）。
export const G = 9.8 // N/kg

// ---------- 通用的换算 ----------
/** 碳 → 二氧化碳（同一单位） */
export const c2co2 = (tC: number) => tC * 44 / 12
/** 二氧化碳 → 碳 */
export const co22c = (t: number) => t * 12 / 44
/** 大气里每 1 ppm 二氧化碳合多少 GtC */
export const PPM_GTC = 2.13
export const ppm2GtC = (ppm: number) => ppm * PPM_GTC
export const GtC2ppm = (GtC: number) => GtC / PPM_GTC
/** 保留 n 位小数（四舍五入，避免 0.1 + 0.2 这类尾巴） */
export const round = (v: number, n = 0) => { const k = 10 ** n; return Math.round(v * k + (v >= 0 ? 1e-9 : -1e-9)) / k }
export const f = (v: number, n = 0) => round(v, n).toFixed(Math.max(0, n))

// ---------- 第 1 课 一层大气的能量账 ----------
export const SOLAR = 340          // 平均到整个地球表面的太阳辐射（W/m²）
export const SIGMA = 5.67e-8      // 斯特藩—玻尔兹曼常量
export const ALBEDO = 0.30
export const K0 = 273.15
export type Atm = 'none' | 'now' | 'more'
export const ATM: Record<Atm, { name: string; eps: number }> = {
  none: { name: '没有大气', eps: 0 }, now: { name: '现在的大气', eps: 0.78 }, more: { name: '吸收更强的大气', eps: 0.80 },
}
/** 地球平均吸收的太阳辐射（W/m²） */
export const absorbed = (albedo: number) => SOLAR * (1 - albedo)
/** 辐射出这么多能量的黑体温度（K） */
export const emitTemp = (flux: number) => (flux / SIGMA) ** 0.25
/** 一层大气模型里平衡时的地面温度（K） */
export const surfaceTemp = (albedo: number, eps: number) => emitTemp(absorbed(albedo)) * (2 / (2 - eps)) ** 0.25
/** 同一模型里的各项（W/m²）：入射、反射、吸收；地面向上的长波、被大气拦下的、逆辐射、直接透出去的、大气向上的、射向太空的总和 */
export function budget(albedo: number, eps: number) {
  const inc = SOLAR, abs = absorbed(albedo), up = abs / (1 - eps / 2)
  const caught = eps * up, back = caught / 2, through = (1 - eps) * up, atmUp = caught / 2
  return { inc, refl: inc - abs, abs, up, caught, back, through, atmUp, space: through + atmUp, T: surfaceTemp(albedo, eps) }
}
/** 热力学温度 → 摄氏温度 */
export const toC = (K: number) => K - K0

// ---------- 第 2 课 燃烧和发电 ----------
export type Fuel = 'coal' | 'gas' | 'h2'
/** 燃烧热（kJ/mol）、摩尔质量（g/mol）、每摩尔生成几摩尔 CO₂ 和 H₂O、发电效率 */
export const FUEL: Record<Fuel, { name: string; formula: string; dH: number; M: number; co2: number; h2o: number; eta: number }> = {
  coal: { name: '煤', formula: 'C', dH: 393.5, M: 12, co2: 1, h2o: 0, eta: 0.40 },
  gas: { name: '天然气', formula: 'CH₄', dH: 890.3, M: 16, co2: 1, h2o: 2, eta: 0.55 },
  h2: { name: '氢气', formula: 'H₂', dH: 285.8, M: 2, co2: 0, h2o: 1, eta: 0.55 },
}
export const KWH_MJ = 3.6
/** 每放出 1 MJ 热生成多少克二氧化碳 */
export const co2PerMJ = (fuel: Fuel) => FUEL[fuel].co2 * 44 / FUEL[fuel].dH * 1000
/** 发 1 kW·h 要的热（MJ）、烧掉的燃料（g）、排出的二氧化碳（g）、生成的水（g） */
export function perKWh(fuel: Fuel, eta = FUEL[fuel].eta) {
  const F = FUEL[fuel], heat = KWH_MJ / eta, mol = heat * 1000 / F.dH
  return { heat, lost: heat - KWH_MJ, fuel: mol * F.M, co2: mol * F.co2 * 44, water: mol * F.h2o * 18 }
}
/** 园区一年的用电（kW·h） */
export const PARK_KWH = 5.0e8
/** 电厂一年的排放（万吨二氧化碳） */
export const plantYear = (fuel: Fuel, eta = FUEL[fuel].eta, kWh = PARK_KWH) => perKWh(fuel, eta).co2 * kWh / 1e6 / 1e4
/** 一节车皮装 60 t */
export const WAGON_T = 60
export const wagons = (wanT: number) => wanT * 1e4 / WAGON_T

// ---------- 第 3 课 全球碳收支 ----------
export type Era = 'pre' | 'now'
export const ERA_NAME: Record<Era, string> = { pre: '工业化前', now: '现在' }
export const PPM: Record<Era, number> = { pre: 280, now: 420 }
/** 一年里各条途径的通量（GtC/年，量级）。陆地吸收取 3.0，使收支正好平（见规格卡） */
export function globalYear(era: Era) {
  const now = era === 'now'
  const fossil = now ? 9.6 : 0, land = now ? 1.3 : 0
  const photo = now ? 123 : 120, resp = 120, oceanIn = now ? 82.8 : 80, oceanOut = 80
  const landSink = photo - resp, oceanSink = oceanIn - oceanOut
  const emit = fossil + land, rise = emit - landSink - oceanSink
  return { fossil, land, photo, resp, oceanIn, oceanOut, landSink, oceanSink, emit, rise, ppmRise: GtC2ppm(rise), airborne: emit ? rise / emit : 0, ppm: PPM[era] }
}
/** 照这一年的样子连过 n 年，浓度变成多少 ppm */
export const afterYears = (era: Era, n: number) => PPM[era] + globalYear(era).ppmRise * n

// ---------- 第 4 课 一公顷林一年的账 ----------
export type Age = 'young' | 'mid' | 'old'
export const AGE: Record<Age, { name: string; photo: number; resp: number; decay: number }> = {
  young: { name: '幼龄林', photo: 8, resp: 4, decay: 3 },
  mid: { name: '中龄林', photo: 16, resp: 8, decay: 5 },
  old: { name: '成熟林', photo: 20, resp: 11, decay: 8.8 },
}
/** 一公顷一年：光合固定、植物呼吸、分解放出、净吸收（tC），折合二氧化碳（t） */
export function forestYear(age: Age) {
  const a = AGE[age], net = a.photo - a.resp - a.decay
  return { ...a, net, co2: c2co2(net) }
}
export const PARK_HA = 200
/** 要抵掉 tCO2 吨二氧化碳，要多少公顷这样的林 */
export const forestNeeded = (tCO2: number, age: Age = 'mid') => tCO2 / forestYear(age).co2
/** 园区的林一年吸多少（万吨二氧化碳） */
export const parkForest = (age: Age = 'mid') => PARK_HA * forestYear(age).co2 / 1e4
/** 一吨干木材里的碳（t）和折合的二氧化碳（t） */
export const WOOD_C = 0.5
export const woodCO2 = (tWood: number) => c2co2(tWood * WOOD_C)

// ---------- 第 5 课 海水的溶解平衡 ----------
export type Temp = 'warm' | 'cold'
export const WATER: Record<Temp, { name: string; t: number; K: number }> = { warm: { name: '暖水', t: 25, K: 0.034 }, cold: { name: '冷水', t: 5, K: 0.064 } }
/** 平衡时水里溶解的二氧化碳（μmol/L）：c = K × p，p 是二氧化碳的分压（atm） */
export const dissolved = (ppm: number, temp: Temp) => WATER[temp].K * ppm
/** 两个 pH 的氢离子浓度比 */
export const hRatio = (pH1: number, pH2: number) => 10 ** (pH1 - pH2)
/** 表层海水的 pH（观测值的量级） */
export const OCEAN_PH: Record<number, number> = { 280: 8.2, 420: 8.1 }

// ---------- 第 6 课 碳捕集和封存 ----------
export const CAPTURE = { rate: 0.9, heatGJ: 3.5, inPct: 4, tAbs: 40, tReg: 120 }
/** 进装置的二氧化碳 t 吨：捕到的、为了供再生热多排的、净减少的（t） */
export function captureNet(t: number, rate = CAPTURE.rate, heatGJ = CAPTURE.heatGJ, fuel: Fuel = 'gas') {
  const got = t * rate, extra = got * heatGJ * 1000 * co2PerMJ(fuel) / 1e6
  return { got, extra, net: got - extra }
}
/** 出塔烟气里二氧化碳的体积分数（%）：捕走九成以后，剩下的二氧化碳占剩下气体的比例 */
export const outletPct = (inPct = CAPTURE.inPct, rate = CAPTURE.rate) => { const x = inPct / 100; return x * (1 - rate) / (1 - x * rate) * 100 }
export const P0 = 0.1          // 大气压（MPa）
export const RHO = 1.0e3       // 地下水的密度（kg/m³）
export const CRIT = { T: 31.0, p: 7.38 }
/** 深度 depth（m）处的压强（MPa）、温度（℃）、二氧化碳的状态 */
export function reservoir(depth: number) {
  const p = P0 + RHO * G * depth / 1e6, T = 15 + 0.03 * depth
  return { p, T, super: p > CRIT.p && T > CRIT.T }
}
/** 压强刚到临界压强的深度（m） */
export const critDepth = () => (CRIT.p - P0) * 1e6 / (RHO * G)
/** 园区电厂一年：捕到的（万吨）、再生热（GJ）、占电厂一年燃料热的比例 */
export function captureYear() {
  const got = plantYear('gas') * CAPTURE.rate, heat = got * 1e4 * CAPTURE.heatGJ, fuelHeat = PARK_KWH * perKWh('gas').heat / 1000
  return { got, heat, fuelHeat, share: heat / fuelHeat }
}

// ---------- 第 7 课 园区的碳账 ----------
/** 石灰窑一年分解的石灰石（t） */
export const LIMESTONE_T = 8.64e4
/** 分解 t 吨石灰石放出的二氧化碳（t）：CaCO₃ → CaO + CO₂，100 → 44 */
export const kilnCO2 = (t: number) => t * 44 / 100
export type Share = '0' | '50' | '90'
/** 每捕 1 t 二氧化碳，为了供再生热多排多少 t */
export const EXTRA_PER_T = () => captureNet(1, 1).extra
/**
 * 园区一年的账（万吨二氧化碳）。账本上每一项先按两位小数记下来，净排放是记下来的各项相加（和记账的做法一样）；
 * 要补多少公顷林按没有取整的净值算。
 */
export function ledger(share: number, capture: boolean, forest: boolean) {
  const r2 = (v: number) => round(v, 2)
  const power = r2(plantYear('gas') * (1 - share)), kiln = r2(kilnCO2(LIMESTONE_T) / 1e4)
  const gross = r2(power + kiln)
  const got = capture ? r2(gross * CAPTURE.rate) : 0
  const extra = capture ? r2(got * EXTRA_PER_T()) : 0
  const woods = forest ? r2(parkForest()) : 0
  const net = r2(gross - got + extra - woods)
  // 没有取整的净值：要补的林按它算
  const p0 = plantYear('gas') * (1 - share), k0 = kilnCO2(LIMESTONE_T) / 1e4, g0 = p0 + k0, c0 = capture ? g0 * CAPTURE.rate : 0
  const raw = g0 - c0 + (capture ? c0 * EXTRA_PER_T() : 0) - (forest ? parkForest() : 0)
  return { power, kiln, gross, got, extra, woods, net, raw, needHa: Math.max(0, forestNeeded(raw * 1e4)) }
}

// ---------- 拓展 1 开一公里车 ----------
export const CAR = { litre100: 7, density: 0.74, kWh100: 15 }
/** 每千克汽油（按辛烷 C₈H₁₈）烧完生成多少千克二氧化碳：2C₈H₁₈ + 25O₂ → 16CO₂ + 18H₂O */
export const petrolCO2perKg = () => 16 * 44 / (2 * 114)
export type Grid = 'coal' | 'gas' | 'green'
export const GRID_NAME: Record<Grid, string> = { coal: '燃煤的电', gas: '燃气的电', green: '风电光伏的电' }
/** 每度电排多少千克二氧化碳 */
export const gridKg = (g: Grid) => g === 'green' ? 0 : perKWh(g).co2 / 1000
/** 每公里排多少克二氧化碳 */
export function carPerKm(kind: 'petrol' | 'ev', grid: Grid = 'coal') {
  if (kind === 'petrol') return CAR.litre100 * CAR.density * petrolCO2perKg() * 1000 / 100
  return CAR.kWh100 * gridKg(grid) * 1000 / 100
}

// ---------- 拓展 2 塔上的锯齿 ----------
/** 季节波动（ppm，示意）：两组正弦叠加，5 月前后最高，9、10 月之间最低，高低相差约 6 ppm */
export const seasonal = (t: number) => 2.673 * Math.sin(2 * Math.PI * (t - 0.035)) + 0.802 * Math.sin(4 * Math.PI * (t - 0.325))
/** 大气二氧化碳浓度（ppm，示意）：趋势 + 季节波动。t 以年计，t = 0 是某年 1 月 1 日 */
export const keeling = (t: number) => 420 + 2.4 * t + seasonal(t)
/** 一年里季节波动的最高、最低和它们出现在第几个月（1–12） */
export function swing() {
  let hi = -1e9, lo = 1e9, th = 0, tl = 0
  for (let i = 0; i < 1200; i++) { const t = i / 1200, v = seasonal(t); if (v > hi) { hi = v; th = t } if (v < lo) { lo = v; tl = t } }
  return { range: hi - lo, hiMonth: Math.floor(th * 12) + 1, loMonth: Math.floor(tl * 12) + 1, hiT: th, loT: tl }
}
