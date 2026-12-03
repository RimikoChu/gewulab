// 教学体模的形状：外壳、骨架、两肺、器官。只有几何，画法在 phantom.tsx，拍片子的计算在 film.tsx。
// 坐标：原点在髋部中间，1 个单位 = 10 cm，脸朝 +z，x 正方向是它的左手边。胸部前后径约 20 cm。
import * as THREE from 'three'
import { ellipsoid, fbm, lin, mix3, noise, roundCone, segDist, smin, sminAll, sstep, surfaceNetsGen, type V3 } from './sdf'

type P = (x: number, y: number, z: number) => number
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)
const FLAT = 0.9                // 前后方向压到九成

// ---------- 外壳 ----------
const head: P = (x, y, z) => {
  const ax = Math.abs(x); let d = 9
  for (const [v, k] of [
    [ellipsoid(x, y, z, [0, 7.16, -0.08], [0.79, 0.95, 0.98]), 0.2], [ellipsoid(x, y, z, [0, 6.6, 0.22], [0.6, 0.74, 0.66]), 0.35], [ellipsoid(x, y, z, [0, 6.06, 0.44], [0.36, 0.24, 0.34]), 0.35],
    [roundCone(ax, y, z, [0.56, 6.5, -0.02], [0.2, 6.02, 0.5], 0.13, 0.16), 0.3], [roundCone(ax, y, z, [0.1, 7.05, 0.8], [0.45, 7.02, 0.66], 0.1, 0.08), 0.16],
    [roundCone(x, y, z, [0, 6.98, 0.85], [0, 6.66, 1.04], 0.075, 0.115), 0.12], [ellipsoid(ax, y, z, [0.1, 6.36, 0.83], [0.17, 0.08, 0.08]), 0.06], [ellipsoid(ax, y, z, [0.8, 6.78, -0.08], [0.07, 0.25, 0.16]), 0.08],
  ] as [number, number][]) d = smin(d, v, k)
  return smax(d, -ellipsoid(ax, y, z, [0.31, 6.86, 0.92], [0.19, 0.1, 0.16]), 0.14)
}
const neck: P = (x, y, z) => roundCone(x, y, z, [0, 4.75, -0.1], [0, 6.2, 0.02], 0.52, 0.45)
const chest: P = (x, y, z) => {
  const ax = Math.abs(x)
  let d = roundCone(x, y, z * 1.46, [0, 0.9, 0], [0, 3.3, 0.06], 1.34, 1.72) / 1.12
  d = smin(d, roundCone(x, y, z * 1.12, [-1.35, 4.32, -0.08], [1.35, 4.32, -0.08], 0.68, 0.68), 0.9)
  d = smin(d, ellipsoid(ax, y, z, [0.75, 3.75, 0.7], [0.75, 0.52, 0.36]), 0.45)
  d = smin(d, roundCone(ax, y, z, [0.3, 5.0, -0.2], [1.6, 4.62, -0.15], 0.3, 0.42), 0.5)
  return smin(d, ellipsoid(ax, y, z, [1.95, 4.3, -0.05], [0.56, 0.68, 0.6]), 0.4)
}
const pelvis: P = (x, y, z) => sminAll([ellipsoid(x, y, z, [0, 0.1, -0.02], [1.62, 1.1, 1.06]), ellipsoid(Math.abs(x), y, z, [0.72, -0.25, -0.5], [0.8, 0.85, 0.75])], 0.5)
const trunk: P = (x, y, z) => smin(smin(chest(x, y, z), pelvis(x, y, z), 0.75), smin(neck(x, y, z), head(x, y, z), 0.28), 0.4)
/** 躯干体模：没有手臂，髋部平着截断，肩头平着截断；胸腹之间、身体两侧各有一道拼缝 */
export const TORSO_CUT = -0.75
export const torsoSdf: P = (x, y, z0) => {
  const z = z0 / FLAT, ax = Math.abs(x)
  let d = trunk(x, y, z)
  d += 0.035 * Math.exp(-(((y - 1.5) / 0.045) ** 2)) + (y > TORSO_CUT && y < 5 ? 0.03 * Math.exp(-((z0 / 0.04) ** 2)) : 0)
  d = smax(d, TORSO_CUT - y, 0.08)
  return smax(d, (ax - 2.06) * 0.95 + (y - 4.2) * 0.12, 0.1)
}
const hand = (x: number, y: number, z: number, o: V3, dir: V3, side: V3, curl = 0.25) => {
  const up: V3 = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]]
  const at = (a: number, b: number, c: number): V3 => [o[0] + dir[0] * a + side[0] * b + up[0] * c, o[1] + dir[1] * a + side[1] * b + up[1] * c, o[2] + dir[2] * a + side[2] * b + up[2] * c]
  let d = smin(roundCone(x, y, z, at(0.05, 0, 0), at(0.42, 0.02, 0), 0.22, 0.26), sminAll([-0.2, -0.07, 0.07, 0.2].map(b => segDist(x, y, z, at(0.3, b * 0.8, 0), at(0.72, b * 1.1, 0)) - 0.125), 0.08), 0.15)
  ;[[-0.26, 0.5], [-0.09, 0.62], [0.09, 0.6], [0.25, 0.46]].forEach(([b, l]) => { d = smin(d, segDist(x, y, z, at(0.74, b, 0), at(0.74 + l, b * 1.06, -curl * 0.5)) - 0.088, 0.05) })
  return smin(d, roundCone(x, y, z, at(0.16, 0.2, 0), at(0.62, 0.46, -0.16), 0.13, 0.09), 0.12)
}
const arm: P = (x, y, z) => smin(sminAll([roundCone(x, y, z, [2.05, 4.15, -0.05], [2.45, 1.6, -0.12], 0.46, 0.35), ellipsoid(x, y, z, [2.25, 2.95, 0.1], [0.42, 0.75, 0.42]), roundCone(x, y, z, [2.45, 1.6, -0.12], [2.62, -0.75, 0.2], 0.35, 0.2), ellipsoid(x, y, z, [2.5, 0.95, 0], [0.36, 0.75, 0.34])], 0.3), hand(x, y, z, [2.63, -0.85, 0.22], [0.05, -0.99, 0.12], [0, 0.12, 0.99]), 0.2)
const leg: P = (ax, y, z) => sminAll([
  roundCone(ax, y, z, [0.86, -0.35, -0.02], [0.92, -4.2, 0.05], 0.86, 0.52), ellipsoid(ax, y, z, [0.92, -4.25, 0.14], [0.5, 0.55, 0.5]), roundCone(ax, y, z, [0.93, -4.4, 0.02], [0.97, -8.1, -0.12], 0.46, 0.27),
  ellipsoid(ax, y, z, [0.95, -5.6, -0.2], [0.5, 1.15, 0.5]), ellipsoid(ax, y, z, [0.97, -8.45, -0.28], [0.3, 0.42, 0.34]), roundCone(ax, y, z, [0.98, -8.62, 0.0], [1.06, -8.78, 0.95], 0.32, 0.2),
], 0.34)
/** 整具体模：仰卧时用 */
export const wholeSdf: P = (x, y, z0) => { const z = z0 / FLAT, ax = Math.abs(x); return smin(smin(trunk(x, y, z), leg(ax, y, z), 0.4), arm(ax, y, z), 0.32) }

