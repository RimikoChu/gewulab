// 沿着剖面排开的十四个地段：每段怎么造地形。每段交出三张图（每个格点四个数）：
//   H 四种状态的高度，画面按权重把它们加起来，地形就能从一种状态变到另一种；
//   S 到河边的距离（负数在河里），前三个跟着 H 的前三种状态走，第四个是牛轭湖；
//   M 地面的成分：树林、农田、沙砾（或冰），最后一个是这里的河面高度。
// 一个单位多大，各段不一样（近景放大），垂直方向都放大过，见规格卡“大场景的布局”。
import { FOLD_A, FOLD_L, PLANE, SLIP, DIP, faultThrow } from './physics'
import { N, NX, NZ, XS, ZS, along, blur, clamp, erode, fbm, mix, near, noise, river, sm, smax, smin, type P3, type River } from './geo'

export type Kind = 'all' | 'vol' | 'fold' | 'fault' | 'v1' | 'v2' | 'v3' | 'bend' | 'fan' | 'delta' | 'pass' | 'desert' | 'ice' | 'karst'
export const ORDER: Kind[] = ['ice', 'fold', 'fault', 'vol', 'v1', 'fan', 'pass', 'v2', 'v3', 'bend', 'delta', 'desert', 'karst', 'all']
/** 各段原点的 x 坐标 */
export const OX = Object.fromEntries(ORDER.map((k, i) => [k, i * 600])) as Record<Kind, number>
export interface Data { H: Float32Array; S: Float32Array; M: Float32Array }
/** 每段固定不变的性质：岩层画法、海面、雪线（画面高度）、干旱程度；cut 是挖掉一个角，露出第二个剖面：切到哪里、往后挖多深、坑底多高 */
export const TRAIT: Record<Kind, { rock: number; sea?: number; snow?: number; dry?: number; cut?: [number, number, number] }> = {
  all: { rock: 1, sea: 0, snow: 13.5, dry: 0.1 }, vol: { rock: 2, sea: 0, dry: 0.25 }, fold: { rock: 3, dry: 0.4, cut: [27, 30, -11] }, fault: { rock: 4, snow: 60, dry: 0.05, cut: [-36, 24, -21.5] },
  v1: { rock: 5, dry: 0.1 }, v2: { rock: 6 }, v3: { rock: 6 }, bend: { rock: 6 }, fan: { rock: 7, snow: 17, dry: 0.6 }, delta: { rock: 8, sea: 0 },
  pass: { rock: 5, snow: 24, dry: 0.15 }, desert: { rock: 9, dry: 1 }, ice: { rock: 10, snow: 9, dry: 0.3 }, karst: { rock: 11 },
}
const FAR = 99

// ---------- 各段的尺寸，画器材和标签时也要用 ----------
/** 褶皱：1 km 画成 12 个单位；背斜轴在 −12，向斜轴在 12；y = 0 是剥平以后的地面 */
export const FOLD = { u: 12 / 1000, x0: -12, skew: 0.22 }
export const foldY = (level: number) => (level - PLANE) * FOLD.u
export const foldX = (km: number) => FOLD.x0 + km * 1000 * FOLD.u
const FLEN = FOLD_L * FOLD.u, FAMP = FOLD_A * FOLD.u
/** 断层：1 km 画成 14 个单位；两条断层之间原来宽 30 */
const FT = faultThrow(SLIP, DIP)
export const FAULT = { u: 14 / 1000, half: 15, down: FT.down * 14 / 1000, apart: FT.apart * 14 / 1000, fill: 1.5 }
/** 峡谷：1 m 画成 0.05；大坝在 z = −13 */
export const GORGE = { w: 10, d: 20, dam: -13, pool: -5.5 }
export const MID = { w: 56, d: 7.5 }, LOW = { w: 104, d: 3 }
export const VOL = { x: -10, top: 15 }
/** 冲积扇：扇顶的位置和高度；1 m 画成 0.2 */
export const FAN = { x: -13, z: -36, y: 7.4, m: 0.2 }
export const DELTA = { x: 2, z: -30, r: [17, 25, 21] }
export const PASS = { x: 2, z0: -4, z1: -40, y: 18 }

