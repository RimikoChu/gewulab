// 画在三维空间里的标注：线段、虚线、点、箭头、弧、半透明的平面、直角记号、平行记号。
// 颜色全实验室统一：正在研究的直线橙色，平面青色，法向量和垂线紫色，辅助线白色，截面和展开面琥珀色。
// 坐标按所在的 group 算（工作室里的器材组是 dm，工地上是 m）。默认画在最上层，不被器材挡住。
import { useLayoutEffect, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import type { V3 } from './physics'

export const C = { line: '#ff9a3c', plane: '#45d6ee', normal: '#c08cff', aux: '#ffffff', face: '#f5b53d', x: '#ff5d5d', y: '#5ee07a', z: '#5aa8ff' }

const mat = (color: string, opacity = 1, top = true) => <meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthTest={!top} depthWrite={false} side={THREE.DoubleSide} />
const Y = new THREE.Vector3(0, 1, 0)

/** 一段线：画成细圆杆 */
export function Seg({ a, b, r = 0.03, color, opacity = 1, top = true, order = 20 }: { a: V3; b: V3; r?: number; color: string; opacity?: number; top?: boolean; order?: number }) {
  const { pos, quat, l } = useMemo(() => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p)
    return { pos: p.clone().add(q).multiplyScalar(0.5), l: d.length(), quat: new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize()) }
  }, [a[0], a[1], a[2], b[0], b[1], b[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  if (l < 1e-6) return null
  return <mesh position={pos} quaternion={quat} renderOrder={order}><cylinderGeometry args={[r, r, l, 8, 1, true]} />{mat(color, opacity, top)}</mesh>
}
/** 虚线 */
export function Dash({ a, b, r = 0.02, gap = 0.2, color = C.aux, opacity = 0.9, top = true }: { a: V3; b: V3; r?: number; gap?: number; color?: string; opacity?: number; top?: boolean }) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / gap)), out: ReactNode[] = []
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  for (let i = 0; i < n; i++) out.push(<Seg key={i} a={at(i / n)} b={at((i + 0.55) / n)} r={r} color={color} opacity={opacity} top={top} />)
  return <group>{out}</group>
}
/** 一个点：外圈深色、里面亮色的小球 */
export function Dot({ p, r = 0.06, color, order = 24 }: { p: V3; r?: number; color: string; order?: number }) {
  return <group position={p}>
    <mesh renderOrder={order}><sphereGeometry args={[r * 1.35, 16, 12]} />{mat('#0b1014', 0.85)}</mesh>
    <mesh renderOrder={order + 1}><sphereGeometry args={[r, 16, 12]} />{mat(color)}</mesh>
  </group>
}
/** 箭头：从 a 指向 b */
export function Arrow({ a, b, r = 0.03, color, head = 0.18 }: { a: V3; b: V3; r?: number; color: string; head?: number }) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length()
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize()), [d.x, d.y, d.z])   // eslint-disable-line react-hooks/exhaustive-deps
  if (l < 1e-6) return null
  const h = Math.min(head, l * 0.5), m: V3 = [b[0] - d.x / l * h, b[1] - d.y / l * h, b[2] - d.z / l * h]
  return <group>
    <Seg a={a} b={m} r={r} color={color} order={22} />
    <mesh position={[b[0] - d.x / l * h / 2, b[1] - d.y / l * h / 2, b[2] - d.z / l * h / 2]} quaternion={quat} renderOrder={22}><coneGeometry args={[r * 3, h, 16]} />{mat(color)}</mesh>
  </group>
}

/** 一段弧：圆心 o，u、v 是这个平面里两个互相垂直的单位方向，从 u 转到 v 为正；a0 到 a1 是角（弧度） */
export function Arc({ o, u, v, r, a0 = 0, a1, w = 0.03, color, opacity = 1, fill = 0, order = 21 }: { o: V3; u: V3; v: V3; r: number; a0?: number; a1: number; w?: number; color: string; opacity?: number; fill?: number; order?: number }) {
  const geo = useMemo(() => new THREE.BufferGeometry(), [])
  const fan = useMemo(() => new THREE.BufferGeometry(), [])
  useLayoutEffect(() => {
    const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 0.04)), pos: number[] = [], idx: number[] = [], fp: number[] = [...o], fi: number[] = []
    const at = (rr: number, t: number) => [0, 1, 2].map(k => o[k] + rr * (Math.cos(t) * u[k] + Math.sin(t) * v[k]))
    for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; pos.push(...at(r - w / 2, t), ...at(r + w / 2, t)); fp.push(...at(r, t)); if (i < n) { idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); fi.push(0, i + 1, i + 2) } }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeBoundingSphere()
    fan.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fan.setIndex(fi); fan.computeBoundingSphere()
  })
  if (Math.abs(a1 - a0) < 1e-4) return null
  return <group>
    <mesh geometry={geo} renderOrder={order} frustumCulled={false}>{mat(color, opacity)}</mesh>
    {fill > 0 && <mesh geometry={fan} renderOrder={order - 2} frustumCulled={false}>{mat(color, fill)}</mesh>}
  </group>
}

