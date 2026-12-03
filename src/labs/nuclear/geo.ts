// 建模用的小工具：把一段闭合截面绕竖直轴转一个角度（剖开的安全壳、压力容器、屏蔽罐都靠它），
// 切面单独出一个模型，好给它另一种颜色；还有沿折线走、转弯处带圆弧的管子。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RY } from '@/lab-kit'

export type V3 = [number, number, number]
export const TAU = Math.PI * 2
export const DEG = Math.PI / 180

/** 可以重复的随机数 */
export function rng(seed: number) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }

/**
 * 闭合截面转 a0→a1（弧度；角度从 +x 往 −z 方向转，朝镜头的一面是 270°）。
 * body 是转出来的面，caps 是两头的切面。截面点的间距就是网格的疏密，圆弧要多给几个点。
 */
export function revolve(profile: RY[], a0: number, a1: number, segs = 48) {
  const n = profile.length, pos: number[] = [], idx: number[] = []
  let area = 0; for (let i = 0; i < n; i++) { const a = profile[i], b = profile[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1] }
  const prof = area > 0 ? profile : [...profile].reverse()
  const P = (r: number, y: number, t: number) => [r * Math.cos(t), y, -r * Math.sin(t)]
  for (let i = 0; i < n; i++) {
    const a = prof[i], b = prof[(i + 1) % n]
    if (a[0] < 1e-6 && b[0] < 1e-6) continue
    const base = pos.length / 3
    for (let j = 0; j <= segs; j++) { const t = a0 + (a1 - a0) * j / segs; pos.push(...P(a[0], a[1], t), ...P(b[0], b[1], t)) }
    for (let j = 0; j < segs; j++) { const k = base + j * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
  }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setIndex(idx)
  smooth(body, a0)
  const tris = THREE.ShapeUtils.triangulateShape(prof.map(p => new THREE.Vector2(p[0], p[1])), [])
  const cp: number[] = []
  for (const [t, flip] of [[a0, false], [a1, true]] as const) for (const tr of tris) for (const i of flip ? tr : [tr[0], tr[2], tr[1]]) cp.push(...P(prof[i][0], prof[i][1], t))
  const caps = new THREE.BufferGeometry(); caps.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); caps.computeVertexNormals()
  return { body, caps }
}
/** 法线：夹角小于 35° 的相邻面抹平，大的保持硬棱 */
function smooth(g: THREE.BufferGeometry, a0: number) {
  const p = g.attributes.position, idx = g.index!, F = idx.count / 3, fn: THREE.Vector3[] = [], map = new Map<string, number[]>()
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`
  const np = new Float32Array(F * 9), nn = new Float32Array(F * 9)
  for (let f = 0; f < F; f++) {
    a.fromBufferAttribute(p, idx.getX(f * 3)); b.fromBufferAttribute(p, idx.getX(f * 3 + 1)); c.fromBufferAttribute(p, idx.getX(f * 3 + 2))
    np.set([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], f * 9)
    fn.push(b.sub(a).cross(c.sub(a)).clone())
    for (let k = 0; k < 3; k++) { const q = key(idx.getX(f * 3 + k)); const l = map.get(q); if (l) l.push(f); else map.set(q, [f]) }
  }
  const un = fn.map(v => v.clone().normalize()), s = new THREE.Vector3()
  for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) {
    s.set(0, 0, 0); for (const q of map.get(key(idx.getX(f * 3 + k)))!) if (un[q].dot(un[f]) > 0.82) s.add(fn[q])
    s.normalize(); nn.set([s.x, s.y, s.z], f * 9 + k * 3)
  }
  g.setIndex(null); g.setAttribute('position', new THREE.BufferAttribute(np, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3))
  // 贴图坐标按弧长和高度给，单位是米：贴图自己定几米一张
  const uv = new Float32Array(F * 6)
  for (let f = 0; f < F; f++) {
    const mx = (np[f * 9] + np[f * 9 + 3] + np[f * 9 + 6]) / 3, mz = (np[f * 9 + 2] + np[f * 9 + 5] + np[f * 9 + 8]) / 3; let mid = Math.atan2(-mz, mx); while (mid < a0 - 1e-3) mid += TAU
    for (let k = 0; k < 3; k++) { const x = np[f * 9 + k * 3], z = np[f * 9 + k * 3 + 2], R = Math.hypot(x, z); let t = Math.atan2(-z, x); while (t < mid - Math.PI) t += TAU; while (t > mid + Math.PI) t -= TAU; uv[f * 6 + k * 2] = t * (R > 1 ? Math.round(R) : R); uv[f * 6 + k * 2 + 1] = np[f * 9 + k * 3 + 1] }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/** 圆弧上的一串点：圆心 (cr, cy)、半径 rx、ry，从 a0 度转到 a1 度 */
export const arc = (cr: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 12): RY[] => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + (a1 - a0) * i / n) * DEG; return [Math.max(0, cr + rx * Math.cos(t)), cy + ry * Math.sin(t)] })

/** 沿折线走的一条路，拐角处换成圆弧（弯头）。bend 是拐弯的半径 */
export function route(pts: V3[], bend: number) {
  const v = pts.map(p => new THREE.Vector3(...p)), path = new THREE.CurvePath<THREE.Vector3>()
  let from = v[0].clone()
  for (let i = 1; i < v.length - 1; i++) {
    const a = v[i - 1].clone().sub(v[i]), b = v[i + 1].clone().sub(v[i]), r = Math.min(bend, a.length() * 0.49, b.length() * 0.49)
    const p = v[i].clone().addScaledVector(a.normalize(), r), q = v[i].clone().addScaledVector(b.normalize(), r)
    path.add(new THREE.LineCurve3(from, p)); path.add(new THREE.QuadraticBezierCurve3(p, v[i].clone(), q)); from = q
  }
  path.add(new THREE.LineCurve3(from, v[v.length - 1].clone()))
  return path
}
export const pipe = (pts: V3[], r: number, bend = r * 3, segs = 14) => { const c = route(pts, bend); return new THREE.TubeGeometry(c, Math.max(24, pts.length * 18), r, segs, false) }
export const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q }))!
/** 带倒角的异形板：在 xy 平面里画轮廓，往 z 拉出 depth，中心在 z = 0 */
export function plate(pts: [number, number][], depth: number, bevel = 0.01) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 })
  g.translate(0, 0, -depth / 2 + bevel); return g
}
/** 缓动：先慢后快再慢 */
export const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
