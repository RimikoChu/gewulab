// 气体和热力学定律实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 物理量一律用国际单位（体积在界面上用 L，这里的函数注明了单位）；场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/gas.md 里。

// ---------- 取值约定 ----------
/** 大气压（Pa） */
export const P0 = 1.0e5
/** 水的密度（kg/m³） */
export const RHO = 1.0e3
/** g 取 10 m/s²：每下潜 10 m 压强正好增加 1.0 × 10⁵ Pa */
export const G = 10
/** 摩尔气体常量（J/(mol·K)）、玻尔兹曼常量（J/K） */
export const R = 8.31, K_B = 1.38e-23
/** 氮气的摩尔质量（kg/mol）：算分子速率时空气按氮气算 */
export const M_N2 = 0.028
/** 井水恒温 27 ℃ */
export const T_ROOM = 300

/** 热力学温度（K） */
export const kelvin = (t: number) => t + 273
/** 水深 h（m）处的压强（Pa） */
export const depthPressure = (h: number) => P0 + RHO * G * h
/** 玻意耳定律：温度不变，末态体积 */
export const boyle = (p1: number, V1: number, p2: number) => p1 * V1 / p2
/** 查理定律：体积不变，末态压强 */
export const charles = (p1: number, T1: number, T2: number) => p1 * T2 / T1
/** 盖-吕萨克定律：压强不变，末态体积 */
export const gayLussac = (V1: number, T1: number, T2: number) => V1 * T2 / T1
/** 活塞能自由移动时缸内的压强（Pa）：m 是活塞连同配重的质量（kg），S 是活塞面积（m²） */
export const pistonPressure = (m: number, S: number) => P0 + m * G / S
/** 理想气体状态方程：已知初态三个量和末态的 p、T，求末态体积 */
export const stateEq = (p1: number, V1: number, T1: number, p2: number, T2: number) => p1 * V1 / T1 * T2 / p2
/** 同上，已知末态的 V、T，求末态压强 */
export const stateP = (p1: number, V1: number, T1: number, V2: number, T2: number) => p1 * V1 / T1 * T2 / V2
/** 同上，已知末态的 p、V，求末态温度 */
export const stateT = (p1: number, V1: number, T1: number, p2: number, V2: number) => p2 * V2 / (p1 * V1 / T1)
/**
 * 一瓶气能吸多少分钟：可用的气 (pFull − pLeft)·Vb 折成周围压强下的体积，再除以每分钟吸气量。
 * Vb、rate 的体积单位相同（L、L/min），压强单位相同。
 */
export const airMinutes = (Vb: number, pFull: number, pLeft: number, rate: number, pAround: number) => (pFull - pLeft) * Vb / pAround / rate

// ---------- 分子 ----------
/** 分子数密度（个/m³）：p = nkT */
export const numberDensity = (p: number, T: number) => p / (K_B * T)
/** 最概然速率、方均根速率（m/s） */
export const speeds = (T: number, M = M_N2) => ({ vp: Math.sqrt(2 * R * T / M), vrms: Math.sqrt(3 * R * T / M) })
/** 误差函数（Abramowitz–Stegun 7.1.26，误差小于 1.5 × 10⁻⁷） */
export function erf(x: number) {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a)
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)
  return s * y
}
/** 麦克斯韦速率分布的累积：速率小于 v 的分子占的比例 */
const cdf = (v: number, vp: number) => { const x = v / vp; return erf(x) - 2 / Math.sqrt(Math.PI) * x * Math.exp(-x * x) }
/** 速率落在 [v1, v2) 的分子占的百分比（%） */
export const speedShare = (T: number, M: number, v1: number, v2: number) => { const { vp } = speeds(T, M); return (cdf(v2, vp) - cdf(v1, vp)) * 100 }
/** 速率分布直方图：每 100 m/s 一格，从 0 起共 n 格（%） */
export const histogram = (T: number, n = 10, M = M_N2) => Array.from({ length: n }, (_, i) => speedShare(T, M, i * 100, (i + 1) * 100))
/** 速率超过 v 的分子占的百分比（%） */
export const shareAbove = (T: number, v: number, M = M_N2) => (1 - cdf(v, speeds(T, M).vp)) * 100
/** 麦克斯韦速率分布的概率密度（每 1 m/s，画轮廓线用） */
export const speedDensity = (T: number, v: number, M = M_N2) => { const { vp } = speeds(T, M), x = v / vp; return 4 / Math.sqrt(Math.PI) * x * x * Math.exp(-x * x) / vp }
/** 分子的平均平动动能（J） */
export const meanKinetic = (T: number) => 1.5 * K_B * T
/** 第 5 课减压舱的三种状态：分子数是起初的几倍、温度 */
export const CHAMBER = { p: 1.0e5, T: 300, hot: 330 }
/** 每秒撞到舱壁上的次数是起初的几倍：跟分子数密度和平均速率（√T）成正比 */
export const hitRate = (k: number, T: number) => k * Math.sqrt(T / CHAMBER.T)
/** 舱里的压强（Pa）：分子数是起初的 k 倍、温度 T（p 跟 nT 成正比） */
export const chamberPressure = (k: number, T: number) => CHAMBER.p * k * T / CHAMBER.T