/** 半透明的平面多边形（顶点按顺序）。edge：沿边描一圈 */
export function Poly({ pts, color, opacity = 0.25, top = false, order = 12, edge, ew = 0.02 }: { pts: V3[]; color: string; opacity?: number; top?: boolean; order?: number; edge?: string; ew?: number }) {
  const geo = useMemo(() => new THREE.BufferGeometry(), [])
  useLayoutEffect(() => {
    const p: number[] = [], idx: number[] = []
    pts.forEach(q => p.push(...q))
    for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1)
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(idx); geo.computeBoundingSphere()
  })
  if (pts.length < 3) return null
  return <group>
    <mesh geometry={geo} renderOrder={order} frustumCulled={false}>{mat(color, opacity, top)}</mesh>
    {edge && pts.map((q, i) => <Seg key={i} a={q} b={pts[(i + 1) % pts.length]} r={ew} color={edge} />)}
  </group>
}

/** 平面向四周渐隐的一大片：中心 o，u、v 是平面里的两个单位方向，半宽 su、sv */
export function FadePlane({ o, u, v, su, sv, color = C.plane, opacity = 0.32 }: { o: V3; u: V3; v: V3; su: number; sv: number; color?: string; opacity?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')!, q = g.createRadialGradient(64, 64, 20, 64, 64, 64)
    q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.6, 'rgba(255,255,255,0.8)'); q.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = q; g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  const m = useMemo(() => {
    const U = new THREE.Vector3(...u), V = new THREE.Vector3(...v), N = U.clone().cross(V)
    return new THREE.Matrix4().makeBasis(U.multiplyScalar(su * 2), V.multiplyScalar(sv * 2), N).setPosition(...o)
  }, [o[0], o[1], o[2], u[0], u[1], u[2], v[0], v[1], v[2], su, sv])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh matrixAutoUpdate={false} matrix={m} renderOrder={11}><planeGeometry args={[1, 1]} /><meshBasicMaterial color={color} alphaMap={tex} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
}

/** 直角记号：角的顶点 o，两条边的单位方向 u、v，边长 s */
export function RightMark({ o, u, v, s = 0.12, color = C.aux, r = 0.012 }: { o: V3; u: V3; v: V3; s?: number; color?: string; r?: number }) {
  const p1: V3 = [o[0] + u[0] * s, o[1] + u[1] * s, o[2] + u[2] * s], p2: V3 = [o[0] + v[0] * s, o[1] + v[1] * s, o[2] + v[2] * s], p3: V3 = [p1[0] + v[0] * s, p1[1] + v[1] * s, p1[2] + v[2] * s]
  return <group><Seg a={p1} b={p3} r={r} color={color} /><Seg a={p2} b={p3} r={r} color={color} /></group>
}
/** 平行记号：在线段 a–b 的中点画两道小斜杠（side 是斜杠伸出的方向） */
export function ParMark({ a, b, side, s = 0.14, color = C.line, r = 0.014, n = 2 }: { a: V3; b: V3; side: V3; s?: number; color?: string; r?: number; n?: number }) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const out: ReactNode[] = []
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * s * 0.55
    const c: V3 = [m[0] + d.x * o, m[1] + d.y * o, m[2] + d.z * o]
    const p: V3 = [c[0] - side[0] * s / 2 - d.x * s * 0.25, c[1] - side[1] * s / 2 - d.y * s * 0.25, c[2] - side[2] * s / 2 - d.z * s * 0.25]
    const q: V3 = [c[0] + side[0] * s / 2 + d.x * s * 0.25, c[1] + side[1] * s / 2 + d.y * s * 0.25, c[2] + side[2] * s / 2 + d.z * s * 0.25]
    out.push(<Seg key={i} a={p} b={q} r={r} color={color} />)
  }
  return <group>{out}</group>
}
