// 卫星定位 · 拓展课的三维场景：三处。
// 钟：机房里一排原子钟机柜，上方并排两块屏，一块是地面的钟，一块是按星上的钟走的。
// 差分：机房屋顶上的基准站天线，草坪上那部手机；偏开的定位点被减掉差值后挪回手机脚下。
// 短报文：山北面海上一条渔船，报文经天上的卫星（高度压缩了，示意）传到地面站的天线。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { LabStage, Led, Metal, type Label } from '@/lab-kit'
import { NavSat } from './craft'
import { Beam, Dot } from './earth'
import { Phone, Plinth, SurveyAntenna, type Screen } from './parts'
import { GROUND, INDOOR, ROOM, ST } from './world'

export type Topic = 'clock' | 'diff' | 'msg'
const RACKS = ST.room.clone().add(new THREE.Vector3(-7, 0, -6))
export const ROOF_ANT = ST.room.clone().add(new THREE.Vector3(7, ROOM.h, 3.5))
const PHX = new THREE.Vector3(-22, 0, 8)
const BOAT = ST.sea.clone().add(new THREE.Vector3(-20, 0, 40))
const DISH = new THREE.Vector3(-24, 9, -54)
const GSAT = BOAT.clone().add(new THREE.Vector3(30, 95, 70))
const SHOT: Record<Topic, { target: THREE.Vector3; span: [number, number]; view: [number, number] }> = {
  clock: { target: RACKS.clone().add(new THREE.Vector3(0.6, 2.1, 0.5)), span: [5.6, 3.8], view: [0.2, 0.08] },
  diff: { target: ROOF_ANT.clone().lerp(PHX, 0.5).add(new THREE.Vector3(0, 0.5, 0)), span: [26, 14], view: [0.35, 0.42] },
  msg: { target: BOAT.clone().add(new THREE.Vector3(14, 46, 30)), span: [150, 110], view: [-0.85, 0.14] },
}

