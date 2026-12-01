// 搬运机器人（第 3 课）：扁平的橙色潜伏顶升式底盘，顶上的升降托盘把一只四层蓝色钢货架顶离地面，货架上是纸箱。
// 原点在底盘正下方的地面上，车头朝 +x。尺寸按实物：底盘 1.0 × 0.8 m、高 0.3 m；货架 1.1 × 0.9 m、高 1.9 m。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc } from '@/lab-kit'
import { Carton } from './gear'
import { once } from './mats'

const paint = (c: string, rough = 0.32) => <meshPhysicalMaterial color={c} roughness={rough} clearcoat={0.6} clearcoatRoughness={0.22} />
const dark = <meshStandardMaterial color="#1e2124" roughness={0.6} />
const LIFT_DISC = once(() => disc(0.3, 0.04, { chamfer: 0.006 }))

export const ROBOT_H = 0.3
/** 底盘 */
export function Robot({ glow = 0 }: { glow?: number }) {
  const strip = useMemo(() => new THREE.MeshBasicMaterial({ color: '#46e0c8', toneMapped: false }), [])
  strip.color.set(glow > 0.5 ? '#46e0c8' : '#ffd24a')
  return <group>
    <RoundedBox args={[1.0, 0.24, 0.8]} radius={0.08} smoothness={4} position-y={0.155} castShadow receiveShadow>{paint('#e8762c')}</RoundedBox>
    {/* 一圈黑色防撞条 */}
    <RoundedBox args={[1.02, 0.05, 0.82]} radius={0.025} smoothness={3} position-y={0.06} castShadow>{dark}</RoundedBox>
    {/* 车头：激光雷达的黑窗、两侧的状态灯带 */}
    <mesh position={[0.502, 0.17, 0]}><boxGeometry args={[0.01, 0.06, 0.4]} /><meshStandardMaterial color="#0b0c0e" roughness={0.15} metalness={0.4} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[0, 0.2, s * 0.401]} material={strip}><boxGeometry args={[0.7, 0.018, 0.004]} /></mesh>)}
    <mesh position={[-0.502, 0.2, 0]} material={strip}><boxGeometry args={[0.004, 0.018, 0.5]} /></mesh>
    {/* 顶升托盘 */}
    <mesh geometry={LIFT_DISC()} position-y={0.275} castShadow><Metal kind="steel" grain="turned" /></mesh>
    <mesh position-y={0.318} rotation-x={-Math.PI / 2}><ringGeometry args={[0.18, 0.2, 40]} /><meshStandardMaterial color="#1e2124" /></mesh>
    {/* 两只驱动轮露在底下 */}
    {[-1, 1].map(s => <mesh key={s} position={[0, 0.06, s * 0.3]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.065, 0.065, 0.05, 24]} />{dark}</mesh>)}
    <mesh position={[0.1, 0.24, -0.28]}><boxGeometry args={[0.18, 0.004, 0.08]} /><meshStandardMaterial color="#f1efe8" /></mesh>
  </group>
}

/** 四层蓝色钢货架，底层离地 3 cm（被顶起来了）。原点在货架脚底平面的中心 */
export function Shelf() {
  const W = 1.1, D = 0.9, H = 1.9, levels = [0.48, 0.92, 1.36, 1.8]
  const boxes = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; seed: number }[] = []
    let k = 3
    const r = () => (k = (k * 1664525 + 1013904223) >>> 0) / 4294967296
    levels.slice(0, 3).forEach(y => {
      let x = -W / 2 + 0.05
      while (x < W / 2 - 0.25) {
        const w = 0.24 + r() * 0.2, h = 0.16 + r() * 0.2, d = 0.3 + r() * 0.3
        if (x + w > W / 2 - 0.04) break
        out.push({ p: [x + w / 2, y + 0.02, -D / 2 + 0.05 + d / 2 + r() * 0.1], s: [w, h, d], seed: Math.floor(r() * 4) })
        x += w + 0.03
      }
    })
    return out
  }, [])
  return <group>
    {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * (W / 2 - 0.02), H / 2, b * (D / 2 - 0.02)]} castShadow><boxGeometry args={[0.04, H, 0.04]} />{paint('#2c5d96', 0.45)}</mesh>))}
    {levels.map(y => <group key={y}>
      <mesh position={[0, y, 0]} castShadow receiveShadow><boxGeometry args={[W, 0.02, D]} /><Metal kind="zinc" rough={0.5} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[0, y - 0.03, s * (D / 2 - 0.02)]} castShadow><boxGeometry args={[W, 0.06, 0.03]} />{paint('#2c5d96', 0.45)}</mesh>)}
    </group>)}
    {/* 背后的 X 形拉条 */}
    {[1, -1].map(s => <mesh key={s} position={[0, H / 2, -D / 2 + 0.02]} rotation-z={s * Math.atan2(H - 0.4, W)}><boxGeometry args={[Math.hypot(W, H - 0.4), 0.012, 0.006]} /><Metal kind="zinc" /></mesh>)}
    {/* 底部托板：机器人顶在这里 */}
    <mesh position={[0, 0.3, 0]} castShadow><boxGeometry args={[W - 0.04, 0.03, D - 0.04]} />{paint('#2c5d96', 0.45)}</mesh>
    {boxes.map((b, i) => <group key={i} position={b.p}><Carton size={b.s} seed={b.seed} /></group>)}
  </group>
}

/** 机器人连同顶起来的货架 */
export function RobotWithShelf({ glow = 0 }: { glow?: number }) {
  return <group><Robot glow={glow} /><group position-y={0.033}><Shelf /></group></group>
}
