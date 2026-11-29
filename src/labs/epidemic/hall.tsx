// 疾控中心大厅里的一排水柜和两侧的落地屏（第 3 课三只、拓展课四只）。左边的屏是算式板，右边的屏画曲线。
// 整组放在大厅南边的玻璃幕墙前，正面朝北（朝着镜头）。
import type { ReactNode } from 'react'
import { Metal } from '@/lab-kit'
import { Screen, type Draw } from './board'
import { CDC, TANKS } from './layout'
import { TANK, Tank, Valve } from './tanks'

export interface TankSpec { name: string; color: string; v: number; glow?: boolean }
/** 第 i 只水柜（共 n 只）在这一组里的 x */
export const tankX = (i: number, n: number) => (i - (n - 1) / 2) * (TANK.w + TANK.gap)
export function Hall({ tanks, flows, spin, left, right, children }: { tanks: TankSpec[]; flows: { rate: number; max: number }[]; spin: boolean; left: { draw: Draw; dep: unknown }; right: { draw: Draw; dep: unknown; onDrag?: (u: number, v: number) => void }; children?: ReactNode }) {
  const n = tanks.length, W = Math.max(12, tankX(n - 1, n) * 2 + TANK.w + 6), side = tankX(n - 1, n)
  return (
    <group position={[TANKS.x, CDC.y + 0.01, TANKS.z]} rotation-y={Math.PI}>
      {/* 大厅的墙：浅灰的铝板墙面，上下两条灯槽；水柜放在亮处 */}
      <mesh position={[0, 3.1, -1.3]} receiveShadow><boxGeometry args={[W, 6.2, 0.16]} /><meshStandardMaterial color="#c9ced1" roughness={0.6} /></mesh>
      {Array.from({ length: Math.round(W / 1.2) }, (_, i) => <mesh key={i} position={[-W / 2 + (i + 0.5) * (W / Math.round(W / 1.2)), 3.1, -1.215]}><boxGeometry args={[0.02, 6.2, 0.01]} /><meshStandardMaterial color="#aeb4b8" /></mesh>)}
      {[5.7, 0.35].map(y => <mesh key={y} position={[0, y, -1.2]}><boxGeometry args={[W, 0.09, 0.04]} /><meshBasicMaterial color="#fff4dc" toneMapped={false} /></mesh>)}
      <mesh position={[0, 0.006, 0.3]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[W, 3.4]} /><meshStandardMaterial color="#8d969c" roughness={0.45} /></mesh>
      {tanks.map((t, i) => <group key={t.name} position={[tankX(i, n), 0, 0]}><Tank name={t.name} color={t.color} frac={t.v / 100000} glow={t.glow} /></group>)}
      {flows.map((f, i) => <group key={i} position={[(tankX(i, n) + tankX(i + 1, n)) / 2, 0, 0]}><Valve len={TANK.gap + 0.08} rate={f.rate} max={f.max} spin={spin} /></group>)}
      {/* 墙上的两块屏：左边算式板，右边曲线 */}
      <group position={[-side, 0, -1.15]}><Screen w={2.4} h={1.25} lift={3.55} mount="wall" draw={left.draw} dep={left.dep} ppm={230} /></group>
      <group position={[side, 0, -1.15]}><Screen w={2.4} h={1.25} lift={3.55} mount="wall" draw={right.draw} dep={right.dep} ppm={230} onDrag={right.onDrag} /></group>
      {children}
    </group>
  )
}
