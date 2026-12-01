// 新能源和电网实验室的计算核心。画面、读数、任务判定、随堂检测都从这里取数，界面文件里不做计算。
// 物理量一律用国际单位（功率另给 MW、GW 的换算）；场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/renewable.md 里。
export const G = 9.8                // N/kg
export const RHO_W = 1.0e3          // 水的密度 kg/m³
export const KWH = 3.6e6            // 1 kW·h 合多少焦
/** 四舍五入到 n 位小数 */
export const round = (v: number, n = 0) => { const k = 10 ** n; return Math.round(v * k + (v >= 0 ? 1e-9 : -1e-9)) / k }
/** 按位数格式化（保留末尾的 0） */
export const f = (v: number, n = 0) => round(v, n).toFixed(Math.max(0, n))
/** 时刻（小时，可以带小数）写成“6:08” */
export const hm = (t: number) => { const m = Math.round(t * 60), h = Math.floor(m / 60) % 24, mm = m % 60; return `${h}:${String(mm).padStart(2, '0')}` }

// ---------- 第 1 课 一块光伏组件 ----------
export const MODULE = { area: 2.0, u0: 40, i0: 10.5, beta: 0.0035, eff: 0.21 }
/** 一块组件在光照 G（W/m²）、板温 tc（℃）下的输出：光照决定电流，板温决定电压 */
export function moduleOut(Gm: number, tc: number) {
  const light = MODULE.area * Gm
  const I = MODULE.i0 * Gm / 1000
  const U = MODULE.u0 * (1 - MODULE.beta * (tc - 25))
  const P = U * I
  return { light, U, I, P, heat: light - P, eff: light > 0 ? P / light : 0 }
}
/** 第 1 课的地点：高原基地、东部城市屋顶。光照是晴天正对太阳时的值，云飘过来时乘 0.3 */
export const SITES1 = { plateau: { name: '高原基地', G: 1000, tc: 25 }, east: { name: '东部城市屋顶', G: 800, tc: 60 } } as const
export type Site1 = keyof typeof SITES1
export const CLOUD = 0.3
/** 园区要多少块这样的组件凑够 7.0 GW */
export const moduleCount = () => PARK.pv * 1e9 / moduleOut(1000, 25).P

// ---------- 第 2 课 一台风机 ----------
export const AIR = { M: 0.029, R: 8.314 }
/** 空气密度 ρ = pM ÷ RT（p 用 Pa，温度用 ℃，T = t + 273） */
export const airDensity = (p: number, tC: number) => p * AIR.M / (AIR.R * (tC + 273))
export const PLACES2 = { ridge: { name: '高原山脊', p: 70e3, t: 5 }, sea: { name: '海边', p: 101.3e3, t: 15 } } as const
export type Place2 = keyof typeof PLACES2
export const rhoOf = (k: Place2) => airDensity(PLACES2[k].p, PLACES2[k].t)
export const TURBINE = { D: 120, cp: 0.4, rated: 3.0e6, cutIn: 3, cutOut: 25, hub: 90 }
export const sweptArea = () => Math.PI * (TURBINE.D / 2) ** 2
/** 风的功率 ½ρAv³、照公式能拿走的功率、风机实际的电功率（额定封顶，切入以下、切出以上为 0），单位 W */
export function windPower(v: number, rho: number) {
  const wind = 0.5 * rho * sweptArea() * v ** 3
  const formula = TURBINE.cp * wind
  const elec = v < TURBINE.cutIn || v > TURBINE.cutOut ? 0 : Math.min(TURBINE.rated, formula)
  return { wind, formula, elec, capped: formula > TURBINE.rated && v <= TURBINE.cutOut }
}
/** 达到额定功率的风速 */
export const ratedSpeed = (rho: number) => Math.cbrt(TURBINE.rated / (TURBINE.cp * 0.5 * rho * sweptArea()))
/** 每秒穿过风轮的空气（t） */
export const airPerSecond = (v: number, rho: number) => rho * sweptArea() * v / 1000

// ---------- 第 3 课 水电站 ----------
export const HYDRO = { eta: 0.9, H: 120, Hplain: 10, perUnit: 400 }
/** 发电功率（W）：P = ηρgQH */
export const hydroPower = (Q: number, H: number) => HYDRO.eta * RHO_W * G * Q * H
/** 1 m³ 水从 H 落下能发几度，发 1 度要几立方米 */
export const waterPerKWh = (H: number) => { const kwh = HYDRO.eta * RHO_W * G * H / KWH; return { kwh, m3: 1 / kwh } }

