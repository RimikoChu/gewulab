// 闭合电路实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 物理量一律用国际单位；场景单位 1 = 1 m。取值约定写在规格卡 docs/specs/emf.md 里。
export type V3 = [number, number, number]

/** 一只电源：电动势 E（V）、内阻 r（Ω） */
export interface Cell { E: number; r: number }
/** 旧电池、新电池、新电池组（四只新电池串联）、第 4 课的待测电池、拓展里的坏电池 */
export const OLD: Cell = { E: 12.0, r: 0.5 }
export const NEW: Cell = { E: 12.0, r: 0.1 }
export const UNKNOWN: Cell = { E: 12.6, r: 0.8 }
export const BAD: Cell = { E: 12.0, r: 1.7 }

/** 小数位数固定的数（数字表那样显示） */
export const fx = (v: number, d = 0) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d)

// ---------- 闭合电路的欧姆定律 ----------
/** 电流 I = E/(R + r) */
export const current = (E: number, r: number, R: number) => E / (R + r)
/** 路端电压 U = E − Ir */
export const terminal = (E: number, r: number, I: number) => E - I * r
/** 内电压 U内 = Ir */
export const innerDrop = (r: number, I: number) => I * r
/** 短路电流 I短 = E/r */
export const shortCurrent = (E: number, r: number) => E / r

/** t 秒里的能量账：电荷量 q、非静电力做的功 W、外电路得到的电能、内阻上的发热 */
export function chargeWork(E: number, U: number, I: number, t: number) {
  const q = I * t
  return { q, W: E * q, out: U * q, heat: (E - U) * q }
}

/**
 * 沿回路走一圈各点的电势（以电源负极为 0）：负极 → 电源内部升高 E → 内阻上降 Ir → 正极 → 导线 → 负载上降 IR → 导线 → 回到负极。
 * 返回各段末端的电势，升降图就照这几个数画。
 */
export function potentialLoop(E: number, r: number, R: number) {
  const I = current(E, r, R), Ui = I * r, U = I * R
  return { I, rise: E, inner: Ui, outer: U, pts: [0, E, E - Ui, E - Ui, 0, 0] }
}

/** 最小二乘画直线 U = E − Ir：返回纵轴截距 E 和斜率的绝对值 r */
export function fitLine(points: [number, number][]) {
  const n = points.length
  const sx = points.reduce((s, p) => s + p[0], 0), sy = points.reduce((s, p) => s + p[1], 0)
  const sxx = points.reduce((s, p) => s + p[0] * p[0], 0), sxy = points.reduce((s, p) => s + p[0] * p[1], 0)
  const k = (n * sxy - sx * sy) / (n * sxx - sx * sx), b = (sy - k * sx) / n
  return { E: b, r: -k }
}
/** 纵轴从 U0 画起时，图线和横轴（U = U0 那条线）的交点：I = (E − U0)/r。U0 = 0 时才是短路电流 */
export const axisIntercept = (E: number, r: number, U0: number) => (E - U0) / r

// ---------- 功率和效率 ----------
/** 输出功率 P出 = E²R/(R + r)² */
export const outputPower = (E: number, r: number, R: number) => (E * E * R) / ((R + r) * (R + r))
/** 电源的效率 η = R/(R + r) */
export const efficiency = (r: number, R: number) => R / (R + r)
/** 最大输出功率 E²/(4r)，在 R = r 时 */
export const maxPower = (E: number, r: number) => (E * E) / (4 * r)
/** 一档外电阻的全部读数：电流、路端电压、输出功率、电池总功率、内阻发热、效率 */
export function powerRow(c: Cell, R: number) {
  const I = current(c.E, c.r, R)
  return { R, I, U: terminal(c.E, c.r, I), P: outputPower(c.E, c.r, R), total: c.E * I, heat: I * I * c.r, eta: efficiency(c.r, R) }
}

// ---------- 电动机 ----------
/** 电动机接在电池组上，电流 I 时的各项功率 */
export function motor(E: number, r: number, Rm: number, I: number) {
  const U = terminal(E, r, I), Pin = U * I, Pcoil = I * I * Rm
  return { I, U, total: E * I, inner: I * I * r, Pin, Pcoil, Pmech: Pin - Pcoil, ratio: U / I }
}
/** 卡住不转时电动机是纯电阻：I = E/(r + Rm) */
export const stallCurrent = (E: number, r: number, Rm: number) => E / (r + Rm)

// ---------- 欧姆表 ----------
/** 指针偏转占满偏的比例 I/Ig = R内/(R内 + Rx) */
export const ohmDeflect = (Rin: number, Rx: number) => Rin / (Rin + Rx)
/** 表盘上偏转比例 frac 处标的阻值 Rx = R内(1/frac − 1) */
export const ohmScale = (frac: number, Rin: number) => Rin * (1 / frac - 1)

// ---------- 电池组、并联、导线 ----------
/** 串联电池组：电动势相加、内阻相加 */
export const pack = (cells: Cell[]): Cell => ({ E: cells.reduce((s, c) => s + c.E, 0), r: cells.reduce((s, c) => s + c.r, 0) })
/** 两只电阻并联的总电阻 */
export const parallel = (R1: number, R2: number) => (R1 * R2) / (R1 + R2)
/** 导线的电阻 R = ρl/S */
export const wireR = (rho: number, l: number, S: number) => (rho * l) / S

/** 新电池组 48.0 V、0.40 Ω */
export const PACK4 = pack([NEW, NEW, NEW, NEW])

// ---------- 第 1 课 ----------
export const SOURCES = {
  lead: { name: '铅酸电池', E: OLD.E },
  d: { name: '1 号干电池', E: 1.5 },
  aaa: { name: '7 号干电池', E: 1.5 },
} as const
export type SourceKey = keyof typeof SOURCES
/** 负载盒里的电阻（Ω）和能量账的时间（s） */
export const LOAD1 = 5.5, T1 = 10

