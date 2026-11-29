// 电动汽车实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 物理量一律用国际单位（另有说明的除外）；场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/ev.md 里。
export type V3 = [number, number, number]

export const G = 9.8                 // N/kg
/** 法拉第常数：1 mol 电子的电荷量（C/mol） */
export const FARADAY = 9.65e4
/** 锂的摩尔质量（g/mol） */
export const M_LI = 7
/** 1 kW·h 是多少焦 */
export const KWH = 3.6e6

// ---------- 第 1、2 课：一只电芯 ----------
/** 电芯：电动势（V）、内阻（Ω）、容量（A·h）。电动势按不变算 */
export const CELL = { E: 3.7, r: 1.5e-3, Q: 100 } as const
/** 路端电压 U = E − Ir（放电）；充电时电流反过来，U = E + Ir */
export const terminal = (E: number, r: number, I: number) => E - I * r
export const chargeVolt = (E: number, r: number, I: number) => E + I * r
/** 内阻上的发热功率 P = I²r（W） */
export const heatPower = (I: number, r: number) => I * I * r
/** 以电流 I 放电（充电）能持续多少小时：t = Q / I */
export const hoursAt = (Qah: number, I: number) => Qah / I
/** 容量换成电荷量（C）：1 A·h = 3600 C */
export const coulombs = (Qah: number) => Qah * 3600
/** 这些电荷量对应多少摩尔电子（也就是迁移了多少摩尔 Li⁺） */
export const molOf = (C: number) => C / FARADAY
/** 1 mol 电子的电荷量合多少 A·h */
export const AH_PER_MOL = FARADAY / 3600
/** 能量（W·h）≈ 电动势 × 容量 */
export const energyWh = (E: number, Qah: number) => E * Qah
/** 由两组（I, U）求内阻：r = −ΔU / ΔI */
export const slopeR = (a: [number, number], b: [number, number]) => -(b[1] - a[1]) / (b[0] - a[0])

/** 第 1 课的电芯剖面模型：画面里一共多少个锂离子，充满和放完时负极里各留几个 */
export const MODEL = { ions: 24, full: 22, empty: 4 } as const
/** 模型里从充满放到放完，迁移了多少个 Li⁺（导线里就通过多少个电子） */
export const modelMoved = (inAnode: number) => MODEL.full - inAnode

// ---------- 第 3 课：电池包 ----------
/** s 只串联成一串，p 串并联：电动势、容量、内阻、能量（kW·h）、总只数 */
export function pack(s: number, p: number) {
  const E = CELL.E * s, Q = CELL.Q * p, r = CELL.r * s / p
  return { s, p, n: s * p, E, Q, r, kWh: E * Q / 1000 }
}
/** 这辆车的电池包：100 串 2 并 */
export const PACK = pack(100, 2)
/** 第 3 课接的负载（W）：1 小时放完的功率 */
export const LOAD3 = 74e3
/** 输出功率 P 时的电流，按 I = P / E 估算（不计内阻上的电压降） */
export const currentFor = (P: number, E: number) => P / E
/** 连接铜排和电缆：长 4 m（来回）、截面 35 mm² 的铜，R = ρL/S */
export const CABLE = { rho: 1.75e-8, L: 4, S: 35e-6 } as const
export const cableR = () => CABLE.rho * CABLE.L / CABLE.S

// ---------- 第 4 课：电动机 ----------
/** 电动机模型：磁感应强度（T）、线圈在磁场里的边长（m）、两条边的间距（m）、匝数、额定电流（A）、减速比、车轮半径（m） */
export const MOTOR = { B: 0.8, L: 0.15, d: 0.2, N: 50, I: 250, gear: 9.9, wheel: 0.33 } as const
/** 一匝线圈的一条边受到的安培力 F = BIL */
export const sideForce = (I: number) => MOTOR.B * I * MOTOR.L
/** 线圈的转矩 M = N·B·I·L·d（两条边的力组成一对力偶） */
export const torque = (I: number) => MOTOR.N * sideForce(I) * MOTOR.d
/** 经过减速器后车轮上的转矩，和车轮对地面的驱动力 */
export const wheelTorque = (I: number) => torque(I) * MOTOR.gear
export const driveForce = (I: number) => wheelTorque(I) / MOTOR.wheel

