// 货梯（第 6 课）：钢结构井道，朝镜头的一面剖开；轿厢两侧是拉丝钢板，后面是对开门，前面一道护栏；顶上曳引钢丝绳通到井顶的曳引机，
// 井道东侧是对重，和轿厢反着走。轿厢地板上一台不锈钢平台秤，立杆上一块显示屏，秤上放着一只 50 kg 的纸箱。
// 坐标：Shaft 的原点在井道中心的一层地面；Car 的原点在轿厢地板面的中心。
import { RoundedBox } from '@react-three/drei'
import { Led, Metal } from '@/lab-kit'
import { Carton, Plate } from './gear'
import { panelTex, rep } from './mats'
import { memo, useMemo } from 'react'

export const SH = { w: 3.6, d: 2.8, h: 12.9, top: 10, carX: -0.45 }
export const CAR = { w: 2.2, d: 2.2, h: 2.3 }
export const BOX = { w: 0.6, h: 0.5, d: 0.5 }
/** 平台秤台面的高度（纸箱底面） */
export const SCALE_TOP = 0.1
const frame = <meshPhysicalMaterial color="#4b5560" roughness={0.45} clearcoat={0.35} clearcoatRoughness={0.3} />
const yellow = <meshPhysicalMaterial color="#e2b52b" roughness={0.35} clearcoat={0.5} />

/** 井道：四角立柱、每层一圈圈梁、后墙（压型钢板）、两层的层门和三层的平台、井顶的曳引机 */
export const Shaft = memo(function Shaft() {
  const p = panelTex()
  const back = useMemo(() => [rep(p.map, 3.6, 4.3), rep(p.normal, 3.6, 4.3)], [p])
  return <group>
    {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * SH.w / 2, SH.h / 2, b * SH.d / 2]} castShadow><boxGeometry args={[0.16, SH.h, 0.16]} />{frame}</mesh>))}
    {[0, 3, 6.5, 10, SH.h - 0.1].map(y => [-1, 1].map(b => <mesh key={`${y}${b}`} position={[0, y + 0.06, b * SH.d / 2]}><boxGeometry args={[SH.w, 0.12, 0.12]} />{frame}</mesh>))}
    {[0, 3, 6.5, 10, SH.h - 0.1].map(y => [-1, 1].map(a => <mesh key={`${y}${a}`} position={[a * SH.w / 2, y + 0.06, 0]}><boxGeometry args={[0.12, 0.12, SH.d]} />{frame}</mesh>))}
    <mesh position={[0, SH.h / 2, -SH.d / 2 - 0.02]}><planeGeometry args={[SH.w, SH.h]} /><meshStandardMaterial map={back[0]} normalMap={back[1]} color="#b9c0c6" roughness={0.6} metalness={0.3} /></mesh>
    {/* 导轨：轿厢两侧各一根，对重两根 */}
    {[SH.carX - CAR.w / 2 - 0.08, SH.carX + CAR.w / 2 + 0.08].map(x => <mesh key={x} position={[x, SH.h / 2, -0.2]}><boxGeometry args={[0.05, SH.h, 0.08]} /><Metal kind="steel" /></mesh>)}
    {[1.32, 1.62].map(x => <mesh key={x} position={[x, SH.h / 2, -0.6]}><boxGeometry args={[0.04, SH.h, 0.06]} /><Metal kind="steel" /></mesh>)}
    {/* 一层和三层的层门（在后墙上）、楼层牌 */}
    {[0, SH.top].map((y, i) => <group key={y} position={[SH.carX, y, -SH.d / 2 + 0.02]}>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.52, 1.1, 0]}><boxGeometry args={[1.0, 2.2, 0.04]} /><Metal kind="stainless" grain="brushed" rough={0.4} /></mesh>)}
      <mesh position={[0, 2.3, 0.01]}><boxGeometry args={[2.3, 0.2, 0.06]} />{yellow}</mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 1.12, 1.1, 0.01]}><boxGeometry args={[0.1, 2.3, 0.06]} />{yellow}</mesh>)}
      <Plate lines={[i ? '3F' : '1F']} w={0.36} h={0.24} bg="#1f5d8c" fg="#ffffff" position={[1.45, 2.0, 0.05]} />
    </group>)}
    {/* 三层的平台：伸到井道后面 */}
    <mesh position={[0, SH.top - 0.12, -SH.d / 2 - 1.3]} castShadow receiveShadow><boxGeometry args={[SH.w + 2, 0.24, 2.4]} /><meshStandardMaterial color="#7a828a" roughness={0.7} /></mesh>
    {/* 井顶的曳引机和导向轮 */}
    <group position={[0.4, SH.h - 0.05, -0.3]}>
      <mesh position-y={0.25} castShadow><boxGeometry args={[1.4, 0.1, 0.9]} />{frame}</mesh>
      <mesh position={[0, 0.55, 0]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.32, 0.32, 0.25, 32]} /><Metal kind="iron" grain="cast" /></mesh>
      <mesh position={[0.5, 0.5, 0]} castShadow><boxGeometry args={[0.45, 0.4, 0.45]} /><meshPhysicalMaterial color="#2f5f8f" roughness={0.4} clearcoat={0.5} /></mesh>
    </group>
  </group>
})

