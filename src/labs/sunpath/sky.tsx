// 广场南边立杆上空的“天球”：以杆脚为圆心、半径 9 m 的半个天空。太阳一天走的弧画成一条亮线，整点一个小刻度；
// 地平圈贴着地面一圈，东南西北各一个字（用舞台的标签）。太阳是一只发光的小球，杆影的端点在地上留下一串点。
import { useMemo } from 'react'
import * as THREE from 'three'
import { GNO } from './gnomon'
import { POLE, altitudeAt, shadowTip, sunVector, sunrise, sunset } from './physics'

type V3 = [number, number, number]
/** 天球的半径（m）和圆心（杆脚） */
export const DOME = 9
export const C: V3 = [GNO.x, GNO.top, GNO.z]
/** [东, 北, 上] 方向上天球面的那一点 */
export const onDome = (v: V3, r = DOME): V3 => [C[0] + v[0] * r, C[1] + v[2] * r, C[2] - v[1] * r]
/** 这一刻太阳在天球上的位置 */
export const sunAt = (lat: number, dec: number, hour: number, r = DOME) => onDome(sunVector(lat, dec, hour), r)
/** 这一刻杆影端点在地上的位置；太阳太低（影子太长）时没有 */
export function tipAt(lat: number, dec: number, hour: number): V3 | null {
  if (altitudeAt(lat, dec, hour) < 13) return null
  const [e, n] = shadowTip(lat, dec, hour, POLE)
  return [C[0] + e, C[1] + 0.012, C[2] - n]
}
/** 一天里太阳在地平线以上的时段：极昼时整天，极夜时没有 */
export function daySpan(lat: number, dec: number): [number, number] | null {
  const r = sunrise(lat, dec), s = sunset(lat, dec)
  if (s - r < 0.01) return null
  return [r, s]
}

/** 一条弧：from 到 to 时，太阳走过的那一段（可以跨过午夜：to 大于 24） */
export function SunArc({ lat, dec, from, to, color, w = 0.07, opacity = 1, ticks = true }: { lat: number; dec: number; from: number; to: number; color: string; w?: number; opacity?: number; ticks?: boolean }) {
  const geo = useMemo(() => {
    if (to - from < 0.02) return null
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 96; i++) pts.push(new THREE.Vector3(...sunAt(lat, dec, from + (to - from) * i / 96)))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, w, 8, false)
  }, [lat, dec, from, to, w])
  const hours = useMemo(() => { const o: V3[] = []; for (let h = Math.ceil(from); h <= to; h++) o.push(sunAt(lat, dec, h)); return o }, [lat, dec, from, to])
  if (!geo) return null
  return <group>
    <mesh geometry={geo}><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={opacity >= 1} /></mesh>
    {ticks && hours.map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[w * 2.3, 12, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={opacity} toneMapped={false} /></mesh>)}
  </group>
}

/** 地平圈：一圈细线，每 15° 一个短刻度，东南西北各一根长一点的 */
export function Horizon() {
  const ticks = useMemo(() => Array.from({ length: 24 }, (_, i) => i * 15), [])
  return <group position={[C[0], 0.06, C[2]]}>
    <mesh rotation-x={-Math.PI / 2}><ringGeometry args={[DOME - 0.06, DOME + 0.06, 192]} /><meshBasicMaterial color="#f3efe4" toneMapped={false} transparent opacity={0.9} /></mesh>
    {ticks.map(a => { const r = a * Math.PI / 180, big = a % 90 === 0; return <mesh key={a} position={[Math.sin(r) * DOME, 0, -Math.cos(r) * DOME]} rotation-y={-r}><boxGeometry args={[0.08, 0.04, big ? 1.4 : 0.6]} /><meshBasicMaterial color={big ? '#ffd24a' : '#f3efe4'} toneMapped={false} /></mesh> })}
  </group>
}

/** 太阳：一只发光的小球，外面一圈淡淡的光晕 */
export function SunBall({ at, r = 0.55 }: { at: V3; r?: number }) {
  return <group position={at}>
    <mesh><sphereGeometry args={[r, 32, 24]} /><meshBasicMaterial color="#fff3c4" toneMapped={false} /></mesh>
    <mesh><sphereGeometry args={[r * 1.8, 32, 24]} /><meshBasicMaterial color="#ffcf6a" transparent opacity={0.22} toneMapped={false} depthWrite={false} /></mesh>
  </group>
}

/** 杆影端点留下的一串点 */
export function Trail({ pts, color }: { pts: V3[]; color: string }) {
  return <group>{pts.map((p, i) => <mesh key={i} position={p} rotation-x={-Math.PI / 2}><circleGeometry args={[0.18, 20]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>)}</group>
}