// ---------- 第 1 课：训练井里的气缸 ----------
/** 透明气缸：水面装 6.0 L，最大 8.0 L；可以停在 0、10、20、30 m */
export const L1 = { V0: 6.0, Vmax: 8.0, stops: [0, 10, 20, 30] as const, refillAt: 30 }
/** 气缸里一份气（p × V，单位 Pa·L）在深度 h 处的体积（L），顶到头时就是 8.0 L */
export const cylVolume = (pV: number, h: number) => Math.min(L1.Vmax, pV / depthPressure(h))
/** 同一份气如果放到深度 h，不受气缸限制时的体积（L） */
export const freeVolume = (pV: number, h: number) => pV / depthPressure(h)

// ---------- 第 2 课：恒温水槽里的气瓶 ----------
/** 12 L 钢瓶，27 ℃ 时 15.0 MPa */
export const L2 = { V: 12, p27: 15.0e6, temps: [7, 27, 47, 67] as const }
/** 水温 t（℃）时瓶内的压强（Pa） */
export const bottlePressure = (t: number) => charles(L2.p27, kelvin(27), kelvin(t))

// ---------- 第 3 课：校验气缸 ----------
/** 内截面积 100 cm²；活塞连同配重 20 kg；27 ℃ 时活塞高 30.0 cm */
export const L3 = { S: 0.01, m: 20, h27: 0.3, temps: [27, 47, 67, 87] as const }
/** 缸内压强（Pa） */
export const L3P = pistonPressure(L3.m, L3.S)
/** 水温 t（℃）时活塞的高度（m） */
export const pistonHeight = (t: number) => gayLussac(L3.h27, kelvin(27), kelvin(t))
/** 水温 t（℃）时的体积（L） */
export const benchVolume = (t: number) => L3.S * pistonHeight(t) * 1000
/** 从 27 ℃ 加热到 87 ℃，气体顶着活塞做的功（J） */
export const benchWork = () => L3P * (benchVolume(87) - benchVolume(27)) / 1000

// ---------- 第 4 课：充一瓶气 ----------
/** 吸进 2400 L、1.0 × 10⁵ Pa、300 K 的空气，压进 12 L 的气瓶；刚充完 57 ℃ */
export const L4 = { V1: 2400, p1: P0, T1: 300, Vb: 12, Thot: kelvin(57), pLeft: 5.0e6, rate: 20 }
/** pV/T（J/K）：体积换成 m³ */
export const pvt = (p: number, VL: number, T: number) => p * VL / 1000 / T
/** 充进气瓶以后、温度 T 时瓶内的压强（Pa） */
export const tankPressure = (T: number) => stateP(L4.p1, L4.V1, L4.T1, L4.Vb, T)
/** 用摄氏度错算的冷却后压强（Pa） */
export const wrongCelsius = () => tankPressure(L4.Thot) * 27 / 57
/** 可用的气折成 1.0 × 10⁵ Pa 下的体积（L） */
export const usableAir = () => (tankPressure(L4.T1) - L4.pLeft) * L4.Vb / P0
/** 在深度 h 处能吸多少分钟 */
export const diveMinutes = (h: number) => airMinutes(L4.Vb, tankPressure(L4.T1), L4.pLeft, L4.rate, depthPressure(h))

// ---------- 第 6 课：试验气缸 ----------
/** 起始状态：2.4 L、1.0 × 10⁵ Pa、300 K */
export const CYL = { p: 1.0e5, V: 2.4, T: 300 }
/** 温度每变 1 K 内能变多少（J/K）：空气按双原子分子，ΔU = (5/2)(pV/T)ΔT。V 用 L */
export const heatCap = (p: number, VL: number, T: number) => 2.5 * p * VL / 1000 / T
/** 热力学第一定律：内能的变化 */
export const firstLaw = (Q: number, W: number) => Q + W
/** 绝热过程（Q = 0）：外界做功 W（可负），末态温度、体积（L）、压强。TV^0.4 不变（γ = 1.4） */
export function adiabatic(p: number, VL: number, T: number, W: number) {
  const T2 = T + W / heatCap(p, VL, T), V2 = VL * Math.pow(T / T2, 1 / 0.4)
  return { T: T2, V: V2, p: p * VL / T * T2 / V2 }
}
/** 等温过程从 V 到 V2，外界做的功（J）。V 用 L */
export const isothermalWork = (p: number, VL: number, V2: number) => p * VL / 1000 * Math.log(VL / V2)

