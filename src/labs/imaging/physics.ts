// 医学影像实验室的计算核心。画面、读数、任务判定都从这里取数，界面文件里不做计算。
// 取值约定写在规格卡 docs/specs/imaging.md 里：半值层、活度、流速是示意值，剂量是量级。

// ---------- 全实验室共用的“剩一半” ----------
/** 过了 n 个半值层（或半衰期）以后剩下的比例 */
export const half = (n: number) => Math.pow(0.5, n)

// ---------- 第 1 课：一路衰减 ----------
export type Mat = 'soft' | 'bone' | 'lung' | 'air'
export type Tissue = Exclude<Mat, 'air'>
/** 半值层（cm，示意）：挡掉一半要多厚 */
export const HVL: Record<Mat, number> = { soft: 3.5, bone: 1.2, lung: 12, air: Infinity }
export const MAT_NAME: Record<Mat, string> = { soft: '软组织', bone: '骨', lung: '肺', air: '空气' }
export type Path = [Mat, number][]
/** 一条射线依次穿过的 [材料, 厚度 cm]：半值层数之和 */
export const halfLayers = (path: Path) => path.reduce((s, [m, d]) => s + d / HVL[m], 0)
export const transmit = (path: Path) => half(halfLayers(path))
/** 片上的灰度：0 白，1 黑。按 lg T 线性映射 */
const FILM_LO = Math.log10(0.002), FILM_HI = Math.log10(0.2)
export const filmGray = (T: number) => Math.min(1, Math.max(0, (Math.log10(Math.max(T, 1e-9)) - FILM_LO) / (FILM_HI - FILM_LO)))
/** 阶梯模块：每种材料几档厚度（cm） */
export const STEPS: Record<Tissue, number[]> = { soft: [3.5, 7, 14], bone: [1.2, 2.4, 4.8], lung: [12, 24] }
/** 各材料的主要成分和原子序数 */
export const MADE_OF: Record<Tissue, string> = { soft: '主要是水和碳、氢、氧、氮（原子序数 1、6、7、8）', bone: '钙、磷多（原子序数 20、15），又密实', lung: '充满空气，很疏松' }
/** 百分数：正好是 50、25、6.25 这类整的照写，其余 20 以上取整、1 以上留一位、1 以下留两位 */
export const pct = (x: number) => { const p = x * 100; return Math.abs(p * 4 - Math.round(p * 4)) < 1e-6 ? String(Math.round(p * 4) / 4) : p.toFixed(p >= 20 ? 0 : p >= 1 ? 1 : 2) }

// ---------- 第 2 课：一张片子 ----------
export type SpotId = 'A' | 'B' | 'C' | 'D' | 'ball'
export const SPOTS: Record<SpotId, { name: string; path: Path }> = {
  A: { name: '纵隔', path: [['soft', 20]] },
  B: { name: '肺野', path: [['soft', 3], ['lung', 14], ['soft', 3]] },
  C: { name: '肋骨', path: [['soft', 2], ['bone', 1], ['lung', 14], ['soft', 3]] },
  D: { name: '脊柱', path: [['soft', 12], ['bone', 4], ['soft', 4]] },
  ball: { name: '小球', path: [['soft', 2.5], ['lung', 3.5], ['bone', 1.2], ['lung', 10.3], ['soft', 2.5]] },
}
/** 同一种材料合在一起：软组织 6 cm、肺 14 cm */
export const totals = (path: Path) => (['soft', 'lung', 'bone'] as Tissue[]).map(m => [m, path.filter(p => p[0] === m).reduce((s, p) => s + p[1], 0)] as [Tissue, number]).filter(p => p[1] > 0)
/** 小球离前胸壁（cm），器材自定的几个位置 */
export const BALL_DEPTHS = [6, 9, 12]
/** 小球前后挪动，正位那条线上各段的总厚度不变 */
export const ballPath = (depth: number): Path => [['soft', 2.5], ['lung', depth - 2.5], ['bone', 1.2], ['lung', 20 - 2.5 - depth - 1.2], ['soft', 2.5]]

