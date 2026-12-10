// 卫星定位 · 第 6 课的三维场景：机房里大屏前一只切掉一块的地球（北半球东经 0°–116° 那一块拿掉了，露出赤道面和两片经线面），
// 三根坐标轴从地心伸出来；从地心到手机拉一条线，量出经度角、纬度角和离地心的距离。之后镜头到门外的观测墩，手机往东、往北各挪 10 m。
import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { Phone, Plinth, type Screen } from './parts'
import { ForceArrow } from '@/lab-kit'
import { Circle3 } from './earth'
import { HOME } from './physics'
import { GROUND, INDOOR, ST } from './world'
import { GrabRing, useOnce, usePlaneDrag } from './drag'

export type Spot6 = 'globe' | 'pier' | 'top'
const GR = 2.2
/** 地球模型的中心：机房里大屏前 */
export const GC = ST.room.clone().add(new THREE.Vector3(-6.8, 2.75, 0))
const rad = (d: number) => d * Math.PI / 180
/** 纬度、经度 → 模型上的方向（场景里：x 指本初子午线，y 指北极，−z 指东经 90°） */
const dir = (lat: number, lon: number) => new THREE.Vector3(Math.cos(rad(lat)) * Math.cos(rad(lon)), Math.sin(rad(lat)), -Math.cos(rad(lat)) * Math.sin(rad(lon)))
const CUT = HOME.lon

/** 球面网格：经纬方向各 2° 一格，北半球东经 0°–116° 那一块不画 */
function cutSphere(r: number) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], NL = 180, NT = 90
  for (let j = 0; j <= NT; j++) for (let i = 0; i <= NL; i++) {
    const lon = -180 + i * 2, lat = -90 + j * 2, v = dir(lat, lon)
    pos.push(v.x * r, v.y * r, v.z * r); nor.push(v.x, v.y, v.z); uv.push(i / NL, j / NT)
  }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NL; i++) {
    const lon = -180 + i * 2 + 1, lat = -90 + j * 2 + 1
    if (lat > 0 && lon > 0 && lon < CUT) continue
    const a = j * (NL + 1) + i, b = a + 1, c = a + NL + 1, d = c + 1
    idx.push(a, b, d, a, d, c)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  return g
}
/** 剖面：地壳、地幔、外核、内核的示意色（不标名称） */
function layersTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!, q = g.createRadialGradient(256, 256, 0, 256, 256, 256)
  q.addColorStop(0, '#fff1a8'); q.addColorStop(0.18, '#ffd36a'); q.addColorStop(0.2, '#f0a040'); q.addColorStop(0.54, '#d9792f'); q.addColorStop(0.56, '#b8532e')
  q.addColorStop(0.95, '#8a3d2c'); q.addColorStop(0.965, '#6b4b36'); q.addColorStop(1, '#5a4636')
  g.fillStyle = q; g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
/** 一个扇形（角度），贴在某个平面上：plane 'eq' 在赤道面里从经度 0 转到 a；'mer' 在东经 116° 的经线面里从赤道转到 a */
function Sector({ a, plane, r, color }: { a: number; plane: 'eq' | 'mer'; r: number; color: string }) {
  const rot: [number, number, number] = plane === 'eq' ? [-Math.PI / 2, 0, 0] : [0, rad(CUT), 0]
  return (
    <group rotation={rot}>
      <mesh renderOrder={6}><circleGeometry args={[r, 48, 0, rad(a)]} /><meshBasicMaterial color={color} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      <mesh renderOrder={7}><ringGeometry args={[r - 0.025, r + 0.025, 48, 1, 0, rad(a)]} /><meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </group>
  )
}

