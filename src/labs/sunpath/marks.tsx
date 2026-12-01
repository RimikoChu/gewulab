// 画在场景里的标注：一条光线、一段角度弧、一个小亮点。都不受光照、不被遮挡，随时看得清。
import { useMemo } from 'react'
import * as THREE from 'three'

type V3 = [number, number, number]
/** 一条细直线（光线、楼顶到墙脚的那条线） */
export function Line({ from, to, color = '#ffe27a', r = 0.02, opacity = 1 }: { from: V3; to: V3; color?: string; r?: number; opacity?: number }) {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a)
    return { pos: a.clone().add(b).multiplyScalar(0.5), len: d.length(), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) }
  }, [from[0], from[1], from[2], to[0], to[1], to[2]])   // eslint-disable-line react-hooks/exhaustive-deps
  if (len < 1e-4) return null
  return <mesh position={pos} quaternion={quat} renderOrder={5}><cylinderGeometry args={[r, r, len, 8]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthTest={opacity > 0.99} /></mesh>
}
/** 角度弧：圆心 at，从方向 a 转到方向 b（两个方向都是单位向量），半径 r */
export function Arc({ at, a, b, r, color = '#ffe27a', w = 0.02 }: { at: V3; a: V3; b: V3; r: number; color?: string; w?: number }) {
  const geo = useMemo(() => {
    const A = new THREE.Vector3(...a).normalize(), B = new THREE.Vector3(...b).normalize(), ang = A.angleTo(B)
    if (ang < 1e-3) return null
    const ax = A.clone().cross(B).normalize(), pts: THREE.Vector3[] = []
    for (let i = 0; i <= 32; i++) pts.push(A.clone().applyAxisAngle(ax, ang * i / 32).multiplyScalar(r).add(new THREE.Vector3(...at)))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, w, 6, false)
  }, [at[0], at[1], at[2], a[0], a[1], a[2], b[0], b[1], b[2], r, w])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!geo) return null
  return <mesh geometry={geo} renderOrder={6}><meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent /></mesh>
}
/** 一个小亮点 */
export function Dot({ at, r = 0.06, color = '#ffffff' }: { at: V3; r?: number; color?: string }) {
  return <mesh position={at} renderOrder={6}><sphereGeometry args={[r, 16, 12]} /><meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent /></mesh>
}