// ---------- 骨架 ----------
/** 脊柱中线：高度 y 处椎体中心的前后位置 */
const spineZ = (y: number) => y > 4.6 ? -0.62 + sstep(4.6, 6.1, y) * 0.5 : y > 1.9 ? -0.62 + 0.02 * Math.sin((y - 1.9) * 1.1) : -0.62 + 0.2 * Math.sin(sstep(0.1, 1.9, y) * Math.PI)
const VERT: { y: number; r: number; h: number; s: number }[] = (() => {
  const out: { y: number; r: number; h: number; s: number }[] = []; let y = 0.42
  for (let i = 0; i < 24; i++) { const h = i < 5 ? 0.36 : i < 17 ? 0.272 - 0.004 * (i - 5) : 0.175; out.push({ y: y + h / 2, r: i < 5 ? 0.255 : i < 17 ? 0.21 - 0.004 * (i - 5) : 0.135, h, s: i < 5 ? 0.34 : i < 17 ? 0.38 : 0.26 }); y += h }
  return out
})()
const spine: P = (x, y, z) => {
  let d = 9
  for (const v of VERT) {
    if (Math.abs(y - v.y) > 0.75) continue
    const zc = spineZ(v.y), w = v.h * 0.4, q = Math.hypot(x * 0.92, z - zc)
    d = Math.min(d, smax(q - v.r * (0.9 + 0.1 * ((y - v.y) / w) ** 2), Math.abs(y - v.y) - w, 0.06))
    d = Math.min(d, segDist(Math.abs(x), y, z, [0.1, v.y, zc - v.r - 0.03], [v.s * 0.95, v.y + 0.03, zc - v.r - 0.14]) - 0.05)
    d = smin(d, segDist(x, y, z, [0, v.y, zc - v.r - 0.12], [0, v.y - 0.16, zc - v.r - v.s * 0.82]) - 0.048, 0.05)
  }
  return smin(d, smax(roundCone(x, y, z, [0, 0.28, -0.6], [0, -0.55, -0.72], 0.34, 0.1), -(y + 0.62), 0.1), 0.08)      // 骶骨
}
const skull: P = (x, y, z) => {
  const ax = Math.abs(x), out = ellipsoid(x, y, z, [0, 7.22, -0.1], [0.7, 0.8, 0.88])
  let d = smax(out, -(out + 0.085), 0.02)
  d = smin(d, sminAll([roundCone(ax, y, z, [0.14, 6.98, 0.66], [0.44, 6.94, 0.5], 0.075, 0.07), roundCone(ax, y, z, [0.42, 6.6, 0.48], [0.58, 6.72, 0.1], 0.07, 0.05), ellipsoid(x, y, z, [0, 6.42, 0.52], [0.26, 0.16, 0.2])], 0.1), 0.08)
  d = smin(d, sminAll([segDist(ax, y, z, [0.54, 6.68, 0.0], [0.5, 6.2, 0.06]) - 0.075, segDist(ax, y, z, [0.5, 6.2, 0.06], [0.1, 6.02, 0.56]) - 0.085], 0.08), 0.03)
  return smax(smax(d, -ellipsoid(ax, y, z, [0.28, 6.83, 0.72], [0.155, 0.14, 0.3]), 0.05), -ellipsoid(x, y, z, [0, 6.6, 0.72], [0.08, 0.13, 0.2]), 0.04)
}
const girdle: P = (x, y, z) => {
  const ax = Math.abs(x)
  // 锁骨、肩胛骨
  let d = Math.min(segDist(ax, y, z, [0.2, 4.48, 0.46], [0.95, 4.62, 0.5]) - 0.065, segDist(ax, y, z, [0.95, 4.62, 0.5], [1.72, 4.72, 0.06]) - 0.06)
  const bl = smax(smax(Math.abs(z + 0.72 - (ax - 1.1) * 0.22) - 0.03, Math.abs(ax - 1.2 + (y - 3.5) * -0.12) - 0.2 - 0.18 * (y - 2.7) / 1.4, 0.05), Math.abs(y - 3.5) - 0.78, 0.06)
  d = smin(d, smin(bl, segDist(ax, y, z, [1.0, 4.0, -0.86], [1.75, 4.5, -0.35]) - 0.06, 0.08), 0.06)
  // 胸骨
  d = Math.min(d, sminAll([ellipsoid(x, y, z, [0, 4.28, 0.6], [0.24, 0.2, 0.07]), roundCone(x, y, (z - 0.7) * 2 - (4.1 - y) * 0.1, [0, 4.1, 0], [0, 3.1, 0], 0.13, 0.15), ellipsoid(x, y, z, [0, 2.82, 0.8], [0.07, 0.18, 0.05])], 0.08))
  // 髂骨翼、耻骨、坐骨
  const wx = ax - 0.92, wing = smax(Math.abs(wx * 0.8 + (z + 0.18) * 0.5 - (y - 0.1) * 0.32) - 0.05, ellipsoid(ax, y, z, [0.92, 0.28, -0.2], [0.75, 0.62, 0.72]), 0.06)
  d = Math.min(d, smin(wing, sminAll([ellipsoid(ax, y, z, [0.9, -0.3, 0.0], [0.28, 0.28, 0.26]), segDist(ax, y, z, [0.8, -0.35, 0.2], [0.08, -0.52, 0.5]) - 0.085, segDist(ax, y, z, [0.85, -0.5, -0.1], [0.5, -0.95, -0.1]) - 0.11, segDist(ax, y, z, [0.5, -0.95, -0.1], [0.12, -0.6, 0.42]) - 0.07], 0.1), 0.12))
  return d
}
const bonesCut: P = (x, y, z) => smax(Math.min(spine(x, y, z), skull(x, y, z), girdle(x, y, z)), TORSO_CUT + 0.04 - y, 0.03)
const knob = (x: number, y: number, z: number, a: V3, b: V3, r: number, e: number) => sminAll([segDist(x, y, z, a, b) - r, ellipsoid(x, y, z, a, [e, e, e]), ellipsoid(x, y, z, b, [e * 1.05, e * 0.9, e * 0.95])], r * 1.3)
const limbs: P = (x, y, z) => {
  const ax = Math.abs(x)
  let d = 9
  if (y > 1.1) d = Math.min(d, knob(ax, y, z, [1.92, 4.25, -0.05], [2.42, 1.72, -0.12], 0.1, 0.2))
  if (y < 2.2 && y > -2.4 && ax > 1.9) {
    d = Math.min(d, knob(ax, y, z, [2.36, 1.48, -0.12], [2.54, -0.68, 0.12], 0.055, 0.095), knob(ax, y, z, [2.52, 1.4, -0.02], [2.66, -0.68, 0.24], 0.055, 0.095))
    d = Math.min(d, ...[-0.2, -0.07, 0.07, 0.2].flatMap((b, i) => { const z0 = 0.24 + b, l = [0.5, 0.62, 0.6, 0.46][i]; return [segDist(ax, y, z, [2.65, -0.95, 0.2 + b * 0.6], [2.67, -1.5, z0 + 0.05]) - 0.034, segDist(ax, y, z, [2.67, -1.6, z0 + 0.06], [2.68, -1.6 - l * 0.55, z0 + 0.1]) - 0.03, segDist(ax, y, z, [2.68, -1.68 - l * 0.55, z0 + 0.1], [2.66, -1.6 - l, z0 + 0.13]) - 0.026] }))
  }
  if (y < 0.2) {
    d = Math.min(d, sminAll([segDist(ax, y, z, [1.26, -0.5, -0.05], [0.94, -4.0, 0.06]) - 0.125, ellipsoid(ax, y, z, [0.92, -0.3, 0], [0.2, 0.2, 0.2]), segDist(ax, y, z, [0.95, -0.32, 0], [1.28, -0.58, -0.05]) - 0.11, ellipsoid(ax, y, z, [1.34, -0.5, -0.08], [0.14, 0.2, 0.14]), ellipsoid(ax, y, z, [0.93, -4.1, 0.04], [0.32, 0.22, 0.28])], 0.16))
    d = Math.min(d, ellipsoid(ax, y, z, [0.93, -4.15, 0.42], [0.17, 0.2, 0.09]), knob(ax, y, z, [0.92, -4.52, 0.04], [0.94, -8.15, -0.14], 0.115, 0.25), knob(ax, y, z, [1.2, -4.75, -0.1], [1.12, -8.3, -0.2], 0.05, 0.085))
    d = Math.min(d, sminAll([ellipsoid(ax, y, z, [0.98, -8.45, -0.1], [0.17, 0.14, 0.22]), ellipsoid(ax, y, z, [1.0, -8.62, -0.38], [0.15, 0.16, 0.22])], 0.08), ...[-0.18, -0.09, 0, 0.09, 0.17].map(b => segDist(ax, y, z, [1.0 + b * 0.6, -8.55, 0.1], [1.06 + b * 1.1, -8.76, 0.86 - Math.abs(b) * 0.7]) - 0.04))
  }
  return d
}