export function CutGlobe({ step, rings }: { step: number; rings: boolean }) {
  const day = useTexture('/assets/tex/earth_day.jpg')
  const map = useMemo(() => { const t = day.clone(); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }, [day])
  const geo = useMemo(() => cutSphere(GR), [])
  const lay = useMemo(layersTex, [])
  const P = dir(HOME.lat, HOME.lon)
  const face = <meshStandardMaterial map={lay} roughness={0.7} side={THREE.DoubleSide} />
  return (
    <group position={GC}>
      <mesh geometry={geo} castShadow><meshStandardMaterial map={map} roughness={0.75} emissive="#0b1a2a" side={THREE.DoubleSide} /></mesh>
      {/* 三片剖面：赤道面的扇形、经度 0° 和 116° 的四分之一圆 */}
      <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[GR, 64, 0, rad(CUT)]} />{face}</mesh>
      <mesh rotation-y={0}><circleGeometry args={[GR, 48, 0, Math.PI / 2]} />{face}</mesh>
      <mesh rotation-y={rad(CUT)}><circleGeometry args={[GR, 48, 0, Math.PI / 2]} />{face}</mesh>
      {/* 坐标轴 */}
      <ForceArrow tip={[GR + 1.1, 0, 0]} dir={[1, 0, 0]} len={GR + 1.1} color="#ff8a7a" thick={0.35} />
      <ForceArrow tip={[0, 0, -(GR + 1.1)]} dir={[0, 0, -1]} len={GR + 1.1} color="#9be08a" thick={0.35} />
      <ForceArrow tip={[0, GR + 1.1, 0]} dir={[0, 1, 0]} len={GR + 1.1} color="#8fb6ff" thick={0.35} />
      {/* 地心到手机的连线，伸出地面的一小段（放大了） */}
      <mesh position={P.clone().multiplyScalar((GR + 0.25) / 2)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), P)} renderOrder={8}><cylinderGeometry args={[0.025, 0.025, GR + 0.25, 10]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} depthTest={false} transparent /></mesh>
      {step >= 3 && <mesh position={P.clone().multiplyScalar(GR + 0.125)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), P)} renderOrder={9}><cylinderGeometry args={[0.05, 0.05, 0.25, 10]} /><meshBasicMaterial color="#ff8a7a" toneMapped={false} depthTest={false} transparent /></mesh>}
      <mesh position={P.clone().multiplyScalar(GR + 0.27)}><sphereGeometry args={[0.07, 16, 12]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>
      {/* 连线在赤道面上的投影 */}
      {step >= 1 && <mesh position={new THREE.Vector3(Math.cos(rad(CUT)), 0, -Math.sin(rad(CUT))).multiplyScalar(GR / 2)} rotation-y={rad(CUT)} renderOrder={8}><boxGeometry args={[GR, 0.02, 0.02]} /><meshBasicMaterial color="#7fe3d4" toneMapped={false} /></mesh>}
      {step >= 1 && <Sector a={CUT} plane="eq" r={0.9} color="#7fe3d4" />}
      {step >= 2 && <Sector a={HOME.lat} plane="mer" r={1.25} color="#ffc46b" />}
      {/* 赤道和北纬 40° 的纬线圈 */}
      {rings && <>
        <Circle3 center={new THREE.Vector3(0, 0, 0)} normal={new THREE.Vector3(0, 1, 0)} r={GR + 0.01} color="#ffffff" width={0.02} />
        <Circle3 center={new THREE.Vector3(0, GR * Math.sin(rad(40)), 0)} normal={new THREE.Vector3(0, 1, 0)} r={GR * Math.cos(rad(40)) + 0.01} color="#ffc46b" width={0.02} />
      </>}
      {/* 底座 */}
      <mesh position-y={-GR - 0.35}><cylinderGeometry args={[0.6, 0.8, 0.12, 40]} /><meshStandardMaterial color="#2a2e33" metalness={0.7} roughness={0.35} /></mesh>
    </group>
  )
}

