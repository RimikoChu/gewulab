// 草坪试验场上的东西（第 2、4 课和拓展共用）：三座信标塔、贴着草皮的发光圆、候选点上的小旗、一条直线、一块环带。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Beacon } from './parts'
import { BEACONS, type V2 } from './physics'
import { CELL, fieldAt } from './world'

export const BEACON_COLORS = ['#7fe3d4', '#8fb6ff', '#ffc46b']

/** 三座信标塔。flash：每座的闪灯亮度 */
/** s：放大多少倍（示意） */
export function Beacons({ flash = [0, 0, 0], s = 1 }: { flash?: number[]; s?: number }) {
  return <>{BEACONS.map((b, i) => <group key={i} position={fieldAt(b[0], b[1])} scale={s}><Beacon flash={flash[i]} color={flash[i] > 0.02 ? BEACON_COLORS[i] : '#ffffff'} /></group>)}</>
}

/** 贴着草皮的一个圆：圆心是场上的点 c，半径 r（km）。fill：圆内淡淡涂一层；band：往里画一条环带（km，钟差多出的那一段） */
export function FieldCircle({ c, r, color, opacity = 1, width = 0.09, fill = 0, band = 0, bandColor = '#ff8a7a' }: { c: V2; r: number; color: string; opacity?: number; width?: number; fill?: number; band?: number; bandColor?: string }) {
  if (r <= 1e-4) return null
  const p = fieldAt(c[0], c[1], 0.09), R = r * CELL
  return (
    <group position={p} rotation-x={-Math.PI / 2}>
      <mesh renderOrder={4}><ringGeometry args={[Math.max(0, R - width), R + width, 160]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} /></mesh>
      {fill > 0 && <mesh renderOrder={3}><circleGeometry args={[R, 120]} /><meshBasicMaterial color={color} transparent opacity={fill} toneMapped={false} depthWrite={false} /></mesh>}
      {band > 0 && <mesh renderOrder={3} position-z={0.005}><ringGeometry args={[Math.max(0, R - band * CELL), R, 160]} /><meshBasicMaterial color={bandColor} transparent opacity={0.42 * opacity} toneMapped={false} depthWrite={false} /></mesh>}
    </group>
  )
}

/** 场上的一条线段（贴地，发光） */
export function FieldLine({ a, b, color, width = 0.1, opacity = 1 }: { a: V2; b: V2; color: string; width?: number; opacity?: number }) {
  const A = fieldAt(a[0], a[1], 0.1), B = fieldAt(b[0], b[1], 0.1), mid = A.clone().add(B).multiplyScalar(0.5), len = A.distanceTo(B), ang = Math.atan2(-(B.z - A.z), B.x - A.x)
  return <mesh position={mid} rotation={[-Math.PI / 2, 0, ang]} renderOrder={5}><planeGeometry args={[len, width * 2]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} /></mesh>
}

/** 插在候选点上的小旗：down 为真时慢慢倒下 */
export function Flag({ at, color = '#ffe9a8', down = false }: { at: V2; color?: string; down?: boolean }) {
  const g = useRef<THREE.Group>(null), a = useRef(0)
  useFrame((_, dt) => { a.current += ((down ? 1.45 : 0) - a.current) * Math.min(1, dt * 3); if (g.current) g.current.rotation.z = -a.current })
  const cloth = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.7, -0.22); s.lineTo(0, -0.44); s.lineTo(0, 0); return s }, [])
  return (
    <group position={fieldAt(at[0], at[1])}>
      <mesh position-y={0.02} rotation-x={-Math.PI / 2}><circleGeometry args={[0.18, 24]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
      <group ref={g}>
        <mesh position-y={0.8} castShadow><cylinderGeometry args={[0.025, 0.025, 1.6, 8]} /><meshStandardMaterial color="#e9e7e0" metalness={0.6} roughness={0.3} /></mesh>
        <mesh position-y={1.58} castShadow><shapeGeometry args={[cloth]} /><meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.7} emissive={color} emissiveIntensity={0.25} /></mesh>
      </group>
    </group>
  )
}