// ---------- 河 ----------
const R = {
  v1: river([[6, -420, -12], [2, -120, -17], [-7, -80, -18.2], [5, -56, -18.8], [-4, -36, -19.2], [3, -18, -19.6], [0, 0, -20], [0, 6, -20]]),
  v2: river([[10, -420, 0], [-6, -130, -3], [12, -92, -6], [-12, -66, -6.4], [13, -42, -6.8], [-9, -20, -7.1], [4, 0, -7.3], [6, 6, -7.3]], 10),
  v3: river([[30, -420, 0], [-20, -140, -1.6], [24, -100, -2], [-26, -70, -2.2], [26, -42, -2.4], [-14, -18, -2.6], [4, 0, -2.75], [8, 6, -2.8]], 10),
  fan: river([[-320, -14, 0], [-90, -11, 0], [-60, -7, 0], [-34, -9.5, 0], [-8, -5.5, 0], [16, -8.5, 0], [42, -5, 0], [70, -9, 0], [320, -12, 0]], 10),
  trib: river([[-34, -150, 14], [-30, -108, 12], [-16, -84, 10.8], [-21, -66, 9.6], [-12, -50, 8.4], [FAN.x, FAN.z, FAN.y]], 10),
  bend0: river([[-320, -30, 0], [-80, -20, 0], [-52, -28, 0], [-28, -13, 0], [-11, -12, 0], [-5.4, -22, 0], [-12, -33, 0], [-17, -46, 0], [-8, -58, 0], [8, -58, 0], [17, -46, 0], [12, -33, 0], [5.4, -22, 0], [11, -12, 0], [28, -14, 0], [52, -27, 0], [80, -20, 0], [320, -30, 0]], 12),
  bend1: river([[-320, -30, 0], [-80, -20, 0], [-52, -29, 0], [-29, -12, 0], [-9, -10.5, 0], [-2.7, -22, 0], [-12, -34, 0], [-19, -47, 0], [-9, -61, 0], [9, -61, 0], [19, -47, 0], [12, -34, 0], [2.7, -22, 0], [9, -10.5, 0], [29, -13, 0], [52, -28, 0], [80, -20, 0], [320, -30, 0]], 12),
  bend2: river([[-320, -30, 0], [-80, -20, 0], [-52, -29, 0], [-29, -13, 0], [-12, -15, 0], [0, -19.5, 0], [12, -15, 0], [29, -13, 0], [52, -28, 0], [80, -20, 0], [320, -30, 0]], 12),
  ox: river([[-9, -30, 0], [-14.5, -37, 0], [-19, -47, 0], [-9, -61, 0], [9, -61, 0], [19, -47, 0], [14.5, -37, 0], [9, -30, 0]], 12),
  fault: river([[-6, -420, -8], [8, -130, -10], [-4, -92, -10.3], [6, -62, -10.5], [-3, -34, -10.7], [4, -14, -10.9], [2, 4, -11]], 10),
  canyon: river([[-320, -60, -1.5], [-96, -56, -2.2], [-72, -46, -3.4], [-56, -48, -5], [-42, -38, -7], [-31, -37, -9], [-22, -33, -10.3], [-10, -31, -10.6], [-2, -32, -10.8]], 10),
  ice: river([[0, -420, 8], [-4, -160, 5], [5, -100, 3], [-3, -62, 1.8], [3, -32, 1], [0, -12, 0.4], [-1, 4, 0]], 10),
  karst: river([[-320, -44, 4], [-90, -30, 4], [-54, -40, 4], [-30, -26, 4], [-4, -34, 4], [20, -22, 4], [46, -34, 4], [90, -24, 4], [320, -40, 4]], 10),
}
export const RIVERS = R
const q = { d: 0, y: 0, t: 0, side: 1 }
const q2 = { d: 0, y: 0, t: 0, side: 1 }

const blank = (): Data => ({ H: new Float32Array(N * 4), S: new Float32Array(N * 4).fill(FAR), M: new Float32Array(N * 4) })
/** 逐格点做一件事，每几行让一次 */
function* each(f: (c: number, x: number, z: number) => void): Generator<void, void> { for (let j = 0; j < NZ; j++) { const z = ZS[j]; for (let i = 0; i < NX; i++) f(j * NX + i, XS[i], z); if (j % 12 === 11) yield } }
const put = (a: Float32Array, c: number, v: number[]) => { for (let k = 0; k < v.length; k++) a[c * 4 + k] = v[k] }
/** 一片山：给出哪里是山（0–1），抬起来再让流水切开，最高处归一到 1 */
function* mountains(mask: (x: number, z: number) => number, o: { steps?: number; diff?: number; k?: number; talus?: number; fixed?: (x: number, z: number) => number | null; seed?: number } = {}): Generator<void, Float32Array> {
  const h = new Float32Array(N), up = new Float32Array(N), fixed = new Uint8Array(N), s = o.seed ?? 0
  yield* each((c, x, z) => {
    const m = mask(x, z), f = o.fixed?.(x, z) ?? null
    up[c] = m * 0.5 * (1 + 0.5 * fbm(x * 0.05 + s, z * 0.05, 3))
    h[c] = m * (3 + 3.5 * fbm(x * 0.05 + s, z * 0.05 + 5, 4) + 0.3 * noise(x * 1.7, z * 1.7 + s))
    if (m < 0.015) { fixed[c] = 1; h[c] = 0 }
    if (f !== null) { fixed[c] = 1; h[c] = f }
  })
  yield* erode(h, { up, fixed, k: o.k ?? 0.16, steps: o.steps ?? 34, talus: o.talus ?? 1.5, diff: o.diff ?? 0.1 })
  return h
}
const peak = (h: Float32Array, x0 = -70, x1 = 70, z0 = -110) => { let m = 1e-6; for (let j = 0; j < NZ && ZS[j] > z0; j++) for (let i = 0; i < NX; i++) if (XS[i] > x0 && XS[i] < x1) m = Math.max(m, h[j * NX + i]); return m }

