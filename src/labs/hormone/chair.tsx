// 检查室里的家具：带扶手的采血椅、圆凳、血糖仪、小推车。原点都在地面正中。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Led, Metal, disc, lathe, type RY } from '@/lab-kit'

/** 采血椅：厚坐垫、靠背、两只宽扶手，镀铬立柱和圆盘底座。坐垫面高 3.75，扶手面高 6.1，人面朝 +z */
export function Chair({ color = '#2f7f86' }: { color?: string }) {
  const g = useMemo(() => ({ base: lathe([[0, 0], [2.6, 0], [2.65, 0.12], [2.3, 0.3], [0.7, 0.5], [0.5, 0.7], [0, 0.7]] as RY[], { segs: 64 }), col: disc(0.42, 2.5) }), [])
  const pad = <meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.35} clearcoatRoughness={0.5} />
  return <group>
    <mesh geometry={g.base} position-z={0.6} castShadow receiveShadow><Metal kind="chrome" rough={0.2} /></mesh>
    <mesh geometry={g.col} position={[0, 0.5, 0.6]} castShadow><Metal kind="chrome" /></mesh>
    <RoundedBox args={[3.9, 0.3, 4.3]} radius={0.1} position={[0, 2.85, 0.75]} castShadow><meshStandardMaterial color="#d9dddb" roughness={0.5} /></RoundedBox>
    <RoundedBox args={[4.0, 0.8, 4.5]} radius={0.34} smoothness={5} position={[0, 3.36, 0.8]} castShadow receiveShadow>{pad}</RoundedBox>
    <group position={[0, 3.4, -1.5]} rotation-x={-0.1}>
      <RoundedBox args={[3.7, 5.9, 0.75]} radius={0.34} smoothness={5} position={[0, 3.1, 0]} castShadow receiveShadow>{pad}</RoundedBox>
      <RoundedBox args={[2.5, 1.5, 0.7]} radius={0.32} smoothness={5} position={[0, 7.0, 0.05]} castShadow>{pad}</RoundedBox>
      <mesh position={[0, 6.2, -0.1]}><boxGeometry args={[0.9, 0.5, 0.14]} /><Metal kind="chrome" /></mesh>
    </group>
    {[-1, 1].map(s => <group key={s} position={[s * 2.5, 0, 0.9]}>
      <RoundedBox args={[1.15, 0.45, 4.6]} radius={0.2} smoothness={4} position={[0, 5.88, 0.3]} castShadow receiveShadow>{pad}</RoundedBox>
      {[-1.2, 1.3].map(z => <mesh key={z} position={[-s * 0.1, 4.3, z]} castShadow><cylinderGeometry args={[0.13, 0.13, 2.9, 16]} /><Metal kind="chrome" /></mesh>)}
      <mesh position={[-s * 0.3, 2.95, 0.05]} castShadow><boxGeometry args={[0.7, 0.2, 2.9]} /><Metal kind="chrome" rough={0.25} /></mesh>
    </group>)}
  </group>
}
/** 血糖仪：圆角的机身、读数屏、下端插着试纸。画成实物的两倍多。原点在机身中心，屏朝 +z */
export function Glucometer({ text }: { text: string }) {
  return <group>
    <RoundedBox args={[1.5, 2.3, 0.4]} radius={0.19} smoothness={5} castShadow><meshPhysicalMaterial color="#eef1f1" roughness={0.35} clearcoat={0.6} /></RoundedBox>
    <RoundedBox args={[1.3, 1.1, 0.06]} radius={0.03} position={[0, 0.42, 0.19]}><meshPhysicalMaterial color="#0d1316" roughness={0.2} clearcoat={1} /></RoundedBox>
    <Led text={text} w={1.16} h={0.78} position={[0, 0.42, 0.226]} />
    <mesh position={[0, -0.55, 0.2]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.2, 0.2, 0.07, 28]} /><meshStandardMaterial color="#1f8f7c" roughness={0.4} /></mesh>
    <mesh position={[0, -1.4, 0.02]}><boxGeometry args={[0.3, 0.75, 0.04]} /><meshStandardMaterial color="#f3f1e6" roughness={0.5} /></mesh>
    <mesh position={[0, -1.7, 0.045]}><boxGeometry args={[0.2, 0.14, 0.02]} /><meshStandardMaterial color="#b01f24" roughness={0.4} /></mesh>
  </group>
}
