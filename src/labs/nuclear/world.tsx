// 原子核和核能实验室的大场景：一座海边的压水堆核电站（plant.tsx），加上计量楼和展厅里的房间（rooms.tsx）。
// 整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。灯的数量固定，只改位置和亮度，换课时不用重新编译材质。
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import type { V3 } from './geo'
import { INDOOR, M, ROOMS, SPOT, type RoomKey, type SpotKey } from './layout'
import { Plant } from './plant'
import { Building } from './rooms'

/** 每一课交给世界的要求：看哪里、在室内还是厂区、室内灯的明暗、一盏会变色的氛围灯 */
export interface Want { at: V3; out: boolean; key?: number; fill?: number; wash?: number; rim?: number; tint?: { at: V3; color: string; power: number; dist: number } }

/** 这一课的舞台：选一处机位。室内自己打光，环境光是摄影棚式的柔光板；厂区用天空和阳光 */
export function Place({ spot, labels, children = null, light = {}, bloom, sun = 3.1, env = 0.95 }: { spot: SpotKey; labels: Label[]; children?: ReactNode; light?: Pick<Want, 'key' | 'fill' | 'wash' | 'rim' | 'tint'>; bloom?: number; sun?: number; env?: number }) {
  const v: (typeof SPOT)[SpotKey] = SPOT[spot]
  const want: Want = { at: v.target.toArray() as V3, out: v.out, ...light }
  return v.out
    ? <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={sun} env={env} fog={[130, 900]} bloom={bloom ?? 0.18} world={want}>{children}</LabStage>
    : <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={0} env={0.6} studio sky={false} backdrop="#14181b" fog={[M * 30, M * 120]} bloom={bloom ?? 0.5} free={'free' in v && v.free} world={want}>{children}</LabStage>
}
/** 把按米写的器材放进某个房间 */
export const InRoom = ({ room, children }: { room: RoomKey; children: ReactNode }) => <group position={[INDOOR[0] + ROOMS[room].x * M, INDOOR[1] + ROOMS[room].y * M, INDOOR[2]]} scale={M}>{children}</group>

function Lights({ want }: { want: Want }) {
  const key = useRef<THREE.SpotLight>(null), fill = useRef<THREE.PointLight>(null), wash = useRef<THREE.PointLight>(null), rim = useRef<THREE.PointLight>(null), tint = useRef<THREE.PointLight>(null), hemi = useRef<THREE.HemisphereLight>(null)
  const aim = useMemo(() => new THREE.Object3D(), []), cur = useRef(new THREE.Vector3(...want.at)), goal = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.4), w = want, inn = w.out ? 0 : 1
    goal.set(...w.at); if (cur.current.distanceTo(goal) > 200) cur.current.copy(goal); else cur.current.lerp(goal, k)
    const c = cur.current, mix = (l: THREE.Light | null, v: number) => { if (l) l.intensity += (v - l.intensity) * k }
    if (key.current) { key.current.position.set(c.x - 8, c.y + 17, c.z + 17); aim.position.copy(c); aim.updateMatrixWorld() }
    fill.current?.position.set(c.x + 10, c.y + 7, c.z + 16); wash.current?.position.set(c.x - 4, c.y + 10, Math.min(c.z, INDOOR[2] + 9))
    rim.current?.position.set(c.x + 5, c.y + 8, INDOOR[2] - 2); mix(rim.current, inn * 150 * (w.rim ?? 0))
    mix(key.current, inn * 620 * (w.key ?? 1)); mix(fill.current, inn * 110 * (w.fill ?? 1)); mix(wash.current, inn * 60 * (w.wash ?? w.fill ?? 1)); mix(hemi.current, inn * 0.75 * (w.fill ?? 1))
    if (tint.current) { if (w.tint) { tint.current.position.set(...w.tint.at); tint.current.color.set(w.tint.color); tint.current.distance = w.tint.dist } mix(tint.current, w.tint?.power ?? 0) }
  })
  return <>
    <primitive object={aim} />
    <hemisphereLight ref={hemi} args={['#dfe8ef', '#3c3a36', 0]} />
    <spotLight ref={key} target={aim} angle={0.5} penumbra={0.9} intensity={0} distance={70} decay={1.4} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
    <pointLight ref={fill} intensity={0} distance={60} decay={1.4} color="#cfe0f2" />
    <pointLight ref={wash} intensity={0} distance={40} decay={1.3} color="#eef3f6" />
    <pointLight ref={rim} intensity={0} distance={40} decay={1.2} color="#d6f1ff" />
    <pointLight ref={tint} intensity={0} distance={10} decay={1.3} />
  </>
}

export function World({ want = { at: SPOT.l1.target.toArray() as V3, out: false } }: { want?: Want }) {
  // 厂区和室内隔着一大段路：只画镜头在的那一边，飞过去的几秒里两边都画
  const [both, setBoth] = useState(true)
  useEffect(() => { setBoth(true); const t = setTimeout(() => setBoth(false), 3600); return () => clearTimeout(t) }, [want.out])
  return <group>
    <Lights want={want} />
    <group visible={want.out || both}><Plant /></group>
    <group visible={!want.out || both} position={INDOOR} scale={M}><Building /></group>
  </group>
}