// ---------- 第 5 课：功率、牵引力和速度 ----------
/** 整车：质量（kg，含驾驶员）、最大牵引力（N）、最大机械功率（W）、滚动阻力（N）、空气阻力系数 k（f = k v²）、电池到车轮的效率 */
export const CAR = { m: 1800, Fmax: driveForce(MOTOR.I), Pmax: 150e3, roll: 200, k: 0.36, eta: 0.9 } as const
export const kmh = (v: number) => v * 3.6
export const mps = (kmhv: number) => kmhv / 3.6
/** 行驶阻力 f = 滚动阻力 + k v² */
export const drag = (v: number) => CAR.roll + CAR.k * v * v
/** 全力加速时的牵引力：低速受最大转矩限制，高速受最大功率限制 F = P / v */
export const tractionMax = (v: number) => Math.min(CAR.Fmax, CAR.Pmax / Math.max(v, 1e-6))
/** 牵引力从“恒定”变成“P / v”的那个速度 */
export const baseSpeed = () => CAR.Pmax / CAR.Fmax
/** 坡道沿斜面向下的重力分力：坡度按 sinθ 给 */
export const gradeForce = (sin: number) => CAR.m * G * sin
/** 全力加速时的加速度 */
export const accelMax = (v: number, sin = 0) => (tractionMax(v) - drag(v) - gradeForce(sin)) / CAR.m
/** 匀速行驶需要的牵引力和机械功率 */
export const cruiseForce = (v: number, sin = 0) => drag(v) + gradeForce(sin)
export const cruisePower = (v: number, sin = 0) => cruiseForce(v, sin) * v
/** 用最大牵引力低速能爬上的最陡的坡（sinθ） */
export const maxGrade = () => (CAR.Fmax - CAR.roll) / (CAR.m * G)
/** 试验坡道的坡度（sinθ） */
export const SLOPE = 0.1
/** 机械功率 Pm 时电池的输出：P电 = Pm / η = U I，U = E − I r，解出电流和路端电压 */
export function batteryAt(Pm: number) {
  const Pe = Pm / CAR.eta, { E, r } = PACK
  const I = (E - Math.sqrt(Math.max(0, E * E - 4 * r * Pe))) / (2 * r)
  return { Pe, I, U: E - I * r }
}
/** 从静止全力加速：返回每隔 dt 秒的 [时间, 速度, 路程]，到 vEnd（m/s）为止 */
export function launch(vEnd: number, dt = 0.01) {
  const out: [number, number, number][] = [[0, 0, 0]]
  let t = 0, v = 0, s = 0
  while (v < vEnd && t < 120) { const a = accelMax(v); s += v * dt + 0.5 * a * dt * dt; v += a * dt; t += dt; out.push([t, v, s]) }
  return out
}
/** 从静止全力加速到 v（m/s）用的时间（s） */
export const timeTo = (v: number) => { const L = launch(v); return L[L.length - 1][0] }

// ---------- 第 6 课：能量回收 ----------
/** 刹车的减速度（m/s²）、回收到电池里的比例 */
export const REGEN = { a: 3, eta: 0.6 } as const
export const kinetic = (v: number) => 0.5 * CAR.m * v * v
/** 匀减速刹停：时间和距离 */
export const stopTime = (v: number) => v / REGEN.a
export const stopDist = (v: number) => v * v / (2 * REGEN.a)
/** 回收到电池里的电能（J）；刹车片刹停时是 0 */
export const recovered = (v: number) => kinetic(v) * REGEN.eta
/** 这些电能合多少摩尔 Li⁺ 回到负极：W = E q，n = q / F */
export const molBack = (W: number) => W / PACK.E / FARADAY

// ---------- 第 7 课：充电 ----------
/** 充电：两种电流（A）、从多少充到多少、电池包的质量（kg）和比热容（J/(kg·℃)）、起始温度（℃） */
export const CHARGE = { slow: 20, fast: 300, from: 0.2, to: 0.8, mass: 450, c: 1000, T0: 25 } as const
/** 要充进去的电荷量（A·h） */
export const chargeAh = () => PACK.Q * (CHARGE.to - CHARGE.from)
export function charging(I: number) {
  const U = chargeVolt(PACK.E, PACK.r, I), hours = hoursAt(chargeAh(), I), heat = heatPower(I, PACK.r)
  const Q = heat * hours * 3600
  return { I, U, P: U * I, hours, heat, Q, dT: Q / (CHARGE.c * CHARGE.mass), stored: PACK.E * chargeAh() / 1000 }
}

// ---------- 拓展课：续航 ----------
/** 冬天的设定：气温（℃）、暖风的功率（W）、低温下电池能放出的电能占常温的比例 */
export const WINTER = { T: -10, heater: 2000, usable: 0.85 } as const
/** 匀速行驶的百公里电耗（kW·h）：车轮上做的功 f·s 除以效率，冬天再加上暖风 */
export function per100(vKmh: number, winter = false) {
  const v = mps(vKmh), wheel = drag(v) * 1e5 / KWH, hours = 100 / vKmh
  return wheel / CAR.eta + (winter ? WINTER.heater / 1000 * hours : 0)
}
/** 续航（km）= 能用的电能 ÷ 百公里电耗 × 100 */
export const rangeKm = (vKmh: number, winter = false) => PACK.kWh * (winter ? WINTER.usable : 1) / per100(vKmh, winter) * 100

// ---------- 读数的写法 ----------
/** 保留 n 位小数，去掉 −0 */
export const fx = (x: number, n = 0) => { const s = x.toFixed(n); return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s }