// ---------- 第 3 课：由投影算断层 ----------
export type Grid4 = [number, number, number, number]          // a b / c d
export const BLOCK: Grid4 = [1, 3, 2, 4]
export const IMPOSTOR: Grid4 = [2, 2, 1, 5]
export type Dir = 'rows' | 'cols' | 'diag'
export const project = ([a, b, c, d]: Grid4, dir: Dir): number[] => dir === 'rows' ? [a + b, c + d] : dir === 'cols' ? [a + c, b + d] : [a + d]
/** 两个行和、两个列和、一条主对角线：a + b、a + c、a + d 三个式子加上总和，定出四格 */
export function solve4(rows: number[], cols: number[], diag: number): Grid4 {
  const a = (rows[0] + cols[0] + diag - (rows[0] + rows[1])) / 2
  return [a, rows[0] - a, cols[0] - a, diag - a]
}
export const ctNumber = (hvl: number) => hvl === Infinity ? -1000 : 1000 * (HVL.soft / hvl - 1)
/** 读数取到百位，写“约” */
export const ctText = (m: Mat) => { const v = Math.round(ctNumber(HVL[m]) / 100) * 100; return m === 'soft' ? '0' : `约 ${v > 0 ? '+' : '−'}${Math.abs(v)}` }

/** 体模胸部的一层（cm；u 向右，v 向前胸）：每一点是什么 */
export function sliceMat(u: number, v: number): Mat {
  const ell = (cu: number, cv: number, a: number, b: number) => ((u - cu) / a) ** 2 + ((v - cv) / b) ** 2
  if (ell(0, 0, 17, 10) > 1) return 'air'
  // 椎体、椎弓、棘突、横突
  if (ell(0, -4.3, 2.3, 1.8) < 1) return 'bone'
  const canal = Math.hypot(u, v + 6.9)
  if (canal < 1.75 && canal > 0.95) return 'bone'
  if (Math.abs(u) < 0.42 && v < -8.2 && v > -9.5) return 'bone'
  if (Math.abs(Math.abs(u) * 0.5 + v + 7.6) < 0.42 && Math.abs(u) < 4 && Math.abs(u) > 1.4) return 'bone'
  // 胸骨
  if (ell(0, 8.35, 2.1, 0.62) < 1) return 'bone'
  // 肋骨：斜着穿过这一层，切出来是胸壁里一段段弧
  const ring = Math.sqrt(ell(0, 0, 14.9, 8.55)), th = Math.atan2(v / 8.55, Math.abs(u) / 14.9)
  if (Math.abs(ring - 1) < 0.05) for (const [c, w] of [[-1.12, 0.15], [-0.62, 0.17], [-0.08, 0.15], [0.42, 0.16], [0.92, 0.12]]) if (Math.abs(th - c) < w) return 'bone'
  // 心脏和大血管占掉左肺的一角
  if (ell(2.2, 2.6, 4.6, 3.7) < 1 || ell(-1.4, -1.2, 1.3, 1.3) < 1) return 'soft'
  if (ell(7.7, 0.1, 5.5, 7.2) < 1 && ring < 0.91 || ell(-7.5, 0.1, 5.9, 7.2) < 1 && ring < 0.91) {
    // 肺里的几支血管
    for (const [a, b, r] of [[-5.2, 0.6, 0.5], [-6.6, 2.4, 0.3], [-7.2, -1.8, 0.34], [-9.2, 0.8, 0.22], [8.4, -1.6, 0.36], [9.9, 1.4, 0.24], [6.8, -3.6, 0.3]]) if (Math.hypot(u - a, v - b) < r) return 'soft'
    return 'lung'
  }
  return 'soft'
}
/** 断层图和投影的网格：N×N 格，盖住 SIZE × SIZE cm */
export const N_PIX = 144, SIZE = 38
export const MU = (m: Mat) => 1 / HVL[m]                       // 每厘米多少个半值层
let grid: Float32Array | null = null
export function sliceGrid() {
  if (grid) return grid
  grid = new Float32Array(N_PIX * N_PIX)
  const c = SIZE / N_PIX
  for (let j = 0; j < N_PIX; j++) for (let i = 0; i < N_PIX; i++) {
    let s = 0
    for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) s += MU(sliceMat((i + a) * c - SIZE / 2, SIZE / 2 - (j + b) * c))
    grid[j * N_PIX + i] = s / 4
  }
  return grid
}
/** 从 k 个方向各照一次：每个方向上每条线的总和（半值层数） */
export function sinogram(k: number) {
  const g = sliceGrid(), c = SIZE / N_PIX, out: Float32Array[] = []
  for (let q = 0; q < k; q++) {
    const t = q / k * Math.PI, co = Math.cos(t), si = Math.sin(t), row = new Float32Array(N_PIX)
    for (let b = 0; b < N_PIX; b++) {
      const s = (b + 0.5) * c - SIZE / 2; let sum = 0
      for (let m = 0; m < N_PIX; m++) {
        const r = (m + 0.5) * c - SIZE / 2, u = s * co - r * si, v = s * si + r * co
        const i = Math.floor((u + SIZE / 2) / c), j = Math.floor((SIZE / 2 - v) / c)
        if (i >= 0 && j >= 0 && i < N_PIX && j < N_PIX) sum += g[j * N_PIX + i]
      }
      row[b] = sum * c
    }
    out.push(row)
  }
  return out
}
/** 把每个方向的投影先把边缘提清楚，再沿原路抹回去、叠起来。返回每格每厘米多少个半值层 */
export function backProject(sino: Float32Array[]) {
  const k = sino.length, c = SIZE / N_PIX, out = new Float32Array(N_PIX * N_PIX)
  const h = (n: number) => n === 0 ? 1 / (4 * c * c) : n % 2 ? -1 / (Math.PI * Math.PI * n * n * c * c) : 0
  const ker = Float32Array.from({ length: N_PIX }, (_, n) => h(n))
  sino.forEach((row, q) => {
    const f = new Float32Array(N_PIX), t = q / k * Math.PI, co = Math.cos(t), si = Math.sin(t)
    for (let a = 0; a < N_PIX; a++) { let s = 0; for (let b = 0; b < N_PIX; b++) s += row[b] * ker[Math.abs(a - b)]; f[a] = s * c }
    for (let j = 0; j < N_PIX; j++) for (let i = 0; i < N_PIX; i++) {
      const u = (i + 0.5) * c - SIZE / 2, v = SIZE / 2 - (j + 0.5) * c, p = (u * co + v * si + SIZE / 2) / c - 0.5, b = Math.floor(p), w = p - b
      if (b >= 0 && b < N_PIX - 1) out[j * N_PIX + i] += (f[b] * (1 - w) + f[b + 1] * w) * Math.PI / k
    }
  })
  return out
}
/** 一幅重建图和真实断层差多少（每格差的平均，相对软组织） */
export function reconError(img: Float32Array) { const g = sliceGrid(); let s = 0; for (let i = 0; i < g.length; i++) s += Math.abs(img[i] - g[i]); return s / g.length * HVL.soft }
export const VIEWS = [4, 16, 64]
export const PICKS: { id: Mat; name: string; at: [number, number] }[] = [{ id: 'soft', name: '软组织（按水算）', at: [0.4, 2.8] }, { id: 'lung', name: '肺', at: [-9, -2.6] }, { id: 'bone', name: '骨', at: [0, -4.3] }]
/** 断层图上的灰度：0 黑（空气）到 1 白（骨） */
export const ctGray = (mu: number) => { const x = mu * HVL.soft; return x < 0 ? 0 : x < 1.25 ? x / 1.25 * 0.62 : Math.min(1, 0.62 + (x - 1.25) / 1.6 * 0.38) }