/** 曳引钢丝绳：从轿厢顶到井顶；对重的那一侧从井顶到对重 */
export function Ropes({ carY, cwY }: { carY: number; cwY: number }) {
  const top = SH.h + 0.25, a = carY + CAR.h + 0.35, b = cwY + 1.4
  return <group>
    {[-0.08, 0, 0.08].map(dz => <mesh key={dz} position={[SH.carX + 0.1, (a + top) / 2, -0.3 + dz]}><cylinderGeometry args={[0.008, 0.008, top - a, 6]} /><Metal kind="steel" /></mesh>)}
    {[-0.08, 0, 0.08].map(dz => <mesh key={dz} position={[1.47, (b + top) / 2, -0.6 + dz]}><cylinderGeometry args={[0.008, 0.008, Math.max(0.1, top - b), 6]} /><Metal kind="steel" /></mesh>)}
  </group>
}

/** 对重：一摞铸铁块装在框里。原点在框底 */
export const Counterweight = memo(function Counterweight() {
  return <group position={[1.47, 0, -0.6]}>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.18, 0.7, 0]} castShadow><boxGeometry args={[0.05, 1.4, 0.2]} />{frame}</mesh>)}
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0, 0.12 + i * 0.13, 0]} castShadow><boxGeometry args={[0.31, 0.12, 0.18]} /><Metal kind="iron" grain="cast" /></mesh>)}
  </group>
})

/** 轿厢：地板、两侧拉丝钢板、后面的对开门、顶板和上梁、前面的护栏；地板上的平台秤和纸箱。reading：秤的显示 */
export function Car({ reading }: { reading: string }) {
  const { w, d, h } = CAR
  return <group>
    <mesh position-y={-0.08} castShadow receiveShadow><boxGeometry args={[w, 0.16, d]} /><Metal kind="zinc" grain="cast" rough={0.6} /></mesh>
    <mesh position-y={0.002} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w - 0.06, d - 0.06]} /><meshStandardMaterial color="#5f666c" roughness={0.75} metalness={0.3} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * (w / 2 - 0.02), h / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.04, h, d]} /><Metal kind="stainless" grain="brushed" rough={0.5} env={0.6} /></mesh>)}
    {/* 侧板上的防撞木条 */}
    {[0.35, 0.95].map(y => [-1, 1].map(s => <mesh key={`${y}${s}`} position={[s * (w / 2 - 0.05), y, 0]}><boxGeometry args={[0.03, 0.14, d - 0.1]} /><meshStandardMaterial color="#8a6a46" roughness={0.8} /></mesh>))}
    {[-1, 1].map(s => <mesh key={s} position={[s * w / 4, h / 2, -d / 2 + 0.03]} castShadow><boxGeometry args={[w / 2 - 0.01, h, 0.04]} /><Metal kind="stainless" grain="brushed" rough={0.45} /></mesh>)}
    <mesh position={[0, h / 2, -d / 2 + 0.06]}><boxGeometry args={[0.01, h, 0.01]} /><meshStandardMaterial color="#222" /></mesh>
    <mesh position-y={h + 0.05} castShadow><boxGeometry args={[w, 0.1, d]} />{frame}</mesh>
    <mesh position={[0, h - 0.02, 0]}><boxGeometry args={[0.9, 0.02, 0.3]} /><meshBasicMaterial color="#fff8e8" toneMapped={false} /></mesh>
    <mesh position={[0.1, h + 0.25, -0.3]} castShadow><boxGeometry args={[w + 0.3, 0.2, 0.18]} />{frame}</mesh>
    {/* 前面的护栏 */}
    {[-1, 1].map(s => <mesh key={s} position={[s * (w / 2 - 0.03), 0.55, d / 2 - 0.03]}><boxGeometry args={[0.04, 1.1, 0.04]} />{yellow}</mesh>)}
    <mesh position={[0, 1.08, d / 2 - 0.03]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.022, 0.022, w - 0.06, 12]} />{yellow}</mesh>
    {/* 平台秤：不锈钢台面、黑色底座、后面的立杆和显示屏 */}
    <group position={[0.05, 0, 0.05]}>
      <RoundedBox args={[0.8, 0.06, 0.7]} radius={0.01} smoothness={2} position-y={0.03} castShadow receiveShadow><meshStandardMaterial color="#1f2225" roughness={0.6} /></RoundedBox>
      <RoundedBox args={[0.78, 0.03, 0.68]} radius={0.008} smoothness={2} position-y={0.085} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.35} /></RoundedBox>
      <mesh position={[0.32, 0.55, -0.32]} castShadow><cylinderGeometry args={[0.018, 0.018, 0.9, 12]} /><Metal kind="chrome" /></mesh>
      <group position={[0.32, 1.02, -0.3]}>
        <RoundedBox args={[0.34, 0.16, 0.06]} radius={0.015} smoothness={2} castShadow><meshStandardMaterial color="#e9e7e1" roughness={0.5} /></RoundedBox>
        <Led text={reading} w={0.28} h={0.1} position={[0, 0.005, 0.031]} />
      </group>
      <group position-y={SCALE_TOP}><Carton size={[BOX.w, BOX.h, BOX.d]} seed={2} /></group>
      <Plate lines={['50 kg']} w={0.2} h={0.08} position={[-0.12, SCALE_TOP + 0.34, BOX.d / 2 + 0.002]} bg="#f1efe8" />
    </group>
  </group>
}