/** 整条河（第 1 课）：西边的山、中间的平原、东边的海。状态：原来的地面、山的大轮廓（高 1）、切开以后的山（高 1）、铺在下游的泥沙 */
export const ALL_RIVER = river([[-30, -52, 0.4], [-18, -45, 0.4], [-9, -42, 0.4], [2, -34, 0.4], [14, -39, 0.35], [26, -31, 0.3], [36, -34, 0.2], [46, -32, 0.1]], 10)
const ALL_BR = [river([[34, -34, 0.1], [44, -31, 0.1], [56, -24, 0.1], [66, -18, 0.1]]), river([[38, -33, 0.1], [50, -33, 0.1], [64, -34, 0.1]]), river([[37, -33, 0.1], [47, -38, 0.1], [56, -46, 0.1], [62, -52, 0.1]])]
export const ALL_COAST = (z: number) => 40 + 5 * noise(z * 0.06 + 3, 1) + 1.5 * noise(z * 0.25, 7)
function* genAll(): Generator<void, Data> {
  const d = blank(), mask = (x: number, z: number) => sm(0, 1, (-9 - x + 11 * fbm(x * 0.035, z * 0.045 + 3, 3) - 5 * sm(-60, -30, z) * sm(0, -40, z)) / 36)
  const E = yield* mountains(mask, { steps: 60, k: 0.3, talus: 1.0, seed: 11, diff: 0.4 })
  const pk = peak(E, -64, 0, -80), G = yield* blur(E, 16, 3), gk = peak(G, -64, 0, -80)
  yield* each((c, x, z) => {
    const coast = ALL_COAST(z), land = coast - x, e = E[c] / pk, g = G[c] / gk * 0.82 * sm(0, 0.12, mask(x, z))
    const base = land > 0 ? Math.min(1.1, 0.12 + land * 0.018) + 0.1 * fbm(x * 0.15, z * 0.15, 3) * sm(2, 10, land) : Math.max(-6, land * 0.16) + 0.2 * fbm(x * 0.1, z * 0.1, 3) - 0.1
    const dx = x - 38, dz = z + 33, a = Math.atan2(dz, dx), r = Math.hypot(dx, dz) / (1 + 0.16 * Math.cos(a * 5 + 0.6) + 0.06 * noise(a * 7, 2)), lobe = sm(27, 21, r) * sm(-6, 6, dx)
    const plain = (1 - sm(0.02, 0.25, mask(x, z))) * sm(-2, 20, land) * (0.35 + 0.65 * Math.exp(-Math.abs(dz) / 26)) * 1.2
    near(ALL_RIVER, x, z, q)
    let s0 = q.d - mix(0.28, 0.75, q.t), s1 = s0
    for (const b of ALL_BR) { near(b, x, z, q2); s1 = Math.min(s1, q2.d - 0.5) }
    const add = Math.max(plain, lobe > 0 ? (0.42 - Math.min(base, 0.42)) * lobe : 0)
    put(d.H, c, [base, g, e, add]); put(d.S, c, [s0, s1, s1, FAR])
    const hill = mask(x, z)
    put(d.M, c, [sm(0.02, 0.1, hill) * (0.75 + 0.5 * fbm(x * 0.12, z * 0.12, 3)) + sm(0.25, 0.45, fbm(x * 0.07 + 8, z * 0.07, 3)) * 0.6, (1 - sm(0.02, 0.1, hill)) * sm(1, 5, land), lobe * sm(17, 24, r) + sm(1.2, 0.2, land) * sm(-1, 0, land) * (1 - sm(0, 0.3, lobe)), q.y])
  })
  return d
}

/** 火山（第 2 课）：火山锥、西边的熔岩台地、东边正在堆积的海湾 */
function* genVol(): Generator<void, Data> {
  const d = blank(), { x: vx, top } = VOL
  const back = yield* mountains((x, z) => sm(-46, -95, z + 14 * fbm(x * 0.03, 1, 3)) * (1 - sm(0, 40, x + z * 0.1)), { steps: 24, seed: 31 }); const pk = peak(back, -120, 60, -200)
  yield* each((c, x, z) => {
    const r = Math.hypot(x - vx, z) + 0.8 * fbm(x * 0.2, z * 0.2, 3), a = Math.atan2(z, x - vx), coast = 25 + 4 * noise(z * 0.07, 4) - sm(-30, -90, z) * -40, land = coast - x
    let cone = top * 1.12 * Math.pow(clamp(1 - r / 25), 1.75)
    cone *= 1 - 0.16 * sm(2, 10, r) * (1 - Math.abs(noise(a * 6.5, r * 0.06 + 2)) * 2) * sm(26, 14, r)
    const crater = top - 1.9 + 1.6 * sm(0.4, 2.2, r); if (r < 4) cone = smin(cone, crater, 0.5)
    const plateau = 3.4 * sm(-31, -37, x + 4 * fbm(z * 0.08, x * 0.05, 3)) * sm(-75, -60, z)
    const base = land > 0 ? 0.25 + Math.min(2, land * 0.05) + 0.35 * fbm(x * 0.12, z * 0.12, 4) * sm(1, 9, land) : Math.max(-5.5, land * 0.42)
    const h = smax(smax(base, cone + (land > 0 ? 0.2 : -9), 0.8), plateau + 0.2 * fbm(x * 0.3, z * 0.3, 3) - (plateau < 0.05 ? 3 : 0), 0.3) + back[c] / pk * 13
    put(d.H, c, [h, 0, 0, 0])
    put(d.M, c, [sm(25, 20, r) * sm(6.5, 3.5, cone) * 0.9 + (r > 22 ? 0.45 + 1.2 * fbm(x * 0.1, z * 0.1, 3) : 0), 0, sm(1.4, 0.1, land) * sm(-3, 0, land), -50])
  })
  return d
}

