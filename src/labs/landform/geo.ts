// 造地形用的工具：一张中间密、四周疏的网格，噪声，流水侵蚀，沿折线的河。都是纯计算，不碰画面。
// 流水侵蚀：每个格点的水流向最陡的邻居，汇水面积越大切得越深；反复几十步，山就长出树枝一样的沟谷和山脊。

export const CELL = 0.5
const IX = 128, OX = 40, IZ = 180, OZ = 44
/** 中间等距（每格 0.5），外圈越来越疏：左右各到 300，往后到 420 */
export const XIN = IX * CELL, ZIN = IZ * CELL, XMAX = 300, ZMAX = 420
export const CXQ = (XMAX - XIN - OX * CELL) / (OX * OX), CZQ = (ZMAX - ZIN - OZ * CELL) / (OZ * OZ)
export const NX = 2 * (IX + OX) + 1, NZ = IZ + OZ + 1, N = NX * NZ
const axis = (s: number, inner: number, q: number) => { const a = Math.abs(s), e = a - inner; return Math.sign(s) * (e <= 0 ? a * CELL : inner * CELL + e * CELL + q * e * e) }
export const XS = Float64Array.from({ length: NX }, (_, i) => axis(i - IX - OX, IX, CXQ))
export const ZS = Float64Array.from({ length: NZ }, (_, j) => -axis(j, IZ, CZQ))
const inv = (d: number, inner: number, q: number) => { const a = Math.abs(d), e = a - inner * CELL; return Math.sign(d) * (e <= 0 ? a / CELL : inner + (-CELL + Math.sqrt(CELL * CELL + 4 * q * e)) / (2 * q)) }
/** 坐标 → 网格下标（带小数） */
export const gi = (x: number) => Math.min(NX - 1.001, Math.max(0, inv(x, IX, CXQ) + IX + OX))
export const gj = (z: number) => Math.min(NZ - 1.001, Math.max(0, inv(-z, IZ, CZQ)))
/** 在一张图（每个格点 stride 个数）里取一点，双线性 */
export function sample(a: Float32Array, x: number, z: number, ch = 0, stride = 1) {
  const u = gi(x), v = gj(z), i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, o = (j * NX + i) * stride + ch, r = NX * stride
  return (a[o] * (1 - fx) + a[o + stride] * fx) * (1 - fz) + (a[o + r] * (1 - fx) + a[o + r + stride] * fx) * fz
}

export const clamp = (t: number, a = 0, b = 1) => Math.min(b, Math.max(a, t))
/** 平滑的 0→1；a > b 时反过来 */
export const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** 平滑地取小的：k 是过渡的宽度 */
export const smin = (a: number, b: number, k: number) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h) }
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

function hash(i: number, j: number) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1
}
export function fbm(x: number, y: number, o = 4) { let s = 0, a = 0.5; for (let k = 0; k < o; k++) { s += a * noise(x, y); x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; a *= 0.5 } return s }

// ---------- 河 ----------
export type P3 = [number, number, number]
/** 一条河：平滑过的折线，每点 [x, z, 水面高度] */
export interface River { pts: Float64Array; n: number }
export function river(ctrl: P3[], per = 8): River {
  const out: number[] = [], c = (i: number) => ctrl[clamp(i, 0, ctrl.length - 1)]
  for (let i = 0; i < ctrl.length - 1; i++) for (let k = 0; k < per; k++) {
    const t = k / per, a = c(i - 1), b = c(i), d = c(i + 1), e = c(i + 2)
    for (let m = 0; m < 3; m++) out.push(m === 2 ? mix(b[2], d[2], t) : 0.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t ** 3))
  }
  out.push(...ctrl[ctrl.length - 1])
  return { pts: Float64Array.from(out), n: out.length / 3 }
}
/** 离河最近的一点：距离、水面高度、走到全长的几分之几、在河的哪一侧（顺流方向的左为正） */
export function near(r: River, x: number, z: number, out: { d: number; y: number; t: number; side: number }) {
  let best = 1e18; const p = r.pts
  for (let k = 0; k < r.n - 1; k++) {
    const ax = p[k * 3], az = p[k * 3 + 1], bx = p[k * 3 + 3] - ax, bz = p[k * 3 + 4] - az, px = x - ax, pz = z - az
    const u = clamp((px * bx + pz * bz) / (bx * bx + bz * bz || 1)), ex = px - bx * u, ez = pz - bz * u, d = ex * ex + ez * ez
    if (d < best) { best = d; out.y = mix(p[k * 3 + 2], p[k * 3 + 5], u); out.t = (k + u) / (r.n - 1); out.side = bx * pz - bz * px > 0 ? -1 : 1 }
  }
  out.d = Math.sqrt(best)
  return out
}
/** 沿河走到几分之几处的位置和方向 */
export function along(r: River, t: number) {
  const u = clamp(t) * (r.n - 1), k = Math.min(r.n - 2, Math.floor(u)), f = u - k, p = r.pts
  const dx = p[k * 3 + 3] - p[k * 3], dz = p[k * 3 + 4] - p[k * 3 + 1], l = Math.hypot(dx, dz) || 1
  return { x: p[k * 3] + dx * f, z: p[k * 3 + 1] + dz * f, y: mix(p[k * 3 + 2], p[k * 3 + 5], f), dx: dx / l, dz: dz / l }
}