/** 门外观测墩旁：手机往东、往北挪的那两条 10 m 标线 */
const PH0 = ST.pier.clone().add(new THREE.Vector3(1.8, 0, 0))
export const phoneAt = (e: number, n: number) => PH0.clone().add(new THREE.Vector3(e, 0, -n))
function Marks() {
  const paint = <meshBasicMaterial color="#f4f1e4" toneMapped={false} />
  return (
    <group>
      <mesh position={phoneAt(5, 0).setY(0.04)} rotation-x={-Math.PI / 2}><planeGeometry args={[10, 0.12]} />{paint}</mesh>
      <mesh position={phoneAt(10, 5).setY(0.04)} rotation-x={-Math.PI / 2}><planeGeometry args={[0.12, 10]} />{paint}</mesh>
      {Array.from({ length: 11 }, (_, k) => <mesh key={k} position={phoneAt(k, 0).setY(0.04)} rotation-x={-Math.PI / 2}><planeGeometry args={[0.06, k % 5 ? 0.4 : 0.8]} />{paint}</mesh>)}
      {Array.from({ length: 11 }, (_, k) => <mesh key={`n${k}`} position={phoneAt(10, k).setY(0.04)} rotation-x={-Math.PI / 2}><planeGeometry args={[k % 5 ? 0.4 : 0.8, 0.06]} />{paint}</mesh>)}
    </group>
  )
}

const SHOT: Record<Spot6, { target: THREE.Vector3; span: [number, number]; view: [number, number] }> = {
  globe: { target: GC.clone().add(new THREE.Vector3(0.6, 0.1, -0.6)), span: [7.6, 6.4], view: [Math.PI / 2 - 0.55, 0.15] },
  pier: { target: phoneAt(4.2, 4).setY(1.2), span: [19, 12], view: [-0.3, 0.6] },
  top: { target: GC.clone().add(new THREE.Vector3(0.4, 0.3, -0.5)), span: [7.4, 6.4], view: [Math.PI / 2 - 0.7, 0.16] },
}