/** 褶皱（第 3 课）。状态：平铺、弯起来、剥平、背斜成谷向斜成山 */
export const foldCos = (x: number, z: number) => Math.cos(2 * Math.PI * (x - FOLD.x0 + z * FOLD.skew + 1.6 * fbm(z * 0.02 + 5, 3, 2) * sm(0, -20, z)) / FLEN)
function* genFold(): Generator<void, Data> {
  const d = blank(), top = foldY(1000)
  const E = yield* mountains((x, z) => 0.25 + 0.75 * sm(-0.4, 0.9, foldCos(x, z)), { steps: 22, k: 0.16, talus: 1.2, seed: 5, diff: 0.25 }), pk = peak(E)
  yield* each((c, x, z) => {
    const k = foldCos(x, z), flat = top + 0.5 * fbm(x * 0.06, z * 0.06, 4), n = fbm(x * 0.22, z * 0.22, 4)
    const bent = top + FAMP * k + (E[c] / pk - 0.6) * 3.4 + 0.2 * n - 1.5 * sm(0.75, 0, Math.abs(k)) * Math.abs(noise(z * 0.16 + 3, Math.round(x / 24) * 7)) * sm(0, -3, z) + (0.9 * fbm(x * 0.1, z * 0.1, 4))
    const plane = 0.16 * fbm(x * 0.12, z * 0.12, 3)
    // 倒过来：背斜的顶被掏成谷，向斜的槽留下来；硬的岩层（2、4 层）在坡上留下一道坎
    const s = (PLANE - FOLD_A * k) / 200, ledge = 0.55 * Math.exp(-(((s - 1.5) / 0.28) ** 2)) + 0.75 * Math.exp(-(((s - 3.5) / 0.3) ** 2))
    const inv = -6.6 * sm(-0.35, 0.95, k) + 0.1 + ledge + 0.45 * n * sm(0.95, 0.3, k)
    const ax = (x - FOLD.x0 + z * FOLD.skew), axis = Math.abs(ax - FLEN * Math.round(ax / FLEN) + 1.2 * noise(z * 0.12, 3))
    put(d.H, c, [flat, bent, plane, inv]); put(d.S, c, [FAR, FAR, FAR, FAR])
    put(d.M, c, [0.1 + 1.1 * fbm(x * 0.09, z * 0.09, 3), sm(-0.12, 0.1, fbm(x * 0.05 + 9, z * 0.05, 3)), 0, axis])
  })
  return d
}

/** 断层（第 4 课）。状态：没断的高地、断开以后 */
function* genFault(): Generator<void, Data> {
  const d = blank(), F = FAULT, floor = -F.down + F.fill, edge = F.half + F.apart
  const h = new Float32Array(N), up = new Float32Array(N), fixed = new Uint8Array(N)
  const wob = (z: number) => 1.6 * noise(z * 0.05, 2) * sm(0, -14, z)
  yield* each((c, x, z) => {
    const a = Math.abs(x) - edge - wob(z); near(R.canyon, x, z, q)
    up[c] = a > 0 ? 0.13 * sm(0, 8, a) : 0
    h[c] = a > 0 ? 0.4 + 0.6 * fbm(x * 0.09, z * 0.09, 4) : floor + Math.max(0, (a + 7) * 0.14)
    if (a <= -0.2) fixed[c] = 1
    if (q.d < 0.6) { fixed[c] = 1; h[c] = Math.min(h[c], q.y) }
  })
  yield* erode(h, { up, fixed, k: 0.05, steps: 22, talus: 1.75, diff: 0.06 })
  yield* each((c, x, z) => {
    near(R.canyon, x, z, q2); near(R.fault, x, z, q)
    const a = Math.abs(x) - edge - wob(z); let b = h[c]
    const s = Math.min(q.d - 0.75, q2.d - 0.45)
    if (a < 0) { b = Math.min(b, floor + 1.2) + 0.1 * fbm(x * 0.2, z * 0.2, 3); b = mix(q.y, b, sm(0.2, 2.2, q.d - 0.6)) }
    // 没断的时候是一片平缓的高地
    put(d.H, c, [0.3 + 0.8 * fbm(x * 0.05, z * 0.05, 4), b, 0, 0]); put(d.S, c, [FAR, s, FAR, FAR])
    put(d.M, c, [0.62 + 1.1 * fbm(x * 0.1, z * 0.1, 3), a < -4 ? sm(1.5, 3, s) : 0, a < 0 ? sm(1.6, 0.2, s) * 0.8 : 0, q.y])
  })
  return d
}