// ---------- 第 4 课 一天的出力 ----------
export const PARK = { pv: 7.0, pr: 0.85, wind: 1.95, turbines: 650, hydroUnits: 3 }
/** 太阳正午的北京时间（小时） */
export const solarNoon = (lon: number) => 12 + (120 - lon) * 4 / 60
export const LON = 100, LAT = 36
/** 昼长（h）：cos t₀ = −tanφ tanδ */
export const dayLength = (lat: number, dec: number) => {
  const c = -Math.tan(lat * Math.PI / 180) * Math.tan(dec * Math.PI / 180)
  return 2 * (Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI) / 15
}
export type Season = 'summer' | 'winter'
/** 取到 0.1 h 的昼长和板面正午光照 */
export const SEASON = { summer: { name: '夏至', L: 14.4, peak: 1000 }, winter: { name: '冬至', L: 9.6, peak: 850 } } as const
export const sunrise = (s: Season) => solarNoon(LON) - SEASON[s].L / 2
export const sunset = (s: Season) => solarNoon(LON) + SEASON[s].L / 2
/** 板面光照（W/m²）：日出到日落之间是正弦平方的钟形曲线 */
export function irradiance(t: number, s: Season) {
  const r = sunrise(s), L = SEASON[s].L
  if (t <= r || t >= r + L) return 0
  return SEASON[s].peak * Math.sin(Math.PI * (t - r) / L) ** 2
}
export type Weather = 'clear' | 'cloudy' | 'overcast'
export const WEATHER: Record<Weather, string> = { clear: '晴', cloudy: '多云', overcast: '阴' }
/** 多云天逐小时的遮挡系数（示意）；其余时刻为 1 */
export const CLOUDY: Record<number, number> = { 8: 0.9, 9: 0.6, 10: 0.8, 11: 0.4, 12: 0.7, 13: 0.5, 14: 0.8, 15: 0.6, 16: 0.9 }
/** 天气系数：整点取表里的值，两个整点之间线性过渡（画曲线用） */
export function weatherK(t: number, w: Weather) {
  if (w === 'clear') return 1
  if (w === 'overcast') return 0.2
  const h0 = Math.floor(t), a = CLOUDY[h0] ?? 1, b = CLOUDY[h0 + 1] ?? 1
  return a + (b - a) * (t - h0)
}
/** 光伏电站的出力（GW） */
export const pvFarm = (t: number, s: Season = 'summer', w: Weather = 'clear') => PARK.pv * irradiance(t, s) / 1000 * PARK.pr * weatherK(t, w)
/** 一天里的风速（m/s）：夜里 2 点最大，午后 2 点最小 */
export const windSpeed = (t: number) => 7 + 3 * Math.sin(2 * Math.PI * (t - 20) / 24)
/** 风电场的出力（GW）：650 台都按同一个风速 */
export const windFarm = (t: number) => PARK.turbines * windPower(windSpeed(t), rhoOf('ridge')).elec / 1e9
/** 24 个整点的出力 */
export const hourly = (fn: (t: number) => number) => Array.from({ length: 24 }, (_, h) => fn(h))
/** 一天的电量（GW·h）：每小时一个小矩形加起来；等效满发小时 = 电量 ÷ 装机 */
export const dailyEnergy = (series: number[], cap = 1) => { const E = series.reduce((a, b) => a + b, 0); return { E, hours: E / cap } }