/** 门外的手机可以直接拖：指针落在地面上的点换成“往东几米、往北几米” */
function DragPhone6({ at, screen, on, dragging, onDrag, onStart, onEnd }: { at: THREE.Vector3; screen: Screen; on: boolean; dragging: boolean; onDrag: (e: number, n: number) => void; onStart: () => void; onEnd: () => void }) {
  const grab = usePlaneDrag(1.2, p => onDrag(p.x - PH0.x, -(p.z - PH0.z)), onStart, onEnd)
  return (
    <group position={at}>
      {on && <GrabRing r={1.1} on={!dragging} />}
      <group rotation-y={0.35} position-y={dragging ? 0.3 : 0}>
        <Plinth />
        <group position-y={0.24}><Phone screen={screen} /></group>
        {on && <mesh position-y={1.5} {...grab}><boxGeometry args={[2, 3.2, 1.6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
      </group>
    </group>
  )
}

export default function Scene6({ spot, step, phone, screen, readout, rings, txt, dragging, onDragStart, onDrag, onDragEnd }: { spot: Spot6; step: number; phone: [number, number]; screen: Screen; readout: string; rings: boolean; dragging: boolean; onDragStart: () => void; onDrag: (e: number, n: number) => void; onDragEnd: () => void; txt: { lon: string; lat: string; r: string; h: string; eq: string; l40: string } }) {
  const S = SHOT[spot], P = dir(HOME.lat, HOME.lon).multiplyScalar(GR + 0.3).add(GC)
  const lonA = new THREE.Vector3(Math.cos(rad(58)), 0, -Math.sin(rad(58))).multiplyScalar(1.15).add(GC)
  const latA = dir(20, CUT).multiplyScalar(1.5).add(GC)
  const ph = phoneAt(phone[0], phone[1])
  const [tip, used] = useOnce('gewu:gnss:6:drag')
  const labels: Label[] = spot === 'pier' ? [
    { id: 'pier', at: [ST.pier.x - 0.4, 1.6, ST.pier.z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '观测墩：坐标早已测准的点' },
    { id: 'e', at: phoneAt(10, 0).setY(0.2).toArray() as [number, number, number], ax: 0.5, className: 'scene-name', children: '往东 10 m' },
    { id: 'n', at: phoneAt(10.6, 10).setY(0.2).toArray() as [number, number, number], className: 'scene-name -translate-y-1/2', children: '往北 10 m' },
    { id: 'read', at: [ph.x + 0.9, 3.4, ph.z], className: 'scene-tag key -translate-y-full', children: readout },
    ...(tip && !dragging ? [{ id: 'tip', at: [ph.x, 4.6, ph.z] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: '按住手机拖一拖' }] : []),
  ] : [
    { id: 'x', at: [GC.x + GR + 1.25, GC.y, GC.z], className: 'scene-tag -translate-y-1/2', children: <span className="font-formula italic">x</span> },
    { id: 'y', at: [GC.x, GC.y, GC.z - GR - 1.3], className: 'scene-tag -translate-y-1/2', children: <span className="font-formula italic">y</span> },
    { id: 'z', at: [GC.x, GC.y + GR + 1.25, GC.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><span className="font-formula italic">z</span><small className="ml-1.5">北极</small></> },
    { id: 'P', at: [P.x + 0.2, P.y + 0.1, P.z], className: 'scene-tag -translate-y-full', children: <><small>手机</small>{step >= 3 ? `离地心 ${txt.r} km` : ''}</> },
    { id: 'lon', at: [lonA.x, lonA.y + 0.05, lonA.z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: step >= 1 && spot === 'globe' ? 1 : 0, background: '#7fe3d4', color: '#10151a' }, children: <><small style={{ color: '#10151a99' }}>经度</small>东经 {txt.lon}°</> },
    { id: 'lat', at: [latA.x, latA.y, latA.z], className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: step >= 2 && spot === 'globe' ? 1 : 0, background: '#ffc46b', color: '#10151a' }, children: <><small style={{ color: '#10151a99' }}>纬度</small>北纬 {txt.lat}°</> },
    { id: 'h', at: [P.x + 0.2, P.y + 0.5, P.z], className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: step >= 3 && spot === 'globe' ? 1 : 0 }, children: <><small>伸出地面</small><span style={{ color: '#d4402c' }}>{txt.h} m（画长了）</span></> },
    { id: 'eq', at: [GC.x + GR * 0.3, GC.y - 0.1, GC.z + GR + 0.1], className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: rings ? 1 : 0 }, children: <><small>赤道上经度 1°</small>{txt.eq} km</> },
    { id: 'l40', at: [GC.x + GR * 0.25, GC.y + GR * 0.64 + 0.1, GC.z + GR * 0.77 + 0.1], className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: rings ? 1 : 0, background: '#ffc46b', color: '#10151a' }, children: <><small style={{ color: '#10151a99' }}>北纬 40° 上经度 1°</small>{txt.l40} km</> },
  ]
  const room = spot !== 'pier'
  return (
    <LabStage labels={labels} target={S.target} span={S.span} view={S.view} {...(room ? INDOOR : GROUND)}>
      <CutGlobe step={step} rings={rings} />
      {room && <pointLight position={GC.clone().add(new THREE.Vector3(4, 3, 2))} intensity={20} distance={12} decay={1.4} color="#fff3e0" />}
      <Marks />
      <DragPhone6 at={ph} screen={screen} on={spot === 'pier'} dragging={dragging} onDrag={onDrag} onStart={() => { used(); onDragStart() }} onEnd={onDragEnd} />
      {/* 拖的时候，地上画出往东、往北各走了多远 */}
      {spot === 'pier' && (phone[0] > 0.05 || phone[1] > 0.05) && <>
        <mesh position={phoneAt(phone[0] / 2, 0).setY(0.05)} rotation-x={-Math.PI / 2} renderOrder={5}><planeGeometry args={[Math.max(0.01, phone[0]), 0.2]} /><meshBasicMaterial color="#7fe3d4" toneMapped={false} /></mesh>
        <mesh position={phoneAt(phone[0], phone[1] / 2).setY(0.05)} rotation-x={-Math.PI / 2} renderOrder={5}><planeGeometry args={[0.2, Math.max(0.01, phone[1])]} /><meshBasicMaterial color="#ffc46b" toneMapped={false} /></mesh>
      </>}
    </LabStage>
  )
}