/** 三段河谷的横剖面（第 5 课）：河朝镜头流过来，切开的那一面就是河谷的横剖面 */
function* genValley(kind: 'v1' | 'v2' | 'v3'): Generator<void, Data> {
  const d = blank(), rv = R[kind]
  const tall = kind === 'v1' ? 5.5 : kind === 'v2' ? 5 : 1.6, w = kind === 'v1' ? GORGE.w : kind === 'v2' ? MID.w : LOW.w
  const wide = (z: number) => 1 + 0.16 * noise(z * 0.07, 8) * sm(0, -15, z)
  const E = yield* mountains((x, z) => { const cx = kind === 'v1' ? along(rv, 1 + z / 420).x * 0 : 0; return 0.2 + 0.8 * sm(w / 2, w / 2 + 40, Math.abs(x - cx)) * (0.6 + 0.4 * sm(0, -40, z)) }, { steps: 24, k: 0.09, talus: 1.1, seed: kind === 'v1' ? 3 : kind === 'v2' ? 14 : 23, fixed: kind === 'v1' ? (x, z) => near(rv, x, z, q).d < 5 ? 0 : null : undefined })
  const pk = peak(E)
  yield* each((c, x, z) => {
    near(rv, x, z, q); const e = E[c] / pk, n = fbm(x * 0.3, z * 0.3, 4)
    let h: number, s: number, farm = 0, sand = 0, forest = 0.45 + 1.1 * fbm(x * 0.09, z * 0.09, 3)
    if (kind === 'v1') {
      // V 形：从河边一路斜上去，岩层软硬不同，坡上有几道坎
      const half = GORGE.w / 2 * (1 + 0.35 * noise(q.t * 60, q.side * 3) * sm(0, -12, z)), u = Math.max(0, q.d - 0.55) / (half - 0.55)
      const rim = e * tall + 0.25 * n * sm(0.8, 2, u)
      h = smin(q.y + (0 - q.y) * (u * 0.94 + 0.04 * Math.sin(u * 15) * sm(0, 0.2, u)) + 0.5 * n * sm(0.05, 0.4, u) * sm(0, -3, z), rim, 1.1); s = q.d - 0.62
      if (h < -1) forest *= 0.75
    } else {
      const D = kind === 'v2' ? MID.d : LOW.d, hw = w / 2 * wide(z), side = kind === 'v2' ? 9 : 10, rw = kind === 'v2' ? 1.6 : 3.4
      const floor = -D + (kind === 'v2' ? 0.75 : 0.5) + 0.12 * fbm(x * 0.12, z * 0.12, 3), wall = sm(hw - side, hw, Math.abs(x))
      h = mix(floor, 0.1, wall) + e * tall * sm(hw - 2, hw + 14, Math.abs(x)) + 0.12 * n * wall
      s = q.d - rw; h = mix(Math.min(h, q.y), h, sm(0, 1.6, s + 0.3)); farm = (1 - sm(0.02, 0.2, wall)) * sm(1.2, 3, s); sand = sm(2.6, 0.4, s) * (q.side > 0 === noise(q.t * 9, 4) > 0 ? 1 : 0.35)
      if (wall < 0.05) forest = Math.max(0, forest - 0.6)
    }
    put(d.H, c, [h, 0, 0, 0]); put(d.S, c, [s, FAR, FAR, FAR]); put(d.M, c, [forest, farm, sand, q.y])
  })
  return d
}

/** 曲流（第 5 课）。状态：现在、曲流颈只剩一线、冲开以后；S 的第四个是牛轭湖 */
export const BEND_W = 1.75
function* genBend(): Generator<void, Data> {
  const d = blank(), paths = [R.bend0, R.bend1, R.bend2]
  yield* each((c, x, z) => {
    const rel = 0.5 + 0.22 * fbm(x * 0.07, z * 0.07, 4) + 4 * sm(-95, -150, z) * (1 + fbm(x * 0.03, z * 0.03, 3)), H: number[] = [], S: number[] = []
    let sand = 0
    paths.forEach((p, k) => {
      near(p, x, z, q); const s = q.d - BEND_W; S.push(s)
      // 凸岸是缓缓伸进水里的沙滩，凹岸是直立的陡坎
      const e = 0.016, a = along(p, q.t - e), b = along(p, q.t + e), turn = a.dx * b.dz - a.dz * b.dx, inner = sm(0.02, 0.6, -turn * q.side * 1.3)
      H.push(mix(0, rel, sm(0, mix(0.5, 4.5, inner), s)))
      if (k === 0) sand = inner * sm(4.2, 1.5, s)
    })
    near(R.ox, x, z, q2); const o = q2.d - BEND_W * 0.92 * Math.sqrt(sm(0, 0.12, q2.t) * sm(1, 0.88, q2.t))
    H[2] = Math.min(H[2], mix(-0.02, rel, sm(0, 1.2, o)))
    put(d.H, c, [...H, 0]); put(d.S, c, [...S, o])
    const s = Math.min(...S)
    put(d.M, c, [sm(0.18, 0.4, fbm(x * 0.07 + 4, z * 0.07, 3)) * 0.9 + sm(-95, -120, z) * 0.6, sm(2, 4.5, s), sand, 0])
  })
  return d
}

