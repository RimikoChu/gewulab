// 剖开的模型：把一条截面线只转后半圈（朝镜头的那一半去掉），再在剖面上补一块实心的盖板，剖开不是空壳。
// 发酵罐、酵母细胞、线粒体、细胞核都用它。转轴是 y，剖面在 z = 0，剩下的一半在 z < 0。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RY } from '@/lab-kit'

/** 外壁截面（从下往上）向里收 t，得到闭合的壁截面：外壁从下往上，内壁从上往下 */
export function wallProfile(outer: RY[], t: number): RY[] {
  const n = outer.length, sn: RY[] = []
  for (let i = 0; i < n - 1; i++) { const dr = outer[i + 1][0] - outer[i][0], dy = outer[i + 1][1] - outer[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]) }
  const inner: RY[] = outer.map(([r, y], i) => {
    const a = sn[Math.max(0, i - 1)], b = sn[Math.min(n - 2, i)], k = t / Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1])
    return [r < 1e-9 ? 0 : Math.max(0, r - (a[0] + b[0]) * k), y - (a[1] + b[1]) * k]
  })
  return [...outer, ...inner.reverse()]
}

/** 只转后半圈的车削面（z ≤ 0）。closed：截面首尾相接 */
export function halfLathe(profile: RY[], { segs = 40, closed = false } = {}) {
  const pts = (closed ? [...profile, profile[0]] : profile).map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y))
  const g = new THREE.LatheGeometry(pts, segs, Math.PI / 2, Math.PI)
  g.computeVertexNormals()
  return g
}

/** 剖面上的盖板：闭合截面多边形放在 z = 0，右边一块、左边镜像一块，面朝 +z */
export function capFaces(profile: RY[]) {
  const right = new THREE.ShapeGeometry(new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(r, y))))
  const left = new THREE.ShapeGeometry(new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(-r, y))))
  for (const g of [right, left]) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, 1) }
  // ShapeGeometry 会自己把绕向理顺，两块都朝 +z
  return mergeGeometries([right.toNonIndexed(), left.toNonIndexed()])
}

/** 剖开的有壁厚的容器：返回壳（后半圈）和剖面的盖板两块几何体 */
export function cutShell(outer: RY[], t: number, segs = 48) {
  const p = wallProfile(outer, t)
  return { shell: halfLathe(p, { segs, closed: true }), cap: capFaces(p) }
}

/** 后半个椭球面（z ≤ 0），a、b、c 是三个半轴 */
export function halfEllipsoid(a: number, b: number, c: number, ws = 64, hs = 40) {
  const g = new THREE.SphereGeometry(1, ws, hs, Math.PI, Math.PI); g.scale(a, b, c); g.computeVertexNormals(); return g
}
/** 剖面上的一圈椭圆环（z = 0）：外半轴 a、b，向里收 t */
export function ellipseRing(a: number, b: number, t: number, n = 96) {
  const s = new THREE.Shape(), h = new THREE.Path()
  for (let i = 0; i <= n; i++) { const q = i / n * Math.PI * 2; i ? s.lineTo(a * Math.cos(q), b * Math.sin(q)) : s.moveTo(a, 0) }
  for (let i = 0; i <= n; i++) { const q = -i / n * Math.PI * 2; i ? h.lineTo((a - t) * Math.cos(q), (b - t) * Math.sin(q)) : h.moveTo(a - t, 0) }
  s.holes.push(h)
  return new THREE.ShapeGeometry(s, 1)
}
/** 胶囊形（两头半圆）的截面线：总长 len（沿 y），半径 r；用来车削出线粒体那样的形状 */
export function capsuleProfile(len: number, r: number, n = 12): RY[] {
  const h = len / 2 - r, out: RY[] = [[0, -len / 2]]
  for (let i = 1; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; out.push([r * Math.cos(a), -h + r * Math.sin(a)]) }
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; out.push([r * Math.cos(a), h + r * Math.sin(a)]) }
  return out
}
/** 胶囊形剖面上的一圈环（平放在 z = 0，长轴沿 x） */
export function stadiumRing(len: number, r: number, t: number, n = 24) {
  const loop = (L: number, R: number, dir: 1 | -1) => { const pts: THREE.Vector2[] = []; const h = L / 2 - R
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; pts.push(new THREE.Vector2(h + R * Math.cos(a), R * Math.sin(a))) }
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; pts.push(new THREE.Vector2(-h + R * Math.cos(a), R * Math.sin(a))) }
    return dir > 0 ? pts : pts.reverse() }
  const s = new THREE.Shape(loop(len, r, 1)); s.holes.push(new THREE.Path(loop(len - 2 * t, r - t, -1)))
  return new THREE.ShapeGeometry(s, 1)
}
/** 胶囊形的整块剖面（实心） */
export function stadium(len: number, r: number, n = 24) {
  const pts: THREE.Vector2[] = [], h = len / 2 - r
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; pts.push(new THREE.Vector2(h + r * Math.cos(a), r * Math.sin(a))) }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; pts.push(new THREE.Vector2(-h + r * Math.cos(a), r * Math.sin(a))) }
  return new THREE.ShapeGeometry(new THREE.Shape(pts), 1)
}