// ---------- 肋骨 ----------
const RW = [0.72, 0.98, 1.16, 1.28, 1.36, 1.41, 1.43, 1.42, 1.38, 1.31, 1.18, 1.0]
const RD = [0.56, 0.64, 0.7, 0.74, 0.77, 0.79, 0.8, 0.8, 0.79, 0.76, 0.7, 0.62]
const RE = [2.35, 2.45, 2.5, 2.55, 2.58, 2.6, 2.6, 2.48, 2.32, 2.15, 1.75, 1.45]
export function ribPoint(i: number, s: number, ph: number): V3 {
  const yh = 4.78 - i * 0.272, t = Math.max(0, (ph - 0.45) / (RE[i] - 0.45)), drop = (0.35 + 0.062 * Math.min(i, 9)) * Math.sin(Math.min(1, t) * Math.PI * 0.5) ** 1.4
  return [s * RW[i] * Math.sin(ph), yh - drop, -0.06 - RD[i] * Math.cos(ph) * (ph > 1.57 ? 0.97 : 1)]
}
/** 两头收尖的扁管：闭合，拍片子时才算得出厚度 */
function* ribsGen(): Generator<void, THREE.BufferGeometry> {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], M = 40, K = 10, a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), o = new THREE.Vector3(), u = new THREE.Vector3()
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    yield
    const base = pos.length / 3, at = (k: number): V3 => { const q = k / (M - 1); return q < 0.06 ? (() => { const p = ribPoint(i, s, 0.45), h: V3 = [s * 0.2, 4.82 - i * 0.272, -0.62], w = q / 0.06; return [h[0] + (p[0] - h[0]) * w, h[1] + (p[1] - h[1]) * w, h[2] + (p[2] - h[2]) * w] })() : ribPoint(i, s, 0.45 + (RE[i] - 0.45) * (q - 0.06) / 0.94) }
    for (let k = 0; k < M; k++) {
      const p = at(k), q = k / (M - 1), e = Math.min(1, Math.min(q, 1 - q) / 0.035) ** 0.5
      a.set(...at(Math.max(0, k - 1))); b.set(...at(Math.min(M - 1, k + 1))); t.copy(b).sub(a).normalize()
      o.set(p[0], 0, p[2]).normalize(); u.crossVectors(t, o).normalize(); o.crossVectors(u, t).normalize()
      for (let j = 0; j < K; j++) { const g = j / K * Math.PI * 2, c = Math.cos(g), z = Math.sin(g), hw = 0.078 * e, ht = 0.042 * e; pos.push(p[0] + u.x * c * hw + o.x * z * ht, p[1] + u.y * c * hw + o.y * z * ht, p[2] + u.z * c * hw + o.z * z * ht); const nx = u.x * c / hw + o.x * z / ht, ny = u.y * c / hw + o.y * z / ht, nz = u.z * c / hw + o.z * z / ht, l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l || 0, ny / l || 0, nz / l || 0) }
    }
    for (let k = 0; k < M - 1; k++) for (let j = 0; j < K; j++) { const A = base + k * K + j, B = base + k * K + (j + 1) % K, C = A + K, D = B + K; idx.push(A, B, C, B, D, C) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  // 每根肋骨的三角形朝向是一致的：整根一起判断朝里还是朝外（逐个翻会把尖端翻乱，片子上就出黑点）
  const A = g.index!.array as Uint16Array, v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), per = idx.length / 24
  for (let r = 0; r < 24; r++) {
    let sum = 0
    for (let i = r * per; i < (r + 1) * per; i += 3) { const p = v(A[i]), q = v(A[i + 1]).sub(p), w = v(A[i + 2]).sub(p), n = A[i + 1] * 3; q.cross(w); sum += q.x * (nor[n] || 0) + q.y * (nor[n + 1] || 0) + q.z * (nor[n + 2] || 0) }
    if (sum < 0) for (let i = r * per; i < (r + 1) * per; i += 3) { const w = A[i + 1]; A[i + 1] = A[i + 2]; A[i + 2] = w }
  }
  g.computeBoundingSphere()
  return g
}

