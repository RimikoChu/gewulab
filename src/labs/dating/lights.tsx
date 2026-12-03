// 室内的灯：一盏主灯、一盏补光、一盏洗墙光。数量固定，只改位置和亮度，换课时不用重新编译材质。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROOM0 } from './layout'

export interface LightWant { key?: number; fill?: number; wash?: number; warm?: { at: [number, number, number]; power: number; color?: string; dist?: number } }
export function Lights({ at, on, want }: { at: THREE.Vector3; on: boolean; want: LightWant }) {
  const key = useRef<THREE.SpotLight>(null), fill = useRef<THREE.PointLight>(null), wash = useRef<THREE.PointLight>(null), warm = useRef<THREE.PointLight>(null), hemi = useRef<THREE.HemisphereLight>(null), aim = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) / 0.35), i = on ? 1 : 0, mix = (l: THREE.Light | null, v: number) => { if (l) l.intensity += (v - l.intensity) * k }
    key.current?.position.set(at.x - 8, at.y + 17, at.z + 16); aim.position.copy(at); aim.updateMatrixWorld(); fill.current?.position.set(at.x + 10, at.y + 7, at.z + 15); wash.current?.position.set(at.x - 3, at.y + 9, ROOM0[2] + 9)
    mix(key.current, i * 620 * (want.key ?? 1)); mix(fill.current, i * 110 * (want.fill ?? 1)); mix(wash.current, i * 60 * (want.wash ?? 1)); mix(hemi.current, i * 0.7 * (want.fill ?? 1))
    if (warm.current) { if (want.warm) { warm.current.position.set(...want.warm.at); warm.current.color.set(want.warm.color ?? '#ff9a4a'); warm.current.distance = want.warm.dist ?? 14 } mix(warm.current, want.warm?.power ?? 0) }
  })
  return <>
    <primitive object={aim} /><hemisphereLight ref={hemi} args={['#dfe8ef', '#3c3a36', 0]} />
    <spotLight ref={key} target={aim} angle={0.5} penumbra={0.9} intensity={0} distance={70} decay={1.4} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
    <pointLight ref={fill} intensity={0} distance={60} decay={1.4} color="#cfe0f2" /><pointLight ref={wash} intensity={0} distance={40} decay={1.3} color="#eef3f6" /><pointLight ref={warm} intensity={0} distance={14} decay={1.4} color="#ff9a4a" />
  </>
}
