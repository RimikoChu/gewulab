// 拼场景用的通用小零件：确定的伪随机数、按时长走完的动作、缓动、按底面放的方块和圆柱、沿折线走的管子、两点间的杆、
// 顺着一条线流动的光点。写法参照碳循环实验室，复制到这里（不跨目录引用）。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Part } from '@/lab-kit'

export type V3 = [number, number, number]
/** 一个确定的伪随机数发生器：同一个种子每次给出同一串数，画面不会每次刷新都变 */
export const rng = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
/** 五次平滑的缓入缓出 */
export const ease = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * x * (x * (6 * x - 15) + 10) }
/** t 落在 [a, b] 里时从 0 走到 1 */
export const seg = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

/** 一个按时长走完的动作：run() 开始，t 从 0 按真实时间走到 sec，走完调用 onEnd。snap() 直接跳到某处 */
export function useRun(sec: number, onEnd?: () => void) {
  const [t, setT] = useState(0), [busy, setBusy] = useState(false)
  const s = useRef({ t: 0, raf: 0 }), cb = useRef(onEnd); cb.current = onEnd
  const run = () => {
    cancelAnimationFrame(s.current.raf); s.current.t = 0; setT(0); setBusy(true)
    let last = performance.now()
    const f = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now
      s.current.t = Math.min(sec, s.current.t + dt); setT(s.current.t)
      if (s.current.t < sec) s.current.raf = requestAnimationFrame(f); else { setBusy(false); cb.current?.() }
    }
    s.current.raf = requestAnimationFrame(f)
  }
  useEffect(() => () => cancelAnimationFrame(s.current.raf), [])
  return { t, k: t / sec, busy, run, snap: (v: number) => { cancelAnimationFrame(s.current.raf); s.current.t = v; setT(v); setBusy(false) } }
}

/** 一块立方体，按“底面在 y0”放 */
export const box = (x: number, y0: number, z: number, w: number, h: number, d: number, c: string, r?: V3): Part => ({ p: [x, y0 + h / 2, z], s: [w, h, d], c, r })
/** 一根竖的圆柱，底面在 y0 */
export const cyl = (x: number, y0: number, z: number, rad: number, h: number, c: string): Part => ({ p: [x, y0 + h / 2, z], s: [rad, h, rad], c, cyl: true })
/** 两点之间的一根方杆（格构塔的角钢、斜材） */
export function bar(a: V3, b: V3, w: number, c: string): Part {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q)
  return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [w, len, w], c, r: [e.x, e.y, e.z] }
}

/** 沿折线走的管子：拐角处按 bend 的半径圆过去（像真的弯头） */
export function pipeGeo(pts: V3[], r: number, bend = r * 2.6, radial = 14) {
  const P = pts.map(p => new THREE.Vector3(...p)), path = new THREE.CurvePath<THREE.Vector3>()
  let cur = P[0].clone()
  for (let i = 1; i < P.length; i++) {
    const a = P[i], next = P[i + 1]
    if (!next) { path.add(new THREE.LineCurve3(cur, a)); break }
    const d0 = a.clone().sub(P[i - 1]).normalize(), d1 = next.clone().sub(a).normalize()
    const k = Math.min(bend, a.distanceTo(P[i - 1]) / 2, a.distanceTo(next) / 2)
    const p0 = a.clone().addScaledVector(d0, -k), p1 = a.clone().addScaledVector(d1, k)
    path.add(new THREE.LineCurve3(cur, p0)); path.add(new THREE.QuadraticBezierCurve3(p0, a, p1)); cur = p1
  }
  const L = path.getLength()
  return new THREE.TubeGeometry(path, Math.max(8, Math.ceil(L / Math.max(r, 0.05) * 0.5) + P.length * 6), r, radial, false)
}

/** 一条曲线上均匀排开的光点，沿线往前流：rate 是每秒走过多少米，n 个点，size 是点的大小。电流、水流、风线都用它 */
export function Flow({ curve, n, rate, size, color, opacity = 1, on = 1, jitter = 0, seed = 1 }: { curve: THREE.Curve<THREE.Vector3>; n: number; rate: number; size: number; color: string; opacity?: number; on?: number; jitter?: number; seed?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const L = useMemo(() => curve.getLength(), [curve])
  const off = useMemo(() => { const r = rng(seed); return Array.from({ length: n }, () => [(r() - 0.5) * jitter, (r() - 0.5) * jitter, (r() - 0.5) * jitter] as V3) }, [n, jitter, seed])
  const s = useRef(0), m = useMemo(() => new THREE.Matrix4(), []), p = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const im = ref.current; if (!im) return
    s.current = (s.current + Math.min(dt, 0.05) * rate / L) % 1
    for (let i = 0; i < n; i++) {
      const u = (i / n + s.current) % 1
      curve.getPointAt(u, p)
      const fade = Math.min(1, u / 0.06, (1 - u) / 0.06) * on
      m.makeScale(size * fade + 1e-4, size * fade + 1e-4, size * fade + 1e-4).setPosition(p.x + off[i][0], p.y + off[i][1], p.z + off[i][2])
      im.setMatrixAt(i, m)
    }
    im.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>
    <sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} />
  </instancedMesh>
}