/** 冲积扇、河漫滩、阶地（第 6、7 课）：山在北面，一条支流从谷口出来，山前铺开一把扇子，大河从前面横着流过 */
export const fanFront = (x: number) => FAN.z - 1.5 + 9 * fbm(x * 0.05 + 2, 6, 3) - 6 * sm(14, 34, Math.abs(x - FAN.x))
function* genFan(): Generator<void, Data> {
  const d = blank(), tr = R.trib
  const E = yield* mountains((x, z) => sm(0, -16, z - fanFront(x)), { steps: 64, k: 0.24, talus: 1.75, seed: 41, diff: 0.1, fixed: (x, z) => { near(tr, x, z, q); return q.d < 0.6 && z < FAN.z ? q.y * 0.42 : null } })
  const pk = peak(E, -60, 60, -100)
  yield* each((c, x, z) => {
    near(tr, x, z, q2); near(R.fan, x, z, q)
    const fr = fanFront(x), hb = E[c] / pk * 23, st = hb / 2.6, ledge = (Math.floor(st) + sm(0.25, 0.75, st - Math.floor(st))) * 2.6, hill = (mix(hb, ledge, 0.45 * sm(-0.2, 0.4, fbm(x * 0.06 + 4, z * 0.06, 3) + 0.15)) + 0.5 * fbm(x * 0.5, z * 0.5, 3)) * sm(0, -4, z - fr), rx = x - FAN.x, rz = z - FAN.z, r = Math.hypot(rx, rz), a = Math.atan2(rx, rz)
    // 扇子：从扇顶往四周慢慢低下去，表面有放射状的浅沟
    const cone = FAN.y - 0.26 * r + 0.0022 * r * r + 0.1 * noise(a * 9, r * 0.05) * sm(2, 8, r)
    const flood = 0.4 + 0.1 * fbm(x * 0.15, z * 0.15, 3)
    const bank = -14.5 + 1.6 * noise(x * 0.09, 5), t1 = sm(0.4, -0.8, z - bank), bank2 = -26 + 2 * noise(x * 0.07, 9), t2 = sm(0.5, -1, z - bank2), right = sm(8, 13, x + 1.5 * noise(z * 0.2, 3)) + sm(-40, -46, x)
    let h = flood + right * (t1 * 1.6 + t2 * 1.6) + 0.5 * sm(-24, -40, z)
    h = smax(h, r < 46 ? cone : -5, 0.5)
    // 山里的峡谷：谷底留一条窄窄的平地，村子放得下
    const g = Math.max(0, q2.d - 4.9), gul = 1.3 * Math.abs(noise(q2.t * 46, q2.side * 3 + 2)), mtn = smin(Math.max(hill + 1.6, (q2.y + 6 + 7 * fbm(x * 0.09, z * 0.09, 4) - gul * 2) * sm(28, 9, q2.d)), q2.y + 0.6 * sm(0.5, 1.1, q2.d) + g * (1.9 - gul * 0.7) + 0.1 * g * g, 1)
    h = mix(h, Math.max(h * (z - fr > -2 ? 1 : 0), mtn), sm(1, -5, z - fr))
    const s = Math.min(q.d - 2.0, z < FAN.z + 1 ? q2.d - 0.5 : FAR); h = mix(s < 2 && q.d < 4 ? 0 : h, h, sm(-0.2, 1.1, s)); if (z < FAN.z && q2.d < 1) h = mix(q2.y, h, sm(0.35, 0.9, q2.d))
    // 扇面上几条分开的浅水道
    let br = FAR; for (const b of [-0.75, -0.28, 0.16, 0.62]) { const bb = b + 0.1 * noise(r * 0.12, b * 9); br = Math.min(br, Math.abs(a - bb) * r - mix(0.34, 0.1, r / 30)) }
    const onFan = sm(0.1, 0.4, cone - 0.5) * sm(-1, 2, z - fr) * (r < 46 ? 1 : 0), rim = sm(15, 22, r) * sm(38, 30, r) * onFan
    put(d.H, c, [h, 0, 0, 0]); put(d.S, c, [Math.min(s, onFan > 0.3 && r > 1 ? br : FAR), FAR, FAR, FAR])
    const inMt = sm(1, -5, z - fr)
    put(d.M, c, [inMt * (0.25 + 0.9 * fbm(x * 0.1, z * 0.1, 3)) + rim * 0.5 * sm(0, 0.3, fbm(x * 0.2, z * 0.2, 3)), (1 - inMt) * sm(2.2, 4, q.d) * Math.max(rim, 1 - onFan), onFan * sm(26, 3, r) + sm(1.4, 0.1, q.d - 2) * 0.7, mix(mix(q2.y, -20, sm(5, 9, q2.d)), z > FAN.z ? 0 : -20, sm(FAN.z - 1.5, FAN.z + 1.5, z))])
  })
  return d
}

/** 三角洲（第 6 课）。状态：现在、再长 100 年、修水库以后退回一些 */
export const deltaR = (a: number, k: number) => DELTA.r[k] * (1 + (k === 2 ? 0.1 : 0.17) * Math.cos(a * 5 + 0.4) + 0.05 * noise(a * 6 + k, 3))
function* genDelta(): Generator<void, Data> {
  const d = blank(), D = DELTA, stem = river([[-320, -40, 0.15], [-80, -26, 0.15], [-54, -37, 0.15], [-32, -25, 0.12], [-14, -33, 0.1], [D.x, D.z, 0.08]], 10)
  const arms = [-0.98, -0.42, 0.13, 0.72, 1.2].map((a, i) => { const p: P3[] = []; for (let r = 0; r <= 32; r += 4) { const b = a + 0.16 * noise(r * 0.16, i * 5) * sm(0, 8, r); p.push([D.x + r * Math.cos(b), D.z + r * Math.sin(b), 0.05]) } return river(p, 4) })
  yield* each((c, x, z) => {
    const coast = 2 + 4 * noise(z * 0.05 + 9, 4) + 1.2 * noise(z * 0.2, 3), land = coast - x, dx = x - D.x, dz = z - D.z, a = Math.atan2(dz, dx), r = Math.hypot(dx, dz)
    const base = land > 0 ? Math.min(0.9, 0.15 + land * 0.02) : Math.max(-5, land * 0.14 - 0.1), n = 0.07 * fbm(x * 0.3, z * 0.3, 3), fringe = 0.12 * noise(x * 0.5, z * 0.5)
    const H = [0, 1, 2].map(k => { const e = deltaR(a, k) - r; return Math.max(base, dx > -8 ? (e > 0 ? Math.min(0.5, 0.06 + e * 0.07) : Math.max(-5, e * 0.45 + 0.04)) + fringe * sm(-1, 1, e) * sm(4, 0, e) : -9) + n })
    near(stem, x, z, q); const s0 = q.d - 1.15
    const S = [0, 1, 2].map(k => { let s = s0; arms.forEach((p, i) => { near(p, x, z, q2); s = Math.min(s, q2.d - (k === 2 && i % 2 ? 0.2 : 0.55) * mix(1, 0.75, q2.t)) }); return s })
    const sMin = Math.min(...S), onDelta = dx > 0 ? sm(0, 2, deltaR(a, 1) - r) : 0
    put(d.H, c, [...H.map(h => mix(Math.min(h, 0.02), h, sm(-0.1, 0.8, sMin))), 0]); put(d.S, c, [...S, FAR])
    put(d.M, c, [0.15 + sm(0.1, 0.35, fbm(x * 0.12, z * 0.12, 3)) * 0.7, sm(1, 2.6, sMin) * sm(0, 5, land) , Math.max(sm(0.9, 0.1, Math.abs(land)) * (onDelta > 0.5 ? 0 : 1), onDelta * 0.35), 0])
  })
  return d
}