// ---------- 第 5 课 选址 ----------
export type SiteKey = 'A' | 'B' | 'C' | 'D'
export const SITES: Record<SiteKey, { name: string; rad: number; v: number; slope: string; land: string; km: number; ban?: string }> = {
  A: { name: '戈壁滩', rad: 1900, v: 5.0, slope: '平', land: '戈壁（未利用地）', km: 12 },
  B: { name: '山口', rad: 1750, v: 7.0, slope: '陡', land: '草地', km: 25 },
  C: { name: '河谷农田', rad: 1660, v: 4.0, slope: '平', land: '基本农田', km: 5, ban: '基本农田，不占' },
  D: { name: '湖边湿地', rad: 1800, v: 6.0, slope: '平', land: '湿地自然保护区', km: 20, ban: '自然保护区，不建' },
}
/** 年平均风速为 vm 时（瑞利分布），一台风机的年利用小时 */
export function rayleighHours(vm: number) {
  const rho = rhoOf('ridge'), dv = 0.002
  let avg = 0
  for (let v = dv / 2; v < 40; v += dv) {
    const pdf = Math.PI * v / (2 * vm * vm) * Math.exp(-Math.PI * v * v / (4 * vm * vm))
    avg += windPower(v, rho).elec * pdf * dv
  }
  return avg / TURBINE.rated * 8760
}
export type Kind = 'pv' | 'wind'
/** 一块候选地建 1 GW 光伏或风电：年利用小时、一年发多少亿度；不能建的给出原因 */
export function siteYield(k: SiteKey, kind: Kind) {
  const s = SITES[k]
  const hours = kind === 'pv' ? s.rad * PARK.pr : rayleighHours(s.v)
  return { hours, yi: hours * 1e6 / 1e8, ok: !s.ban, why: s.ban ?? '' }
}
/** 对照：东部城市屋顶的年辐射 */
export const EAST_RAD = 1300

