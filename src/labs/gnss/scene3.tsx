// 卫星定位 · 第 3 课的三维场景：太空里的地球和三颗导航卫星（卫星位置是示意的，卫星画大了）。
// 每颗卫星张开一个半透明的球面，半径是它到手机的距离；两个球面交出一个亮圈，三个球面交出两个亮点，一个在华北的地面上，一个远在太空。
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { NavSat } from './craft'
import { Beam, Circle3, Dot, Seg, Shell, ecef } from './earth'
import { PHONE, SATS, norm3, satRange, type V3 } from './physics'
import { KM, SPACE, ST, type Want } from './world'
import { km } from './fmt'

export const SAT_COLORS = ['#7fe3d4', '#8fb6ff', '#ffc46b', '#ff9fb6']
/** 地心直角坐标（km）→ 世界里的位置 */
export const W = (p: V3) => ecef(p, KM).add(ST.earth)
export const SATW = SATS.map(W)

/** 太空里的卫星：对着地心，按 s 缩放（示意） */
export function SatAt({ i, s = 1.0, glow = 0, dim = false }: { i: number; s?: number; glow?: number; dim?: boolean }) {
  return (
    <group position={SATW[i]} onUpdate={g => g.lookAt(ST.earth)}>
      <group scale={s}><NavSat glow={glow} tint={dim ? '#8d7a52' : '#d8a443'} /></group>
    </group>
  )
}
/** 手机所在的地方：地面上一个亮点 */
export const PW = W(PHONE)

export const VIEW3: [number, number] = [-2.55, 0.5]
const TARGET = ST.earth.clone().add(new THREE.Vector3(-4, 5, -6))
const SPAN: [number, number] = [50, 40]
const NEAR = PW.clone().add(new THREE.Vector3(-1, 1.2, -0.8))
const NEAR_SPAN: [number, number] = [26, 18]

export default function Scene3({ radii, circle, points, picked, close }: {
  /** 三个球面现在的半径（km），没张开的是 0 */ radii: number[]
  /** 1、2 号球面交出的圆（km） */ circle: { center: V3; normal: V3; radius: number } | null
  /** 三个球面的两个交点 */ points: V3[]
  picked: boolean
  close: boolean
}) {
  const E = ST.earth
  const pts = points.map(W)
  const labels: Label[] = [
    ...SATW.slice(0, 3).map((p, i) => ({ id: `s${i}`, at: [p.x + 2.4, p.y + 1.2, p.z] as [number, number, number], className: 'scene-name -translate-y-1/2', children: `${i + 1} 号卫星` })),
    ...SATW.slice(0, 3).map((p, i) => ({ id: `r${i}`, at: [p.x, p.y - 2.2, p.z] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: radii[i] > 0 && !close ? 1 : 0, background: SAT_COLORS[i], color: '#10151a' }, children: <>半径 {km(radii[i], 0)} km</> })),
    ...pts.map((p, i) => ({ id: `p${i}`, at: [p.x + 1.4, p.y + 0.6, p.z] as [number, number, number], className: (i === 0 && picked ? 'scene-tag key' : 'scene-tag') + ' -translate-y-full transition-opacity', style: { opacity: close && i === 1 ? 0 : 1 }, children: i === 0 && picked ? <><small>手机</small>北纬 40°，东经 116°</> : <><small>离地心</small>{km(norm3(points[i]), 0)} km</> })),
    { id: 'earth', at: [E.x, E.y - 11, E.z] as [number, number, number], ax: 0.5, name: true, className: 'scene-name', children: '地球（卫星画大了，示意）' },
  ]
  if (circle) { const c = W(circle.center); labels.push({ id: 'ring', at: [c.x, c.y + circle.radius / KM * 0.2, c.z], ax: 0.5, className: 'scene-name -translate-y-1/2 transition-opacity', style: { opacity: points.length || close ? 0 : 1 }, children: '两个球面交出一个圆' }) }
  const want: Want = { space: true, spin: 0, night: 1 }
  return (
    <LabStage<Want> labels={labels} target={close ? NEAR : TARGET} span={close ? NEAR_SPAN : SPAN} view={VIEW3} {...SPACE} world={want}>
      {[0, 1, 2].map(i => <SatAt key={i} i={i} />)}
      {/* 每颗卫星到手机的一条虚线：距离已经量出来了，还不知道手机在哪儿 */}
      {!close && [0, 1, 2].map(i => <Seg key={`l${i}`} a={SATW[i]} b={PW} color={SAT_COLORS[i]} opacity={radii[i] > 0 ? 0.3 : 0.65} dash={1.2} />)}
      <Dot at={PW} size={close ? 0.6 : 1.6} color="#7fe3d4" front />
      {/* 还没张开时，1 号卫星的球面先淡淡地显出来 */}
      {radii[0] === 0 && !close && <Shell at={SATW[0]} r={satRange(0) / KM} color={SAT_COLORS[0]} opacity={0.13} grid={0.3} />}
      {radii.map((r, i) => <Shell key={i} at={SATW[i]} r={r / KM} color={SAT_COLORS[i]} opacity={close ? 0.14 : 0.24} grid={0.35} />)}
      {circle && <Circle3 center={W(circle.center)} normal={new THREE.Vector3(...ecefDir(circle.normal))} r={circle.radius / KM} color="#ffffff" width={close ? 0.06 : 0.16} opacity={0.95} />}
      {pts.map((p, i) => <Dot key={i} at={p} size={close ? 1.2 : 3.4} color={i === 0 ? '#ffe9a8' : '#ffffff'} front />)}
      {pts.map((p, i) => <Beam key={`b${i}`} a={E} b={p} r={close ? 0.03 : 0.1} color={i === 0 ? '#ffe9a8' : '#c9d4e6'} opacity={0.7} />)}
      {picked && <group position={PW} onUpdate={g => g.lookAt(E.clone().multiplyScalar(2).sub(PW))}>
        <mesh position-z={0.5} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.025, 0.025, 1, 8]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>
        <mesh position-z={1.05} rotation-x={Math.PI / 2}><coneGeometry args={[0.12, 0.25, 16]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>
      </group>}
    </LabStage>
  )
}
/** 地心直角坐标里的方向 → 场景里的方向 */
export const ecefDir = ([x, y, z]: V3): [number, number, number] => [x, z, -y]