/** 山口（第 7 课）：一面山坡，从河谷升到两座山峰之间的山口 */
export const passX = (z: number) => { const leg = 6, u = (PASS.z0 - z) / leg, k = Math.floor(u), f = u - k, t = f * f * (3 - 2 * f), s = k % 2 ? 1 - t : t; return PASS.x + (s * 2 - 1) * 7.2 }
export const passY = (z: number) => PASS.y * clamp((PASS.z0 - z) / (PASS.z0 - PASS.z1))
function* genPass(): Generator<void, Data> {
  const d = blank(), h = new Float32Array(N), P = PASS
  const corr = (x: number, z: number) => sm(17 + 3 * noise(z * 0.1, 3), 10, Math.abs(x - P.x))
  const E = yield* mountains((x, z) => sm(-3, -22, z + 4 * fbm(x * 0.06, 2, 3)) * (0.25 + 0.75 * sm(4, 24, Math.abs(x - P.x))) * mix(1, 0.55, sm(-60, -100, z)), { steps: 60, k: 0.2, talus: 1.4, seed: 72, diff: 0.35 }), pk = peak(E, -50, 50, -70)
  yield* each((c, x, z) => {
    const m = E[c] / pk * 34, ramp = passY(z) - 0.3 * Math.max(0, P.z1 - z) * sm(-70, -44, z), k = corr(x, z) * sm(-64, -44, z)
    h[c] = mix(Math.max(m, ramp * sm(26, 12, Math.abs(x - P.x)) * sm(-90, -44, z)), ramp, k)
  })
  const rv = river([[-320, 2, 0], [-60, -1.2, 0], [-30, -2.2, 0], [0, -0.6, 0], [30, -2, 0], [60, -1, 0], [320, 2, 0]], 8)
  yield* each((c, x, z) => {
    near(rv, x, z, q); let v = h[c] + 0.35
    // 盘山路：沿“之”字在坡上切出平台
    const inC = z < P.z0 && z > P.z1 && Math.abs(x - P.x) < 12
    if (inC) v += 0.5 * fbm(x * 0.16, z * 0.16, 4)
    const s = q.d - 0.9; v = mix(0, v, sm(-0.1, 1, s))
    put(d.H, c, [v, 0, 0, 0]); put(d.S, c, [s, FAR, FAR, FAR])
    put(d.M, c, [(0.36 + 1.3 * fbm(x * 0.12, z * 0.12, 3)) * (1 - 0.12 * corr(x, z)), z > P.z0 + 1 ? 0.8 : 0, 0, 0])
  })
  return d
}

/** 沙丘（拓展 1）。状态：西风吹出来的、东风吹出来的 */
const DUNES: [number, number, number][] = [[-3, -16, 1.5], [26, -27, 1.15], [-34, -30, 1.25], [8, -46, 1.35], [44, -52, 1.1], [-20, -60, 1.2], [-58, -54, 1.4], [32, -76, 1.5], [64, -30, 1.2], [-10, -88, 1.3], [-66, -16, 1], [70, -80, 1.3]]
export const DUNE = { x: -3, z: -16, s: 1.5 }
/** 新月形沙丘：u 顺风，v 横着；迎风坡缓，背风坡陡，两个角伸向下风 */
function dune(u: number, v: number) {
  const W = 10, g = 1 - (v / W) ** 2; if (g <= 0) return 0
  const H = 4.2 * Math.pow(g, 0.6), toe = -13 * Math.sqrt(g), brink = 1 + 7.5 * (v / W) ** 2, t = (u - toe) / (brink - toe)
  if (t <= 0) return 0
  return t < 1 ? H * t * t * (2.1 - 1.1 * t) : Math.max(0, H - (u - brink) * 0.72)
}
function* genDesert(): Generator<void, Data> {
  const d = blank()
  yield* each((c, x, z) => {
    const base = 0.5 * fbm(x * 0.03, z * 0.03, 3) + 9 * sm(-120, -230, z) * (0.6 + fbm(x * 0.012, z * 0.012, 3)); let a = 0, b = 0
    for (const [dx, dz, s] of DUNES) { const w = 0.6 * noise(x * 0.12, z * 0.12); a = smax(a, s * dune((x - dx) / s + w, (z - dz) / s), 0.25); b = smax(b, s * dune(-(x - dx) / s + w, (z - dz) / s), 0.25) }
    for (let k = 0; k < 2; k++) if (z < -90) { const f = 2.2 * Math.max(0, fbm(x * 0.05, z * 0.09, 3) + 0.25); a += f * sm(-90, -110, z) / 2; b += f * sm(-90, -110, z) / 2 }
    put(d.H, c, [base + a, base + b, 0, 0]); put(d.M, c, [0, 0, 1, -50])
  })
  return d
}