/** 渔船：船壳、驾驶室、桅杆和绞车 */
function Boat() {
  const hull = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-9, 0.5); s.lineTo(-8.4, -1.4); s.lineTo(7, -1.4); s.quadraticCurveTo(9.5, -0.6, 10.5, 1.8); s.lineTo(-9, 1.6); s.lineTo(-9, 0.5)
    return new THREE.ExtrudeGeometry(s, { depth: 5.2, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2 }).translate(0, 0, -2.6)
  }, [])
  return (
    <group>
      <mesh geometry={hull} castShadow><meshStandardMaterial color="#2f5f8a" roughness={0.6} /></mesh>
      <mesh position={[0.5, 1.75, 0]}><boxGeometry args={[18.5, 0.15, 5.4]} /><meshStandardMaterial color="#c9c3b5" roughness={0.8} /></mesh>
      <RoundedBox args={[4.5, 3.2, 4]} radius={0.15} position={[-4.5, 3.4, 0]} castShadow><meshStandardMaterial color="#f1efe8" roughness={0.6} /></RoundedBox>
      <mesh position={[-2.24, 4.2, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[3.4, 1.0]} /><meshStandardMaterial color="#20303a" metalness={0.5} roughness={0.1} /></mesh>
      <mesh position={[2, 6, 0]} castShadow><cylinderGeometry args={[0.12, 0.15, 8.5, 10]} /><Metal kind="steel" /></mesh>
      <mesh position={[5, 4.5, 0]} rotation-z={-0.8}><cylinderGeometry args={[0.07, 0.07, 6, 8]} /><Metal kind="steel" /></mesh>
      <mesh position={[-4.5, 5.25, 0]}><cylinderGeometry args={[0.35, 0.35, 0.5, 20]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>
    </group>
  )
}

export default function SceneX({ topic, days, clocks, dist, diff, sub, msg, screen }: {
  topic: Topic; days: string; clocks: [string, string]; dist: string | null; diff: string | null; sub: number; msg: number; screen: Screen
}) {
  const S = SHOT[topic]
  const fixAt = PHX.clone().add(new THREE.Vector3(4.2 * (1 - sub), 0.3, -1.5 * (1 - sub)))
  const labels: Label[] = []
  if (topic === 'clock') labels.push(
    { id: 'g', at: [RACKS.x - 0.9, 3.55, RACKS.z + 0.6], ax: 0.5, className: 'scene-name -translate-y-full', children: '地面的钟' },
    { id: 's', at: [RACKS.x + 1.6, 3.55, RACKS.z + 0.6], ax: 0.5, className: 'scene-name -translate-y-full', children: '按星上的钟走（模拟）' },
    { id: 'd', at: [RACKS.x + 0.35, 2.4, RACKS.z + 0.8], ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>星上的钟快了</small>{days}</> },
  )
  if (dist && topic === 'clock') labels.push({ id: 'km', at: [RACKS.x + 0.35, 1.7, RACKS.z + 0.8], ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { background: '#ffb4a8', color: '#3a0d06' }, children: <><small style={{ color: '#3a0d0699' }}>不修正，一天下来距离差</small>{dist}</> })
  if (topic === 'diff') labels.push(
    { id: 'ant', at: [ROOF_ANT.x, ROOF_ANT.y + 1.3, ROOF_ANT.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>基准站</small>{diff ?? '位置早已测准'}</> },
    { id: 'fix', at: [fixAt.x + 0.8, 0.6, fixAt.z], className: 'scene-tag -translate-y-1/2', style: { background: sub > 0.99 ? '#35c7b3' : '#ffb4a8', color: '#10151a' }, children: sub > 0.99 ? '减掉差值：回到手机脚下' : '手机定出的点（偏开了）' },
  )
  if (topic === 'msg') labels.push(
    { id: 'boat', at: [BOAT.x, BOAT.y + 12, BOAT.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>远海的渔船</small>没有手机信号</> },
    { id: 'sat', at: [GSAT.x + 16, GSAT.y, GSAT.z], className: 'scene-name -translate-y-1/2', children: '北斗卫星（高度压缩了，示意）' },
    { id: 'st', at: [DISH.x, DISH.y + 8, DISH.z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: msg >= 1 ? 1 : 0.4 }, children: <><small>地面站</small>{msg >= 1 ? '收到报文：位置和情况' : '等报文'}</> },
  )
  // 报文的小亮点：前一半从船到卫星，后一半从卫星到地面站
  const pulse = msg <= 0 ? null : msg < 0.5 ? BOAT.clone().add(new THREE.Vector3(0, 8, 0)).lerp(GSAT, msg * 2) : GSAT.clone().lerp(DISH, Math.min(1, (msg - 0.5) * 2))
  return (
    <LabStage labels={labels} target={S.target} span={S.span} view={S.view} {...(topic === 'clock' ? INDOOR : GROUND)} {...(topic === 'msg' ? { fog: [1500, 6000] as [number, number] } : {})}>
      {topic === 'clock' && <group position={RACKS}>
        {/* 两块并排的屏 */}
        {([[-0.9, clocks[0]], [1.6, clocks[1]]] as [number, string][]).map(([x, t], i) => (
          <group key={i} position={[x, 3.15, 0.6]}>
            <RoundedBox args={[2.3, 0.62, 0.08]} radius={0.03}><meshStandardMaterial color="#1a1d21" metalness={0.6} roughness={0.4} /></RoundedBox>
            <Led text={t} w={2.1} h={0.5} position={[0, 0, 0.045]} />
          </group>
        ))}
      </group>}
      {topic === 'diff' && <>
        <group position={ROOF_ANT}>
          <mesh position-y={0.4}><cylinderGeometry args={[0.05, 0.05, 0.8, 12]} /><Metal kind="stainless" grain="brushed" /></mesh>
          <mesh position-y={0.04}><cylinderGeometry args={[0.3, 0.3, 0.08, 24]} /><Metal kind="steel" /></mesh>
          <group position-y={0.85}><SurveyAntenna /></group>
        </group>
        <group position={PHX} rotation-y={0.35}><Plinth /><group position-y={0.24}><Phone screen={screen} /></group></group>
        <Dot at={fixAt} size={1.6} color={sub > 0.99 ? '#7fe3d4' : '#ff8a7a'} front />
        {diff && <Beam a={ROOF_ANT.clone().add(new THREE.Vector3(0, 1.1, 0))} b={PHX.clone().add(new THREE.Vector3(0, 3.1, 0))} r={0.05} color="#ffe9a8" opacity={0.7} />}
      </>}
      {topic === 'msg' && <>
        <group position={BOAT} rotation-y={0.6} scale={2.2}><Boat /></group>
        <group position={GSAT} onUpdate={g => g.lookAt(BOAT)}><group scale={2.2}><NavSat glow={msg > 0.45 && msg < 0.55 ? 1 : 0} /></group></group>
        <Beam a={BOAT.clone().add(new THREE.Vector3(0, 8, 0))} b={GSAT} r={0.35} color="#ffe9a8" opacity={msg > 0 ? 0.5 : 0.15} />
        <Beam a={GSAT} b={DISH} r={0.35} color="#ffe9a8" opacity={msg > 0.5 ? 0.45 : 0.12} />
        {pulse && <Dot at={pulse} size={9} color="#ffe9a8" front />}
      </>}
    </LabStage>
  )
}