// ---------- 第 2 课 ----------
export const R2 = [23.5, 11.5, 5.5, 5.75] as const
export type R2Key = '23.5' | '11.5' | '5.5' | '5.75'
export const row2 = (R: number) => { const L = potentialLoop(OLD.E, OLD.r, R); return { R, I: L.I, U: L.outer, Ui: L.inner, sum: L.outer + L.inner } }

// ---------- 第 3 课 ----------
export const I3 = [0, 0.5, 1, 2, 4, 8] as const

// ---------- 第 4 课 ----------
export const I4 = [0.4, 0.8, 1.2, 1.6, 2.0, 2.4] as const
/** 纵轴原来从 10.0 V 画起 */
export const U0_4 = 10
/** 滑动变阻器的全长电阻（Ω）：滑片在一端时接入全部 */
export const RHEO = 40
/** 第 4 课第 k 组：电流、路端电压、这时变阻器接入的电阻 */
export const row4 = (I: number) => ({ I, U: terminal(UNKNOWN.E, UNKNOWN.r, I), R: UNKNOWN.E / I - UNKNOWN.r })
/** 第 4 课在直线上取第 1 组和第 6 组算斜率：ΔI、ΔU */
export const delta4 = () => { const a = row4(I4[0]), b = row4(I4[5]); return { dI: b.I - a.I, dU: a.U - b.U } }
/** 滑片位置（0 在左端，接入全部电阻）和接入电阻的换算 */
export const rheoPos = (R: number) => 1 - R / RHEO
export const rheoR = (pos: number) => RHEO * (1 - pos)
/** 滑片接入电阻 R 时的读数（拖滑片时用） */
export const at4 = (R: number) => { const I = current(UNKNOWN.E, UNKNOWN.r, R); return { I, U: terminal(UNKNOWN.E, UNKNOWN.r, I), R } }

// ---------- 第 5 课 ----------
export const R5 = [5.5, 2.0, 1.0, 0.5, 0.25, 0.1] as const

// ---------- 第 6 课 ----------
/** 轮毂电动机线圈电阻（Ω）；空转、正常负载的电流（A，由滚筒的阻力决定） */
export const MOTOR = { Rm: 0.6, idle: 1, normal: 5 }
export type Mode6 = 'idle' | 'normal' | 'stall'
export const MODES6: Record<Mode6, string> = { idle: '空转', normal: '正常负载', stall: '刹死' }
export const motorAt = (m: Mode6) => motor(PACK4.E, PACK4.r, MOTOR.Rm, m === 'idle' ? MOTOR.idle : m === 'normal' ? MOTOR.normal : stallCurrent(PACK4.E, PACK4.r, MOTOR.Rm))

// ---------- 第 7 课 ----------
/** 欧姆挡内部电池（V），各倍率调零后表的内阻（Ω）；待测电阻 A、B */
export const OHMMETER = { cell: 1.5, Rin: { x1: 15, x10: 150 } }
export const PARTS7 = { pack: { name: '电池组' }, A: { name: '电阻 A', R: 150 }, B: { name: '电阻 B', R: 15 } } as const
export type Part7 = keyof typeof PARTS7
export type Range7 = 'v50' | 'x10' | 'x1'
/** 直流电压 50 V 挡：满偏 50 V */
export const V_FULL = 50
/** 量一样东西时指针偏转的比例；欧姆挡量电池组不算（会提示） */
export function deflect7(range: Range7, part: Part7) {
  if (range === 'v50') return part === 'pack' ? PACK4.E / V_FULL : 0
  if (part === 'pack') return 0
  return ohmDeflect(OHMMETER.Rin[range], PARTS7[part].R)
}
/** 指针偏转 frac 时表上读出的数：电压挡是伏特数；欧姆挡是刻度上的数和乘上倍率后的阻值 */
export function reading7(range: Range7, frac: number) {
  if (range === 'v50') return { volts: frac * V_FULL, dial: 0, ohms: 0 }
  const dial = ohmScale(frac, OHMMETER.Rin.x1)
  return { volts: 0, dial, ohms: dial * MULT7[range] }
}
/** 欧姆挡的倍率 */
export const MULT7 = { x1: 1, x10: 10 } as const
/** 指针在欧姆刻度上指的数（刻度按 ×1 挡标，中间是 15） */
export const dial7 = (frac: number) => ohmScale(frac, OHMMETER.Rin.x1)

// ---------- 拓展课 ----------
/** 拓展 1：电池组带的电流（A） */
export const X1_I = 5
export function packWith(bad: boolean) {
  const cells = [NEW, NEW, NEW, bad ? BAD : NEW], p = pack(cells)
  return { U: terminal(p.E, p.r, X1_I), each: cells.map(c => terminal(c.E, c.r, X1_I)) }
}
/** 拓展 2：车灯电阻（Ω） */
export const LAMP = 96
export function lampWith(start: boolean) {
  const R = start ? parallel(LAMP, MOTOR.Rm) : LAMP, I = current(PACK4.E, PACK4.r, R), U = terminal(PACK4.E, PACK4.r, I)
  return { I, U, P: (U * U) / LAMP }
}
/** 拓展 3：铜的电阻率（Ω·m）、导线长度（m）、电流（A）、两种截面积（mm²） */
export const RHO_CU = 1.7e-8, WIRE_L = 2, WIRE_I = 20
export function wireWith(mm2: number) {
  const R = wireR(RHO_CU, WIRE_L, mm2 * 1e-6)
  return { R, U: WIRE_I * R, P: WIRE_I * WIRE_I * R }
}