// ---------- 流水侵蚀 ----------
export interface ErodeOpt {
  /** 每一步抬升多少 */
  up: Float32Array
  /** 1 表示高度固定不变（平原、河床、海） */
  fixed: Uint8Array
  /** 侵蚀的快慢；汇水面积的指数；走几步；最陡的坡（高差 ÷ 距离） */
  k: number; m?: number; steps: number; talus?: number; diff?: number
}
/** 就地改 h；返回每个格点的汇水面积 */
export function* erode(h: Float32Array, { up, fixed, k, m = 0.45, steps, talus = 1.6, diff = 0.12 }: ErodeOpt): Generator<void, Float32Array> {
  const rec = new Int32Array(N), dist = new Float32Array(N), nd = new Int32Array(N + 1), don = new Int32Array(N), stack = new Int32Array(N), area = new Float32Array(N), own = new Float32Array(N)
  const w = new Float32Array(NX), d = new Float32Array(NZ)
  for (let i = 0; i < NX; i++) w[i] = i ? XS[i] - XS[i - 1] : 1
  for (let j = 0; j < NZ; j++) d[j] = j ? ZS[j - 1] - ZS[j] : 1
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) own[j * NX + i] = Math.min(1, w[i]) * Math.min(1, d[j])
  yield
  for (let s = 0; s < steps; s++) {
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < NX; i++) {
        const c = j * NX + i; rec[c] = c; dist[c] = 1
        if (fixed[c]) continue
        h[c] += up[c]
        let best = 0
        for (let b = -1; b <= 1; b++) { const jj = j + b; if (jj < 0 || jj >= NZ) continue
          const dz = b === 0 ? 0 : d[b > 0 ? jj : j]
          for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const ii = i + a; if (ii < 0 || ii >= NX) continue
            const dx = a === 0 ? 0 : w[a > 0 ? ii : i], l = Math.sqrt(dx * dx + dz * dz), e = jj * NX + ii, g = (h[c] - h[e]) / l
            if (g > best) { best = g; rec[c] = e; dist[c] = l } } }
      }
      if (j % 60 === 59) yield
    }
    // 从出口往上游排好顺序
    nd.fill(0); for (let c = 0; c < N; c++) if (rec[c] !== c) nd[rec[c] + 1]++
    for (let c = 0; c < N; c++) nd[c + 1] += nd[c]
    const fill = nd.slice(0, N); for (let c = 0; c < N; c++) if (rec[c] !== c) don[fill[rec[c]]++] = c
    let top = 0; for (let c = 0; c < N; c++) if (rec[c] === c) stack[top++] = c
    for (let q = 0; q < top; q++) { const c = stack[q]; for (let e = nd[c]; e < nd[c + 1]; e++) stack[top++] = don[e] }
    yield
    area.set(own); for (let q = top - 1; q >= 0; q--) { const c = stack[q]; if (rec[c] !== c) area[rec[c]] += area[c] }
    for (let q = 0; q < top; q++) {
      const c = stack[q], r = rec[c]; if (r === c || fixed[c]) continue
      const f = k * Math.pow(area[c], m) / dist[c]
      h[c] = Math.min((h[c] + f * h[r]) / (1 + f), h[r] + talus * dist[c])
    }
    yield
    if (diff) { for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const c = j * NX + i; if (!fixed[c] && XS[i] > -90 && XS[i] < 90) h[c] += diff * ((h[c - 1] + h[c + 1] + h[c - NX] + h[c + NX]) / 4 - h[c]) } yield }
  }
  return area
}
/** 来回抹几遍：山的大轮廓，去掉沟谷 */
export function* blur(src: Float32Array, r: number, times = 3): Generator<void, Float32Array> {
  let a = src.slice(), b = new Float32Array(N)
  for (let t = 0; t < times; t++) {
    for (let j = 0; j < NZ; j++) { let s = 0, n = 0; for (let i = -r; i < NX; i++) { if (i + r < NX) { s += a[j * NX + i + r]; n++ } if (i - r - 1 >= 0) { s -= a[j * NX + i - r - 1]; n-- } if (i >= 0) b[j * NX + i] = s / n } }
    ;[a, b] = [b, a]; yield
    for (let i = 0; i < NX; i++) { let s = 0, n = 0; for (let j = -r; j < NZ; j++) { if (j + r < NZ) { s += a[(j + r) * NX + i]; n++ } if (j - r - 1 >= 0) { s -= a[(j - r - 1) * NX + i]; n-- } if (j >= 0) b[j * NX + i] = s / n } }
    ;[a, b] = [b, a]; yield
  }
  return a
}