// ---------- 肺、器官 ----------
const heartF: P = (x, y, z) => sminAll([ellipsoid(x, y, z, [0.3, 2.95, 0.3], [0.52, 0.62, 0.4], 0.5), ellipsoid(x, y, z, [-0.1, 3.3, 0.22], [0.38, 0.38, 0.33]), roundCone(x, y, z, [0.02, 3.5, 0.2], [0.1, 3.95, 0.05], 0.18, 0.16)], 0.16)
export const lungSdf: P = (x, y, z) => {
  const ax = Math.abs(x)
  let d = smin(ellipsoid(ax, y, z, [0.74, 2.95, -0.06], [0.58, 1.3, 0.71]), ellipsoid(ax, y, z, [0.58, 3.75, -0.1], [0.46, 0.85, 0.5]), 0.3)
  d = smax(d, -ellipsoid(x, y, z, [x < 0 ? -0.75 : 0.75, 1.5 + (x < 0 ? 0.12 : 0), 0.05], [0.95, 0.95, 0.95]), 0.12)      // 膈顶着肺底
  return smax(smax(d, -(heartF(x, y, z) - 0.05), 0.08), 0.2 - ax, 0.08)
}
const liverF: P = (x, y, z) => smax(sminAll([ellipsoid(x, y, z, [-0.5, 1.82, 0.16], [0.78, 0.56, 0.58]), ellipsoid(x, y, z, [0.3, 1.95, 0.28], [0.6, 0.3, 0.36])], 0.3), 1.42 - y + 0.35 * x, 0.1)
export const CYST: V3 = [-0.62, 1.62, 0.42]
export const stomachF: P = (x, y, z) => sminAll([ellipsoid(x, y, z, [0.78, 1.92, 0.02], [0.36, 0.44, 0.36], 0.2), roundCone(x, y, z, [0.82, 1.7, 0.08], [0.62, 0.95, 0.24], 0.3, 0.22), roundCone(x, y, z, [0.62, 0.95, 0.24], [-0.02, 0.98, 0.3], 0.22, 0.12), roundCone(x, y, z, [0.5, 2.2, -0.06], [0.16, 2.75, -0.2], 0.1, 0.07)], 0.14) + 0.012 * noise(x * 8, y * 4, z * 8)
export type Organ = 'brain' | 'thyroid' | 'heart' | 'liver' | 'cyst' | 'kidney' | 'bladder'
export const ORGANS: Record<Organ, { f: P; b: [V3, V3]; cell: number; color: string; dark?: string }> = {
  brain: { f: (x, y, z) => sminAll([ellipsoid(Math.abs(x), y, z, [0.28, 7.3, -0.1], [0.31, 0.5, 0.68]), ellipsoid(Math.abs(x), y, z, [0.24, 6.9, -0.5], [0.24, 0.18, 0.24])], 0.06) + 0.06 * Math.abs(fbm(x * 5, y * 5, z * 5, 2)) - 0.02, b: [[-0.7, 6.6, -0.95], [0.7, 7.95, 0.75]], cell: 0.045, color: '#d8b0a8', dark: '#a87a76' },
  thyroid: { f: (x, y, z) => sminAll([ellipsoid(Math.abs(x), y, z, [0.23, 5.38, 0.24], [0.13, 0.3, 0.12], -0.2), segDist(x, y, z, [-0.2, 5.24, 0.33], [0.2, 5.24, 0.33]) - 0.06], 0.08), b: [[-0.5, 4.95, 0], [0.5, 5.8, 0.55]], cell: 0.028, color: '#c9764e' },
  heart: { f: heartF, b: [[-0.7, 2.1, -0.4], [1.05, 4.3, 0.95]], cell: 0.05, color: '#a8383a' },
  liver: { f: (x, y, z) => smax(liverF(x, y, z), -(ellipsoid(x, y, z, CYST, [0.2, 0.2, 0.2])), 0.03), b: [[-1.8, 0.9, -0.6], [1.2, 2.7, 1]], cell: 0.05, color: '#7d2f28' },
  cyst: { f: (x, y, z) => ellipsoid(x, y, z, CYST, [0.21, 0.21, 0.21]), b: [[-0.95, 1.3, 0.1], [-0.3, 1.95, 0.75]], cell: 0.035, color: '#c9cf5a' },
  kidney: { f: (x, y, z) => smax(ellipsoid(Math.abs(x), y, z, [0.78, 1.15, -0.45], [0.26, 0.5, 0.22], -0.12), -ellipsoid(Math.abs(x), y, z, [0.5, 1.15, -0.45], [0.12, 0.17, 0.3]), 0.04), b: [[-1.2, 0.5, -0.85], [1.2, 1.85, -0.1]], cell: 0.05, color: '#8f4034' },
  bladder: { f: (x, y, z) => ellipsoid(x, y, z, [0, -0.3, 0.36], [0.32, 0.26, 0.28]), b: [[-0.5, -0.7, 0], [0.5, 0.1, 0.8]], cell: 0.05, color: '#cfa868' },
}

