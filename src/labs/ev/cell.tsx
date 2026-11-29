// 一只车用方形电芯：铝壳外包蓝色绝缘膜，顶盖上两个极柱、防爆阀和注液孔。宽 300 mm、高 100 mm、厚 36 mm。
// 第 1 课放在模型旁边当实物，第 2 课夹在测试夹具里，第 3 课两百只排进电池包（那里用简化的一批模型）。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc } from '@/lab-kit'
import { COL } from './layout'

export const CELL_BOX = { w: 0.3, h: 0.1, t: 0.036, post: 0.1 }
/** 立着放（极柱朝上），底面在 y = 0，宽沿 x、厚沿 z。heat 0–1：外壳发红 */
export function Prismatic({ heat = 0 }: { heat?: number }) {
  const { w, h, t, post } = CELL_BOX
  const geo = useMemo(() => ({ post: disc(0.011, 0.008, { segs: 24 }), pad: disc(0.02, 0.003, { segs: 24 }), vent: new THREE.CapsuleGeometry(0.006, 0.02, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.2, 1) }), [])
  const wrap = useMemo(() => new THREE.Color('#2b62b0').lerp(new THREE.Color(COL.hot), Math.min(1, heat) * 0.75), [heat])
  return <group>
    <RoundedBox args={[w, h - 0.004, t]} radius={0.004} position={[0, (h - 0.004) / 2, 0]} castShadow><meshPhysicalMaterial color={wrap} roughness={0.32} clearcoat={0.7} clearcoatRoughness={0.3} emissive={COL.hot} emissiveIntensity={heat * 0.5} /></RoundedBox>
    <mesh position={[0, h - 0.004, 0]} castShadow><boxGeometry args={[w - 0.004, 0.006, t - 0.004]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    {[[-post, '#c9342b'], [post, '#22252a']].map(([x, c]) => <group key={x} position={[x as number, h - 0.001, 0]}>
      <mesh geometry={geo.pad}><meshStandardMaterial color={c as string} roughness={0.6} /></mesh>
      <mesh geometry={geo.post} position={[0, 0.003, 0]}><Metal kind={(x as number) < 0 ? 'aluminum' : 'copper'} grain="turned" /></mesh>
    </group>)}
    <mesh geometry={geo.vent} position={[0, h, 0]}><meshStandardMaterial color="#8d9499" metalness={0.8} roughness={0.35} /></mesh>
    <mesh position={[0.045, h - 0.0005, 0]}><cylinderGeometry args={[0.004, 0.004, 0.002, 12]} /><meshStandardMaterial color="#30343a" roughness={0.5} /></mesh>
  </group>
}
