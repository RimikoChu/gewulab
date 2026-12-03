// 沿一条曲线走的小颗粒（葡萄糖、激素、水分子）：密度就是“有多少”，变多变少都是慢慢来。还有一次性的“放出一群”。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng, type V3 } from './kit'
import { curveOf } from './sdf'

const M4 = new THREE.Matrix4(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), Q4 = new THREE.Quaternion()
const ball = new THREE.IcosahedronGeometry(1, 2)
export type Path = THREE.Curve<THREE.Vector3> | V3[]
export const asCurve = (p: Path) => Array.isArray(p) ? curveOf(p) : p

/** density：0–1，总数里出现几成；spread：离中线多远；speed：每秒走全程的几分之几；glow：自己发光多少；band：只在全程的哪一段出现 */
export function Flow({ path, n = 40, density = 1, speed = 0.08, size = 0.1, color, spread = 0.15, seed = 1, band = [0, 1], glow = 1.25, geo }: { path: Path; n?: number; density?: number; speed?: number; size?: number; color: string; spread?: number; seed?: number; band?: [number, number]; glow?: number; geo?: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null), cur = useRef(density), t = useRef(0)
  const d = useMemo(() => {
    const c = asCurve(path), N = 160, pts = c.getSpacedPoints(N), fr = c.computeFrenetFrames(N, false), r = rng(seed * 97 + 13)
    return { pts, fr, N, seeds: Array.from({ length: n }, (_, i) => ({ ph: (i + r() * 0.8) / n, a: r() * 6.283, q: Math.sqrt(r()), rank: r(), sp: 0.85 + r() * 0.3 })) }
  }, [JSON.stringify(Array.isArray(path) ? path : 0), path, n, seed])   // eslint-disable-line react-hooks/exhaustive-deps
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow), toneMapped: false }), [color, glow])
  useFrame((_, dt) => {
    const m = ref.current; if (!m) return
    const h = Math.min(dt, 1 / 20); cur.current += (density - cur.current) * (1 - Math.exp(-h / 0.6)); t.current += h * speed
    d.seeds.forEach((s, i) => {
      const u = (((s.ph + t.current * s.sp) % 1) + 1) % 1, v = band[0] + (band[1] - band[0]) * u, k = v * d.N, a = Math.min(d.N - 1, Math.floor(k)), f = k - a
      P3.lerpVectors(d.pts[a], d.pts[a + 1], f).addScaledVector(d.fr.normals[a], Math.cos(s.a + u * 5) * s.q * spread).addScaledVector(d.fr.binormals[a], Math.sin(s.a + u * 5) * s.q * spread)
      const vis = THREE.MathUtils.clamp((cur.current - s.rank) * 14 + 0.5, 0, 1), end = Math.min(1, u * 14, (1 - u) * 14)
      m.setMatrixAt(i, M4.compose(P3, Q4, S3.setScalar(size * vis * end + 1e-5)))
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh key={n} ref={ref} args={[geo ?? ball, mat, n]} frustumCulled={false} renderOrder={4} />
}

/** 一群颗粒从一处到另一处（不循环）：p 由外面给，0 还没出发，1 全到了 */
export function Puff({ from, to, n = 24, p, size = 0.1, color, scatter = 0.5, lift = 0, seed = 3 }: { from: V3; to: V3; n?: number; p: number; size?: number; color: string; scatter?: number; lift?: number; seed?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const s = useMemo(() => { const r = rng(seed * 31 + 7); return Array.from({ length: n }, () => ({ a: [r() - 0.5, r() - 0.5, r() - 0.5].map(x => x * 2 * scatter), b: [r() - 0.5, r() - 0.5, r() - 0.5].map(x => x * 2 * scatter), d: r() * 0.35 })) }, [n, scatter, seed])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.25), toneMapped: false }), [color])
  useFrame(() => {
    const m = ref.current; if (!m) return
    s.forEach((e, i) => {
      const u = THREE.MathUtils.clamp((p - e.d) / 0.65, 0, 1), k = u * u * (3 - 2 * u)
      P3.set(from[0] + e.a[0] + (to[0] + e.b[0] - from[0] - e.a[0]) * k, from[1] + e.a[1] + (to[1] + e.b[1] - from[1] - e.a[1]) * k + Math.sin(k * Math.PI) * lift, from[2] + e.a[2] + (to[2] + e.b[2] - from[2] - e.a[2]) * k)
      m.setMatrixAt(i, M4.compose(P3, Q4, S3.setScalar(p <= 0 || u >= 1 ? 1e-5 : size * Math.min(1, u * 8 + 0.2, (1 - u) * 6))))
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[ball, mat, n]} frustumCulled={false} renderOrder={4} />
}

/** 粗细随位置变的管子 */
export function taper(curve: THREE.Curve<THREE.Vector3>, r: (t: number) => number, segs = 80, radial = 16, open?: [number, number]) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) { curve.getPointAt(i / segs, c); for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r(i / segs)).add(c); p.setXYZ(k, v.x, v.y, v.z) } }
  if (open) {   // 去掉一个角度范围里的面：朝镜头剖开
    const src = g.index!.array, out: number[] = []
    for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const q = j / radial; if (q >= open[0] && q < open[1]) continue; const b = (i * radial + j) * 6; for (let e = 0; e < 6; e++) out.push(src[b + e]) }
    g.setIndex(out)
  }
  g.computeVertexNormals(); return g
}
/** 让管子整体变粗变细：沿法线把顶点推出去，uSwell 是推多少 */
export function swelling(m: THREE.MeshPhysicalMaterial) {
  const u = { uSwell: { value: 0 } }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwell;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * uSwell;') }
  m.customProgramCacheKey = () => 'hormone-swell'
  return { mat: m, u }
}
