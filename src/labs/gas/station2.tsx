// 气瓶间的器材：一只不锈钢恒温水槽（正面是玻璃观察窗），槽里立着一只 12 L 钢瓶，瓶阀上接一块数字压力表；
// 槽底是加热管，槽沿上一台搅拌器，右侧是温控面板。北墙边是一排气瓶架，旁边一张工作台。
// 只画样子：水温、压强、是不是在加热，都由这一课传进来。
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Led, Metal, useRipple } from '@/lab-kit'
import { BAY, HALL } from './layout'
import { Hose, ScubaTank, glass, paint, plastic, rubber } from './gear'

/** 水槽在场景里的位置、内腔尺寸和水面高度 */
export const BATH = { x: BAY.bottle.x, z: -8.1, w: 0.58, d: 0.46, h: 0.62, y0: 0.14, water: 0.7 }

/** 墙边的气瓶架：一排 12 L 钢瓶，用链条拦着 */
export function TankRack({ n = 8, colors = ['#e6e7e2', '#f2c230', '#e6e7e2', '#2f6db2'] }: { n?: number; colors?: string[] }) {
  const w = n * 0.24 + 0.1
  return <group>
    {[-1, 1].map(s => <mesh key={s} position={[s * w / 2, 0.55, -0.12]} castShadow><boxGeometry args={[0.05, 1.1, 0.05]} /><Metal kind="steel" grain="brushed" /></mesh>)}
    {[0.25, 0.75].map(y => <mesh key={y} position={[0, y, -0.12]}><boxGeometry args={[w, 0.04, 0.03]} /><Metal kind="steel" grain="brushed" /></mesh>)}
    <mesh position={[0, 0.03, 0]} receiveShadow><boxGeometry args={[w, 0.06, 0.3]} />{plastic('#3a4148', 0.7)}</mesh>
    {Array.from({ length: n }, (_, i) => <group key={i} position={[-w / 2 + 0.17 + i * 0.24, 0.06, 0]} rotation-y={i * 1.3}><ScubaTank color={colors[i % colors.length]} /></group>)}
    {[0.42, 0.62].map(y => <mesh key={y} position={[0, y, 0.11]}><boxGeometry args={[w, 0.012, 0.012]} /><Metal kind="zinc" /></mesh>)}
  </group>
}

/** 槽里的水：随时间轻轻晃的水面 */
function Water({ stir }: { stir: boolean }) {
  const ripple = useRipple(2, stir ? 0.08 : 0.02)
  const { w, d, y0, water } = BATH, h = water - y0 - 0.012
  return <group>
    <mesh position={[0, y0 + 0.012 + h / 2, 0]} renderOrder={2}><boxGeometry args={[w - 0.004, h, d - 0.004]} /><meshPhysicalMaterial color="#5fb4cc" transparent opacity={0.28} roughness={0.1} depthWrite={false} /></mesh>
    <mesh position={[0, water, 0]} rotation-x={-Math.PI / 2} renderOrder={3}><planeGeometry args={[w - 0.004, d - 0.004]} /><meshPhysicalMaterial color="#3e93ad" transparent opacity={0.5} roughness={0.05} normalMap={ripple} clearcoat={1} depthWrite={false} /></mesh>
  </group>
}

/** 搅拌器：槽沿上的小电机，轴伸到水里，下端一只小桨在转 */
function Stirrer({ on }: { on: boolean }) {
  const prop = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (prop.current && on) prop.current.rotation.y += Math.min(dt, 0.05) * 18 })
  return <group>
    <RoundedBox args={[0.09, 0.12, 0.09]} radius={0.012} smoothness={3} position-y={0.06} castShadow>{paint('#2f5f8c', 0.4)}</RoundedBox>
    <mesh position-y={0.135}><cylinderGeometry args={[0.03, 0.035, 0.03, 20]} />{plastic('#22272b')}</mesh>
    <mesh position-y={-0.2}><cylinderGeometry args={[0.005, 0.005, 0.46, 10]} /><Metal kind="stainless" /></mesh>
    <group ref={prop} position-y={-0.42}>{[0, 1, 2].map(i => <mesh key={i} rotation-y={i * 2.09} position={[Math.cos(i * 2.09) * 0.022, 0, -Math.sin(i * 2.09) * 0.022]} rotation-z={0.5}><boxGeometry args={[0.04, 0.004, 0.016]} /><Metal kind="stainless" /></mesh>)}</group>
  </group>
}

