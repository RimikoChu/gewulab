// 画在轮面上的标注：线段、虚线、弧（可以一圈圈往外绕）、扇形、点、箭头。坐标是以轮毂为原点的 (x, y)，单位 m。
// 都画在最上层（不被座舱、辐条挡住），颜色不受光照影响。
import { useLayoutEffect, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'

type V2 = [number, number]
const mat = (color: string, opacity = 1) => <meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthTest={false} depthWrite={false} side={THREE.DoubleSide} />

/** 放在轮毂上的一组标注 */
export function OnHub({ at, children }: { at: [number, number, number]; children: ReactNode }) {
  return <group position={at}>{children}</group>
}

/** 一段线 */
export function Bar({ a, b, w = 0.8, color, opacity = 1, order = 20 }: { a: V2; b: V2; w?: number; color: string; opacity?: number; order?: number }) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (l < 1e-3) return null
  return <mesh renderOrder={order} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]} rotation-z={Math.atan2(b[1] - a[1], b[0] - a[0])}><planeGeometry args={[l, w]} />{mat(color, opacity)}</mesh>
}
/** 虚线 */
export function DashBar({ a, b, w = 0.6, color, gap = 3, opacity = 1 }: { a: V2; b: V2; w?: number; color: string; gap?: number; opacity?: number }) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / gap)), out: ReactNode[] = []
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 0.55) / n
    out.push(<Bar key={i} a={[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]} b={[a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]} w={w} color={color} opacity={opacity} />)
  }
  return <group>{out}</group>
}
/** 点 */
export function Spot({ p, r = 1, color, ring = '#0b1014', order = 22 }: { p: V2; r?: number; color: string; ring?: string; order?: number }) {
  return <group position={[p[0], p[1], 0]}>
    <mesh renderOrder={order}><circleGeometry args={[r * 1.35, 28]} />{mat(ring, 0.9)}</mesh>
    <mesh renderOrder={order + 1}><circleGeometry args={[r, 28]} />{mat(color)}</mesh>
  </group>
}
/** 箭头尖：放在 p，指向 dir（弧度） */
export function Tip({ p, dir, size = 2.4, color }: { p: V2; dir: number; size?: number; color: string }) {
  return <mesh renderOrder={23} position={[p[0], p[1], 0]} rotation-z={dir - Math.PI / 2}><coneGeometry args={[size * 0.5, size, 3]} />{mat(color)}</mesh>
}

/**
 * 一段弧：从角 a0 到 a1（弧度，可以超过一圈、可以倒着走）。半径从 r 起，每多走一圈往外挪 step（一圈套一圈）。
 * dashed：画成虚线（负角用）；arrow：末端加箭头
 */
export function Arc({ r, a0, a1, w = 1, step = 0, color, opacity = 1, dashed = false, arrow = false, order = 21 }: { r: number; a0: number; a1: number; w?: number; step?: number; color: string; opacity?: number; dashed?: boolean; arrow?: boolean; order?: number }) {
  const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 0.02))
  const geo = useMemo(() => new THREE.BufferGeometry(), [])
  const rad = (a: number) => r + step * Math.abs(a - a0) / (Math.PI * 2)
  useLayoutEffect(() => {
    const pos: number[] = [], idx: number[] = []
    const dashLen = 2.6 / Math.max(1, r), on = (t: number) => !dashed || (t / dashLen) % 1 < 0.62
    let v = 0
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n
      if (!on((t0 * Math.abs(a1 - a0)))) continue
      const b0 = a0 + (a1 - a0) * t0, b1 = a0 + (a1 - a0) * t1, r0 = rad(b0), r1 = rad(b1)
      pos.push((r0 - w / 2) * Math.cos(b0), (r0 - w / 2) * Math.sin(b0), 0, (r0 + w / 2) * Math.cos(b0), (r0 + w / 2) * Math.sin(b0), 0,
        (r1 - w / 2) * Math.cos(b1), (r1 - w / 2) * Math.sin(b1), 0, (r1 + w / 2) * Math.cos(b1), (r1 + w / 2) * Math.sin(b1), 0)
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeBoundingSphere()
  })
  if (Math.abs(a1 - a0) < 1e-4) return null
  const end = rad(a1), dir = a1 + Math.sign(a1 - a0) * Math.PI / 2
  return <group>
    <mesh geometry={geo} renderOrder={order} frustumCulled={false}>{mat(color, opacity)}</mesh>
    {arrow && <Tip p={[end * Math.cos(a1), end * Math.sin(a1)]} dir={dir} size={w * 3.6} color={color} />}
  </group>
}
/** 扇形（淡淡的填色） */
export function Sector({ r, a0, a1, color, opacity = 0.2, r0 = 0 }: { r: number; a0: number; a1: number; color: string; opacity?: number; r0?: number }) {
  if (Math.abs(a1 - a0) < 1e-4) return null
  return <mesh renderOrder={15}><ringGeometry args={[r0, r, Math.max(8, Math.ceil(Math.abs(a1 - a0) * 40)), 1, Math.min(a0, a1), Math.abs(a1 - a0)]} />{mat(color, opacity)}</mesh>
}

/** 两条基准线：从轮毂射出的四道白色细光束（左、右、上、下），到轮辋为止 */
export function RefLines({ R, w = 0.5, opacity = 0.9 }: { R: number; w?: number; opacity?: number }) {
  return <group>
    <Bar a={[-R, 0]} b={[R, 0]} w={w} color="#ffffff" opacity={opacity} order={18} />
    <Bar a={[0, -R]} b={[0, R]} w={w} color="#ffffff" opacity={opacity} order={18} />
  </group>
}
/** 量一只舱：轴心到舱的半径（橙），舱到水平基准线的竖线（青，正弦），舱到竖直基准线的横线（粉，余弦） */
export function Legs({ p, w = 0.9, radius = true, sin = true, cos = true, sinColor = '#45d6ee', cosColor = '#ff7eb6', opacity = 1 }: { p: V2; w?: number; radius?: boolean; sin?: boolean; cos?: boolean; sinColor?: string; cosColor?: string; opacity?: number }) {
  return <group>
    {radius && <Bar a={[0, 0]} b={p} w={w * 0.9} color="#ff9a3c" opacity={opacity} />}
    {sin && <Bar a={[p[0], 0]} b={p} w={w} color={sinColor} opacity={opacity} order={21} />}
    {cos && <Bar a={[0, p[1]]} b={p} w={w} color={cosColor} opacity={opacity} order={21} />}
    <Spot p={p} r={w * 1.1} color="#ffffff" />
  </group>
}