// ---------- 分段生成（见 job.ts） ----------
const ivory = lin('#ece2cc'), ivoryD = lin('#b9a98a'), foam = lin('#8fc0dc'), foamD = lin('#5f93b8')
const boneCol = (p: V3, n: V3): V3 => mix3(ivoryD, ivory, Math.min(1, 0.62 + 0.3 * n[2] + 0.25 * fbm(p[0] * 7, p[1] * 7, p[2] * 7, 2)))
export const GEN = {
  torso: () => surfaceNetsGen(torsoSdf, [[-2.3, -0.95, -1.35], [2.3, 8.35, 1.25]], 0.068),
  /** 只有头和脖子：剂量墙上的小模型 */
  head: () => surfaceNetsGen((x, y, z) => smax(torsoSdf(x, y, z), 5.55 - y, 0.06), [[-1.2, 5.4, -1.25], [1.2, 8.35, 1.3]], 0.075),
  whole: () => surfaceNetsGen(wholeSdf, [[-3.3, -9.2, -1.4], [3.3, 8.4, 1.4]], 0.09),
  bones: () => surfaceNetsGen(bonesCut, [[-2.0, -0.85, -1.85], [2.0, 8.2, 1.1]], 0.036, boneCol),
  limbs: () => surfaceNetsGen(limbs, [[-2.95, -9.1, -0.8], [2.95, 4.7, 1.1]], 0.052, boneCol),
  ribs: ribsGen,
  lungs: () => surfaceNetsGen(lungSdf, [[-1.5, 1.6, -1.0], [1.5, 4.8, 0.85]], 0.045, p => { const m = noise(p[0] * 26, p[1] * 26, p[2] * 26); return mix3(foam, foamD, sstep(-0.1, 0.75, m + 0.25 * fbm(p[0] * 4, p[1] * 4, p[2] * 4, 2))) }),
  stomach: () => surfaceNetsGen(stomachF, [[-0.4, 0.5, -0.5], [1.4, 3.0, 0.75]], 0.04),
  organs: function* () {
    const out = {} as Record<Organ, THREE.BufferGeometry>
    for (const k of Object.keys(ORGANS) as Organ[]) { const o = ORGANS[k], a = lin(o.color), b = lin(o.dark ?? o.color); out[k] = yield* surfaceNetsGen(o.f, o.b, o.cell, p => { const n = 0.5 + 0.5 * fbm(p[0] * 5, p[1] * 5, p[2] * 5, 2); return mix3(mix3(a, b, o.dark ? n : 0), [0.04, 0.02, 0.02], 0.16 * n) }) }
    return out
  },
}
/** 沿一条线走，按 f 的里外记下每一段（起止的比例） */
export function crossings(f: P, a: V3, b: V3, n = 400): [number, number][] {
  const out: [number, number][] = []; let from = -1
  for (let i = 0; i <= n; i++) { const t = i / n, v = f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); if (v < 0 && from < 0) from = t; if ((v >= 0 || i === n) && from >= 0) { out.push([from, t]); from = -1 } }
  return out
}
export const spineSdf = spine