/**
 * 恒温水槽和槽里的钢瓶。t：水温（℃）；setT：设定的水温；p：瓶内压强（MPa）；heat：加热管在加热（1）、在制冷（−1）或不动（0）
 */
export function BottleBath({ t = 27, setT = 27, p = 15, heat = 0 }: { t?: number; setT?: number; p?: number; heat?: number }) {
  const { w, d, h, y0 } = BATH, T = 0.012
  const glow = Math.max(0, heat)
  const steel = <Metal kind="stainless" grain="brushed" rough={0.42} />
  return <group>
    <group position={[BATH.x, 0, BATH.z]}>
      {/* 槽架：四条方管腿和横撑 */}
      {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * (w / 2 - 0.02), y0 / 2, b * (d / 2 - 0.02)]} castShadow><boxGeometry args={[0.04, y0, 0.04]} />{steel}</mesh>))}
      {[-1, 1].map(b => <mesh key={b} position={[0, 0.03, b * (d / 2 - 0.02)]}><boxGeometry args={[w, 0.03, 0.03]} />{steel}</mesh>)}
      {/* 槽体：底、背、两侧是不锈钢，正面是带边框的玻璃 */}
      <mesh position={[0, y0 + T / 2, 0]} castShadow receiveShadow><boxGeometry args={[w + 2 * T, T, d + 2 * T]} />{steel}</mesh>
      <mesh position={[0, y0 + h / 2, -d / 2 - T / 2]} castShadow receiveShadow><boxGeometry args={[w + 2 * T, h, T]} />{steel}</mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * (w / 2 + T / 2), y0 + h / 2, 0]} castShadow receiveShadow><boxGeometry args={[T, h, d]} />{steel}</mesh>)}
      <mesh position={[0, y0 + h / 2, d / 2 + T / 2]} renderOrder={4}><boxGeometry args={[w, h, T * 0.8]} />{glass(0.12)}</mesh>
      {[[0, y0 + 0.02, w + 2 * T, 0.04], [0, y0 + h - 0.015, w + 2 * T, 0.03]].map(([x, y, ww, hh], i) => <mesh key={i} position={[x, y, d / 2 + T / 2]} castShadow><boxGeometry args={[ww, hh, T * 1.6]} />{steel}</mesh>)}
      {[-1, 1].map(s => <mesh key={s} position={[s * (w / 2 + T / 2), y0 + h / 2, d / 2 + T / 2]}><boxGeometry args={[T * 1.6, h, T * 1.6]} />{steel}</mesh>)}
      {/* 槽沿的翻边 */}
      {[-1, 1].map(s => <mesh key={`r${s}`} position={[0, y0 + h, s * (d / 2 + T)]}><boxGeometry args={[w + 4 * T, 0.008, 0.03]} />{steel}</mesh>)}
      {[-1, 1].map(s => <mesh key={`q${s}`} position={[s * (w / 2 + T), y0 + h, 0]}><boxGeometry args={[0.03, 0.008, d + 4 * T]} />{steel}</mesh>)}
      <Water stir />
      {/* 槽底的加热管：U 形铜管，加热时发红 */}
      {[-0.12, -0.04].map(z => <mesh key={z} position={[0, y0 + 0.05, z - 0.08]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, w - 0.1, 12]} /><meshStandardMaterial color="#b0603a" metalness={0.8} roughness={0.35} emissive="#ff4a1a" emissiveIntensity={glow * 1.6} /></mesh>)}
      {/* 卡箍：一根横梁搭在槽沿上，抱住瓶颈 */}
      <mesh position={[0, y0 + h + 0.025, 0]} castShadow><boxGeometry args={[w + 0.08, 0.025, 0.04]} />{steel}</mesh>
      <mesh position={[0, y0 + h + 0.025, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.07, 0.012, 10, 32]} />{steel}</mesh>
      {/* 钢瓶，瓶阀上的数字压力表 */}
      <group position={[0, y0 + T, 0.0]}>
        <ScubaTank r={0.09} color="#e6e7e2" band="#f2c230" boot={false}>
          <mesh position={[0.02, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.01, 0.01, 0.04, 12]} /><Metal kind="brass" grain="turned" /></mesh>
          <group position={[0.1, 0.02, 0]}>
            <RoundedBox args={[0.12, 0.13, 0.05]} radius={0.012} smoothness={3} castShadow>{plastic('#26313a', 0.45)}</RoundedBox>
            <Led text={p.toFixed(1)} w={0.09} h={0.04} position={[0, 0.025, 0.0255]} />
            <mesh position={[0, -0.03, 0.026]}><planeGeometry args={[0.07, 0.018]} /><meshBasicMaterial color="#9fb3c2" /></mesh>
          </group>
        </ScubaTank>
      </group>
      {/* 搅拌器、温度探头 */}
      <group position={[w / 2 - 0.08, y0 + h + 0.012, -d / 2 + 0.08]}><Stirrer on /></group>
      <mesh position={[-w / 2 + 0.06, y0 + h - 0.12, -d / 2 + 0.06]}><cylinderGeometry args={[0.005, 0.005, 0.36, 10]} /><Metal kind="stainless" /></mesh>
      <Hose pts={[[-w / 2 + 0.06, y0 + h + 0.06, -d / 2 + 0.06], [-w / 2 - 0.05, y0 + h + 0.08, -d / 2 + 0.06], [-w / 2 - 0.07, y0 + h - 0.1, 0.0]]} r={0.004} color="#1a1d20" />
      {/* 温控面板：挂在右侧 */}
      <group position={[-w / 2 - T - 0.04, y0 + h - 0.17, 0.04]} rotation-y={-Math.PI / 2}>
        <RoundedBox args={[0.3, 0.24, 0.07]} radius={0.015} smoothness={3} castShadow>{paint('#e4e6e3', 0.4)}</RoundedBox>
        <mesh position={[0, 0, 0.0355]}><planeGeometry args={[0.27, 0.21]} /><meshStandardMaterial color="#2b3338" roughness={0.5} /></mesh>
        <Led text={t.toFixed(1)} w={0.15} h={0.056} position={[-0.04, 0.055, 0.037]} />
        <Led text={String(setT)} w={0.09} h={0.04} position={[-0.07, -0.01, 0.037]} />
        <mesh position={[0.095, 0.055, 0.037]}><circleGeometry args={[0.012, 16]} /><meshBasicMaterial color={heat > 0 ? '#ff5a3c' : heat < 0 ? '#58a6ff' : '#3a4248'} toneMapped={false} /></mesh>
        {[-0.06, 0, 0.06].map(x => <mesh key={x} position={[x, -0.075, 0.04]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, 0.012, 20]} />{rubber('#4a5258')}</mesh>)}
        <mesh position={[0.08, -0.01, 0.04]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.026, 0.028, 0.02, 28]} /><Metal kind="aluminum" grain="turned" /></mesh>
      </group>
    </group>
    {/* 北墙边的气瓶架、工作台 */}
    <group position={[BAY.bottle.x - 1.6, 0, HALL.z0 + 0.45]}><TankRack n={8} /></group>
    <group position={[BAY.bottle.x + 3.6, 0, HALL.z0 + 0.6]}>
      <mesh position-y={0.86} castShadow receiveShadow><boxGeometry args={[1.8, 0.05, 0.7]} />{paint('#8a6a48', 0.6)}</mesh>
      {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.85, 0.42, b * 0.3]}><boxGeometry args={[0.05, 0.84, 0.05]} /><Metal kind="steel" grain="brushed" /></mesh>))}
      <group position={[-0.4, 0.885, 0]} rotation-z={Math.PI / 2}><ScubaTank r={0.09} color="#2f6db2" boot={false} /></group>
    </group>
  </group>
}