// ---------- 第 6 课 对账和储能 ----------
/** 送电计划的系数（乘 4.0 GW），0–23 时 */
export const PLAN = [0.62, 0.58, 0.56, 0.55, 0.55, 0.57, 0.62, 0.70, 0.78, 0.83, 0.86, 0.88, 0.84, 0.82, 0.84, 0.86, 0.88, 0.92, 0.97, 1.00, 1.00, 0.96, 0.86, 0.73]
export const PEAK = 4.0
/** 城市要这条线送的电（GW）：整点取表，之间线性过渡 */
export const loadPlan = (t: number) => { const h = Math.floor(t) % 24, a = PLAN[h], b = PLAN[(h + 1) % 24]; return PEAK * (a + (b - a) * (t - Math.floor(t))) }
export const FLOW_NORMAL = Array(24).fill(800) as number[]
/** 逐小时对账：水电每小时的流量（m³/s），默认都是两台机 800 */
export function balance(hydroQ: number[] = FLOW_NORMAL) {
  const pv = hourly(t => pvFarm(t)), wind = hourly(windFarm), hydro = hydroQ.map(q => hydroPower(q, HYDRO.H) / 1e9)
  const gen = pv.map((p, h) => p + wind[h] + hydro[h]), load = hourly(h => PEAK * PLAN[h])
  const diff = gen.map((g, h) => g - load[h])
  const surplus = diff.reduce((a, d) => a + Math.max(0, d), 0), deficit = diff.reduce((a, d) => a + Math.max(0, -d), 0)
  return { pv, wind, hydro, gen, load, diff, surplus, deficit }
}
export type Store = 'battery' | 'pumped'
export const STORE = { battery: { name: '电池', eff: 0.85 }, pumped: { name: '抽水蓄能', eff: 0.75 }, power: 3.0, cap: 12 }
/** 放电的先后：从 18 点放到半夜，再接着放到第二天早上 9 点 */
const DISCHARGE = [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
/** 储能：从 10 点空着开始充，充满或没得充为止；从 18 点起放，放空或不缺为止；功率不超过 3.0 GW。放出 = 充进 × 来回效率 */
export function storage(kind: Store, diff: number[]) {
  const charge = Array(24).fill(0) as number[], out = Array(24).fill(0) as number[]
  let soc = 0
  for (let h = 10; h < 18; h++) { const c = Math.min(Math.max(0, diff[h]), STORE.power, STORE.cap - soc); charge[h] = c; soc += c }
  let left = soc * STORE[kind].eff
  for (const h of DISCHARGE) { const d = Math.min(Math.max(0, -diff[h]), STORE.power, left); out[h] = d; left -= d }
  const inE = charge.reduce((a, b) => a + b, 0), outE = out.reduce((a, b) => a + b, 0)
  const surplus = diff.reduce((a, d) => a + Math.max(0, d), 0), deficit = diff.reduce((a, d) => a + Math.max(0, -d), 0)
  return { charge, out, inE, outE, lost: inE - outE, curtail: surplus - inE, gap: deficit - outE, unused: left }
}
/** 储能到 t 时刻存着多少（GW·h）：充进的累计减去放出的折回去的 */
export function socAt(charge: number[], out: number[], eff: number, t: number) {
  let s = 0
  const order = [...Array(24).keys()].map(h => (h + 10) % 24)   // 从 10 点算起
  for (const h of order) {
    const k = ((t - 10 + 24) % 24) - ((h - 10 + 24) % 24)
    if (k <= 0) break
    const part = Math.min(1, k)
    s += charge[h] * part - out[h] / eff * part
  }
  return Math.max(0, s)
}
/** 抽水蓄能要抬上去的水（万 m³）：E = mgh */
export const pumpedWater = (E_GWh: number, h = 400) => E_GWh * 1e6 * KWH / (G * h) / RHO_W / 1e4
export const PUMP_H = 400
/** 每只预制舱的容量（MW·h，设定）→ 要多少只 */
export const cabins = (E_GWh: number) => E_GWh * 1e3 / 5

// ---------- 第 7 课 特高压直流 ----------
export const LINE = { P: 4.0e9, L: 1.5e6, S: 5000 }
export const MAT = { al: { name: '铝', rho: 2.9e-8, dens: 2.7e3 }, cu: { name: '铜', rho: 1.7e-8, dens: 8.9e3 } } as const
export type Mat = keyof typeof MAT
export const KV = [500, 800, 1100] as const
/** 线路：每极对地电压 kv（kV），每极截面积 S（mm²）。两极导线串起来的总电阻、电流、损耗、电压降、到达的功率 */
export function lineLoss(kv: number, S = LINE.S, m: Mat = 'al') {
  const R = MAT[m].rho * 2 * LINE.L / (S * 1e-6)
  const U = 2 * kv * 1e3, I = LINE.P / U, loss = I * I * R
  return { R, U, I, loss, frac: loss / LINE.P, drop: I * R, arrive: LINE.P - loss }
}
/** 损耗不超过 frac，每极至少要多少 kV */
export const minVoltage = (frac: number, S = LINE.S) => Math.sqrt(LINE.P * lineLoss(800, S).R / frac) / 2 / 1e3
/** 两极导线的总质量（t） */
export const conductorMass = (S = LINE.S, m: Mat = 'al') => MAT[m].dens * 2 * LINE.L * S * 1e-6 / 1e3
/** 用 ±500 kV 做到 ±800 kV 一样的损耗，导线要粗几倍 */
export const thickRatio = () => lineLoss(500).loss / lineLoss(800).loss
/** 和铝导线电阻一样的铜导线截面积（mm²） */
export const copperSame = () => LINE.S * MAT.cu.rho / MAT.al.rho

// ---------- 拓展 ----------
/** 拓展 1：11–16 时只开一台机，18–23 时开三台机，其余两台；一天的水不变 */
export const SHIFT_Q = Array.from({ length: 24 }, (_, h) => (h >= 11 && h < 17 ? 400 : h >= 18 ? 1200 : 800))
export const hydroShift = () => balance(SHIFT_Q)
/** 一天放的水（万 m³） */
export const dayWater = (Q: number[]) => Q.reduce((a, q) => a + q * 3600, 0) / 1e4
/** 拓展 2：用 E（GW·h）的电解水制氢。每千克氢理论 39.7 kW·h（由燃烧热 285.8 kJ/mol），电解槽效率 0.70 */
export const H2 = { dH: 285.8, eff: 0.7 }
export function hydrogen(E_GWh: number) {
  const ideal = H2.dH * 500 / 3600       // kW·h / kg
  const real = ideal / H2.eff
  const h2 = E_GWh * 1e6 / real / 1000   // t
  return { ideal, real, h2, water: h2 * 9, o2: h2 * 8 }
}
/** 逐小时的量累计到 t 时刻（第 h 小时走过多少算多少） */
export const cumulative = (series: number[], t: number) => series.reduce((a, v, h) => a + v * Math.max(0, Math.min(1, t - h)), 0)
/** 拓展 1：到 t 时刻，水库比平时多存了多少水（万 m³） */
export const storedWater = (t: number, Q: number[] = SHIFT_Q) => cumulative(Q.map(q => (800 - q) * 3600 / 1e4), t)