// ---------- 第 4 课：脉冲回声 ----------
export const V_TISSUE = 1540                                   // 软组织里的声速 m/s
export const echoTime = (d: number, v = V_TISSUE) => 2 * d / v // d（m）→ s
export const echoDepth = (t: number, v = V_TISSUE) => v * t / 2
export const wavelength = (v: number, f: number) => v / f
/** 界面两侧的声阻抗（×10⁶ kg/(m²·s)，典型值），只用来算回声强弱 */
export const Z = { air: 0.0004, fat: 1.38, liver: 1.65, fluid: 1.52, bone: 7.8 }
export const reflectFrac = (a: number, b: number) => ((b - a) / (b + a)) ** 2
export interface Echo { depth: number; name: string; frac: number }
/** 探头正下方的四个界面（cm） */
export const ECHOES: Echo[] = [
  { depth: 2, name: '脂肪和肝的交界', frac: reflectFrac(Z.fat, Z.liver) },
  { depth: 5, name: '囊的前壁', frac: reflectFrac(Z.liver, Z.fluid) },
  { depth: 8, name: '囊的后壁', frac: reflectFrac(Z.fluid, Z.liver) },
  { depth: 12, name: '骨面', frac: reflectFrac(Z.liver, Z.bone) },
]
export const echoUs = (cm: number) => echoTime(cm / 100) * 1e6
export const US_LINES = 100, US_DEPTH = 15                      // 一幅图多少条线、最深看到多少 cm
export const frameRate = (depth: number, lines: number, v = V_TISSUE) => 1 / (lines * echoTime(depth, v))
export type Probe = 'convex' | 'linear'
export const PROBES: Record<Probe, { name: string; f: number }> = { convex: { name: '3.5 MHz', f: 3.5e6 }, linear: { name: '7 MHz', f: 7e6 } }
export type BellyMat = 'out' | 'skin' | 'fat' | 'muscle' | 'liver' | 'cyst' | 'bone' | 'vessel' | 'kidney' | 'lumen'
/** 体模腹部的横断面（cm；x 向右，d 是离探头接触点这一层皮肤的深度）。探头正下方的四个界面和 ECHOES 一致 */
export function bellyMat(x: number, d: number): BellyMat {
  const e = (cx: number, cd: number, a: number, b: number) => ((x - cx) / a) ** 2 + ((d - cd) / b) ** 2
  const R = Math.pow(Math.abs(x) / 14.6, 2.3) + Math.pow(Math.abs(d - 9.4) / 9.4, 2.3)
  if (R > 1) return 'out'
  if (R > 0.955) return 'skin'
  // 脊柱：椎体在中间，前缘离皮肤 12 cm
  if (e(0, 13.75, 2.5, 1.75) < 1) return 'bone'
  const canal = Math.hypot(x, d - 16.2)
  if (canal < 1.35 && canal > 0.75) return 'bone'
  if (canal <= 0.75) return 'lumen'
  if (Math.abs(x) < 0.36 && d > 17.2 && d < 18) return 'bone'
  if (Math.abs(d - 15.6 - Math.abs(x) * 0.12) < 0.34 && Math.abs(x) > 1.2 && Math.abs(x) < 4) return 'bone'
  if (e(0, 6.5, 2.25, 1.5) < 1) return 'cyst'
  const inner = Math.pow(Math.abs(x) / 12.5, 2.2) + Math.pow(Math.abs(d - 9.1) / 7.1, 2.2)
  if (inner > 1) return Math.pow(Math.abs(x) / 13.2, 2.2) + Math.pow(Math.abs(d - 9.4) / 8.1, 2.2) > 1 || d < 2 ? 'fat' : 'muscle'
  if (e(1.35, 11.15, 0.62, 0.62) < 1 || e(-1.5, 11.1, 0.72, 0.55) < 1) return 'vessel'
  for (const [a, b, r] of [[-5.2, 6.2, 0.55], [-7.4, 8.6, 0.42], [4.4, 5.2, 0.36], [-4, 9.1, 0.38], [-8.8, 5.6, 0.3], [4.2, 8.8, 0.3]]) if (Math.hypot((x - a) / 1.4, d - b) < r) return 'vessel'
  if (e(6.6, 12.4, 1.7, 2.1) < 1 || e(-7, 12.8, 1.7, 2.1) < 1) return 'kidney'
  if (e(3.6, 13.9, 1.7, 1.9) < 1 || e(-3.7, 13.9, 1.7, 1.9) < 1) return 'muscle'
  // 肝占大部分，左边下缘一段斜线往下是肠腔和脂肪
  if (d < 11.3 - 0.16 * x && x < 6.2 + 0.6 * Math.sin(d)) return 'liver'
  for (const [a, b, r] of [[8.6, 5.4, 1.5], [9.2, 8.9, 1.5], [6.8, 8.3, 0.9]]) { const q = Math.hypot(x - a, d - b); if (q < r * 0.72) return 'lumen'; if (q < r) return 'muscle' }
  return 'fat'
}
const spk = (a: number, b: number) => { let h = (Math.floor(a) * 374761393 + Math.floor(b) * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** 软组织自身的回声强弱（示意） */
const TEX: Record<BellyMat, number> = { out: 0, skin: 0.8, fat: 0.26, muscle: 0.36, liver: 0.46, cyst: 0, bone: 0.2, vessel: 0.04, kidney: 0.3, lumen: 0.5 }
/** 各频率看多深以后变淡（cm，示意） */
export const FADE: Record<Probe, number> = { convex: 24, linear: 9 }
/** 探头第 i 条线（0–1）、深 r cm 处对应断面上哪一点 */
export function beamPoint(p: Probe, i: number, r: number): [number, number] {
  if (p === 'linear') return [(i - 0.5) * 6.4, r]
  const a = (i - 0.5) * 1.12, R = 4.5; return [(R + r) * Math.sin(a), (R + r) * Math.cos(a) - R]
}
/** 一条线上从浅到深每一点的亮度（0–1） */
export function scanLine(p: Probe, i: number, n: number) {
  const out = new Float32Array(n); let prev = bellyMat(...beamPoint(p, i, 0.35)), gain = 1, blocked = 0
  for (let k = 0; k < n; k++) {
    const r = (k + 0.5) / n * US_DEPTH, [x, d] = beamPoint(p, i, r), m = bellyMat(x, Math.max(0.35, d))
    const g = p === 'linear' ? 46 : 26
    const s = 0.45 + 0.75 * spk(x * g * 0.5 + 300, r * g) * (0.6 + 0.8 * spk(x * g * 0.17 + 90, r * g * 0.3))
    let v = TEX[m] * s * gain
    if (m !== prev) { v = Math.max(v, m === 'bone' || prev === 'bone' ? 1 : m === 'cyst' || prev === 'cyst' ? 0.62 : 0.6); if (m === 'bone') blocked = 1 }
    else if (blocked) v *= 0.05
    if (blocked && m !== prev && m !== 'bone') v *= 0.1
    if (m === 'cyst') gain = Math.min(1.55, gain + 0.55 * US_DEPTH / n / 3)   // 液体里减弱得少，后面反而亮
    if (r < 0.35) v = 0.85
    prev = m
    out[k] = Math.min(1, v * Math.exp(-Math.pow(r / FADE[p], 4)))
  }
  return out
}

// ---------- 第 5 课：多普勒 ----------
export const F_DOP = 5e6
const DEG = Math.PI / 180
export const dopplerShift = (f0: number, v: number, deg: number, c = V_TISSUE) => { const k = Math.cos(deg * DEG); return 2 * f0 * v * (Math.abs(k) < 1e-12 ? 0 : k) / c }
export const flowSpeed = (df: number, f0: number, deg: number, c = V_TISSUE) => df * c / (2 * f0 * Math.cos(deg * DEG))
export type Vessel = 'artery' | 'vein'
export const VESSELS: Record<Vessel, { name: string; peak: number; low: number }> = { artery: { name: '动脉', peak: 1.0, low: 0.25 }, vein: { name: '静脉', peak: 0.15, low: 0.15 } }
export const PERIOD = 0.8
export const beatsPerMin = () => 60 / PERIOD
/** 泵的波形：t 秒时的流速（m/s） */
export function flowAt(vs: Vessel, t: number) {
  const { peak, low } = VESSELS[vs]; if (peak === low) return peak
  const p = ((t % PERIOD) + PERIOD) % PERIOD, T0 = 0.12, up = p < T0 ? Math.sin(p / T0 * Math.PI / 2) ** 2 : 0
  const down = p >= T0 ? Math.exp(-(((p - T0) / 0.15) ** 1.6)) + 0.13 * Math.exp(-(((p - 0.42) / 0.06) ** 2)) * (p > 0.3 ? 1 : 0) : 0
  return low + (peak - low) * Math.min(1, up + down)
}

// ---------- 第 6 课：半衰期和排出 ----------
export type Tracer = 'tc' | 'iodine' | 'fluor'
export const A0 = 400                                          // 起始活度 MBq（示意）
export const T_BIO = 24                                        // 生物半排期 h（示意）
export const TRACERS: Record<Tracer, { name: string; T: number; Ttext: string; step: number; stepText: string; organ: string; why: string }> = {
  tc: { name: '锝-99m', T: 6, Ttext: '6.0 小时', step: 6, stepText: '过一个半衰期', organ: '骨', why: '标记的药物跟着骨里的无机盐走，聚在骨架上' },
  iodine: { name: '碘-131', T: 8 * 24, Ttext: '8.0 天', step: 24, stepText: '过 24 小时', organ: '甲状腺', why: '甲状腺细胞主动吸收碘，用来合成甲状腺激素' },
  fluor: { name: '氟-18', T: 110 / 60, Ttext: '110 分钟', step: 6, stepText: '过 6 小时', organ: '脑和心脏', why: '接在葡萄糖类似物上，哪里耗糖多就聚在哪里' },
}
/** 时间和半衰期用同一单位 */
export const remain = (t: number, T: number) => half(t / T)
export const effectiveHalfLife = (Tp: number, Tb: number) => 1 / (1 / Tp + 1 / Tb)
export const activity = (tr: Tracer, hours: number, out = false) => A0 * remain(hours, out ? effectiveHalfLife(TRACERS[tr].T, T_BIO) : TRACERS[tr].T)

// ---------- 第 7 课：剂量 ----------
export const BACKGROUND = 3                                    // 天然本底 mSv/年（约），联合国原子辐射效应科学委员会 2026 年公布；较早的资料写 2.4
export type Exam = 'chest' | 'headct' | 'chestct' | 'us'
/** 成人一次检查的有效剂量：联合国原子辐射效应科学委员会 2020/2021 年报告附件 A 表 B7、B13 的平均值（0.08、1.9、6.4），CT 取整 */
export const EXAMS: { id: Exam; name: string; dose: number; note: string }[] = [
  { id: 'chest', name: '胸片', dose: 0.08, note: 'X 射线' }, { id: 'headct', name: '头部 CT', dose: 2, note: 'X 射线' },
  { id: 'chestct', name: '胸部 CT', dose: 6, note: 'X 射线' }, { id: 'us', name: 'B 超', dose: 0, note: '超声是机械波' },
]
export const bgDays = (mSv: number) => mSv / BACKGROUND * 365
export const bgText = (mSv: number) => { if (mSv === 0) return '没有电离辐射'; const d = bgDays(mSv); return d < 100 ? `约 ${Math.round(d)} 天的本底` : d < 365 ? `约 ${Math.round(d / 365 * 12)} 个月的本底` : `约 ${+(d / 365).toFixed(1)} 年的本底` }
export const RULER: [number, number] = [0.01, 10]
/** 在对数尺上的位置：0 到 1 */
export const rulerAt = (mSv: number) => Math.log10(mSv / RULER[0]) / Math.log10(RULER[1] / RULER[0])
export const DOOR_LAYERS = 2                                   // 铅门按两个半值层算（示意）
export const doseRate = (r: number, nShield = 0) => 100 * (1 / r) ** 2 * half(nShield)
export const E_PHOTON = 60e3, E_ION = 13.6                     // eV
export const energyRatio = (E: number) => E / E_ION

// ---------- 拓展 ----------
/** 一个电子的质量换成能量（MeV） */
export const electronMeV = () => 9.109e-31 * 2.998e8 ** 2 / 1.602e-19 / 1e6
export const B_MRI = 1.5, B_EARTH = 5e-5
export const fieldRatio = () => B_MRI / B_EARTH
export const Z_BA = 56, Z_CA = 20