export type ProcKey = 'fast' | 'slow' | 'lock' | 'pull'
export interface Proc { W: number; Q: number; dU: number; T: number; V: number; p: number }
/** 第 6 课的四个过程：快速压缩做功 300 J、缓慢压缩到同样的体积、锁住加热 200 J、快速拉出对外做功 100 J */
export function process(k: ProcKey): Proc {
  const { p, V, T } = CYL, C = heatCap(p, V, T)
  if (k === 'fast') { const e = adiabatic(p, V, T, 300); return { W: 300, Q: 0, dU: firstLaw(0, 300), ...e } }
  if (k === 'pull') { const e = adiabatic(p, V, T, -100); return { W: -100, Q: 0, dU: firstLaw(0, -100), ...e } }
  if (k === 'slow') { const V2 = adiabatic(p, V, T, 300).V, W = isothermalWork(p, V, V2); return { W, Q: -W, dU: firstLaw(-W, W), T, V: V2, p: p * V / V2 } }
  const T2 = T + 200 / C
  return { W: 0, Q: 200, dU: firstLaw(200, 0), T: T2, V, p: charles(p, T, T2) }
}
/** 过程进行到 s（0–1）时的状态：画过程线和动画用 */
export function processAt(k: ProcKey, s: number) {
  const { p, V, T } = CYL, end = process(k)
  if (k === 'lock') { const t = T + (end.T - T) * s; return { T: t, V, p: charles(p, T, t), W: 0, Q: end.Q * s } }
  if (k === 'slow') { const v = V + (end.V - V) * s; return { T, V: v, p: p * V / v, W: isothermalWork(p, V, v), Q: -isothermalWork(p, V, v) } }
  const e = adiabatic(p, V, T, end.W * s); return { ...e, W: end.W * s, Q: 0 }
}

// ---------- 第 7 课：一个简化的循环 ----------
export type Corner = 'A' | 'B' | 'C' | 'D'
/** 四个状态：A → 等容加热 → B → 等压膨胀 → C → 等容冷却 → D → 等压压缩 → A */
export const CORNERS: Record<Corner, { p: number; V: number }> = { A: { p: 1.0e5, V: 2.4 }, B: { p: 2.0e5, V: 2.4 }, C: { p: 2.0e5, V: 4.8 }, D: { p: 1.0e5, V: 4.8 } }
/** 状态的温度（K）：由 A 点和状态方程得出 */
export const cornerT = (c: Corner) => stateT(CYL.p, CYL.V, CYL.T, CORNERS[c].p, CORNERS[c].V)
export interface Leg { from: Corner; to: Corner; Q: number; W: number; dU: number }
/** 循环四段各自的 Q、W（外界对气体）、ΔU，净功、吸热、放热、效率 */
export function cycle() {
  const C = heatCap(CYL.p, CYL.V, CYL.T), order: Corner[] = ['A', 'B', 'C', 'D', 'A']
  const legs: Leg[] = order.slice(0, 4).map((a, i) => {
    const b = order[i + 1], dU = C * (cornerT(b) - cornerT(a)), W = 0 - CORNERS[a].p * (CORNERS[b].V - CORNERS[a].V) / 1000 + 0
    return { from: a, to: b, Q: dU - W, W, dU }
  })
  const Q1 = legs.filter(l => l.Q > 0).reduce((s, l) => s + l.Q, 0), Q2 = -legs.filter(l => l.Q < 0).reduce((s, l) => s + l.Q, 0)
  const net = -legs.reduce((s, l) => s + l.W, 0)
  return { legs, Q1, Q2, net, eff: net / Q1, area: (CORNERS.B.p - CORNERS.A.p) * (CORNERS.D.V - CORNERS.A.V) / 1000 }
}

// ---------- 拓展 ----------
/** 提升袋里的气体体积为 V（L）时受到的浮力（N） */
export const liftBuoyancy = (VL: number) => RHO * G * VL / 1000
/** 提升袋：在 20 m 深充 10 L */
export const BAG = { V: 10, h: 20 }
/** 提升袋升到深度 h 时的体积（L）：不放气时按玻意耳定律胀大；边升边放气时保持 10 L */
export const bagVolume = (h: number, vent: boolean) => vent ? BAG.V : boyle(depthPressure(BAG.h), BAG.V, depthPressure(h))
/** 冷水机：压缩机做功 100 J，从冷水里搬走 300 J（设定值），排到空气里的热量 */
export const CHILL = { W: 100, Qc: 300 }
export const chillerOut = () => CHILL.Qc + CHILL.W