/** 冰川（拓展 2）。状态：流水切出的 V 形谷、冰川充满山谷、冰川退去后的 U 形谷 */
function* genIce(): Generator<void, Data> {
  const d = blank(), rv = R.ice
  const E = yield* mountains((x, z) => 0.1 + 0.9 * sm(4, 34, near(rv, x, z, q).d + 3 * noise(x * 0.06, z * 0.06)), { steps: 34, k: 0.085, talus: 1.9, seed: 55, fixed: (x, z) => near(rv, x, z, q).d < 2 ? 0 : null })
  const pk = peak(E, -50, 50, -90)
  yield* each((c, x, z) => {
    near(rv, x, z, q); const m = q.y + 4 + E[c] / pk * 25, n = fbm(x * 0.25, z * 0.25, 4), D = q.d
    const v = smin(m, q.y + Math.max(0, D - 0.6) * 1.15 + 0.5 * n * sm(0.5, 3, D), 1.5)
    const uw = 11 + 1.2 * noise(q.t * 30, q.side * 4), U = smin(m, q.y + 0.25 + 0.12 * n + 15 * Math.pow(D / uw, 4.2), 1.2)
    // 冰面：中间稍鼓，到前沿收下来；前沿外面没有冰
    const top = q.y + 8.2 * Math.sqrt(sm(-6, -26, z)) - 0.02 * D * D + 0.22 * Math.sin((z + D * D * 0.03) * 1.1) * sm(-14, -24, z) * sm(10, 4, D), G = z < -6 ? Math.max(v * 0 + U, top) : U
    const mor = 1.7 * Math.exp(-(((z + 7 - D * D * 0.035) / 1.5) ** 2)) * sm(uw, uw - 3, D) * (1 + 0.5 * n) * sm(0.6, 2.2, D) + 1.1 * Math.exp(-(((D - uw * 0.72) / 1.1) ** 2)) * sm(-8, -14, z) * (1 + n)
    put(d.H, c, [v, G + mor * 0.4, U + mor, 0]); put(d.S, c, [D - 0.5, z > -6 ? D - 0.6 : FAR * 0 + 6, D - 0.8, FAR])
    put(d.M, c, [0.15 + 0.6 * fbm(x * 0.1, z * 0.1, 3), 0, top > U && z < -6 ? sm(0, 0.35, top - U) : 0, sm(0.15, 0.7, mor)])
  })
  return d
}

/** 峰林（拓展 3）：平地上一座座陡立的石灰岩山；溶洞在切开的那一面里 */
export const KARST = { y: 4 }
function* genKarst(): Generator<void, Data> {
  const d = blank(), hs: [number, number, number, number][] = [[1, -2, 12, 13], [-27, -14, 8, 14], [26, -12, 8.5, 12], [-46, -8, 8, 9], [46, -16, 9, 15], [-12, -52, 8, 17], [14, -48, 8, 13], [-34, -52, 9, 15], [36, -50, 8, 18], [58, -40, 8, 12], [-60, -40, 9, 16], [0, -78, 9, 15], [24, -82, 8, 18], [-26, -84, 8, 14], [50, -78, 9, 16], [-52, -80, 8, 18]]
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < 70; k++) hs.push([-280 + rnd() * 560, -105 - rnd() * 170, 8 + rnd() * 5, 9 + rnd() * 11])
  yield* each((c, x, z) => {
    near(R.karst, x, z, q); const n = fbm(x * 0.28, z * 0.28, 4); let h = KARST.y + 0.35 + 0.15 * n
    for (const [a, b, r, t] of hs) { const u = Math.hypot(x - a, z - b) / (r * (1 + 0.22 * noise(x * 0.16 + a, z * 0.16))); if (u < 1) h = smax(h, KARST.y + t * Math.pow(1 - u ** 3.2, 0.85) * (1 + 0.1 * n) - 0.3, 0.7) }
    const s = q.d - 1.7; h = mix(Math.min(h, q.y), h, sm(-0.1, 1.2, s))
    put(d.H, c, [h, 0, 0, 0]); put(d.S, c, [s, FAR, FAR, FAR])
    put(d.M, c, [h > KARST.y + 1.3 ? 0.95 : Math.max(0, fbm(x * 0.1, z * 0.1, 3) * 1.5 - 0.1), h < KARST.y + 0.8 ? sm(1, 2.5, s) : 0, 0, q.y])
  })
  return d
}

export const GEN: Record<Kind, () => Generator<void, Data>> = {
  all: genAll, vol: genVol, fold: genFold, fault: genFault, v1: () => genValley('v1'), v2: () => genValley('v2'), v3: () => genValley('v3'), bend: genBend, fan: genFan, delta: genDelta, pass: genPass, desert: genDesert, ice: genIce, karst: genKarst,
}
