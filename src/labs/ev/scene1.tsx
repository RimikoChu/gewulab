// 电动汽车 · 第 1 课的器材：展台上一只放大的电芯剖面模型。从左到右：铜箔、一层层的石墨（负极）、电解液、隔膜、
// 一层层的钴酸锂（正极）、铝箔。上面一圈导线接着一台小设备（负载或充电机）。锂离子是发绿光的小球，电子是导线上的蓝色光点。
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { ForceArrow, Metal } from '@/lab-kit'
import { Prismatic } from './cell'
import { Cable, Flow, Screen } from './fx'
import { COL, ST, ZS } from './layout'
import { MODEL, type V3 } from './physics'

/** 模型各部分的位置（相对展台中心，m）：台面高、模型半宽、电极的 x 范围、层间距 */
export const R1 = { top: 0.82, x0: 0.8, an: [-0.72, -0.17] as [number, number], ca: [0.17, 0.72] as [number, number], y0: 0.93, dy: 0.092, wire: 1.86 }
export type Circuit = 'open' | 'load' | 'charge'
/** 第 k 个锂离子在负极、正极里的位置：离隔膜近的先走，到了正极排在最里面 */
const site = (k: number, cathode: boolean): V3 => {
  const row = k % 5, col = Math.floor(k / 5), y = R1.y0 + R1.dy * (row + 0.5), z = 0.1 - (k % 3) * 0.035
  return [cathode ? R1.ca[1] - 0.06 - col * 0.105 : R1.an[1] - 0.06 - col * 0.105, y, z]
}
const WIRE: V3[] = [[-0.77, 1.5, 0], [-0.77, R1.wire, 0], [-0.2, R1.wire, 0], [0.2, R1.wire, 0], [0.77, R1.wire, 0], [0.77, 1.5, 0]]

/** 一组锂离子：inCathode 个在正极，其余在负极；数一变，对应的离子自己慢慢移过去 */
function Ions({ inCathode }: { inCathode: number }) {
  const inst = useRef<THREE.InstancedMesh>(null), halo = useRef<THREE.InstancedMesh>(null)
  const u = useRef<number[]>(Array.from({ length: MODEL.ions }, (_, k) => (k < inCathode ? 1 : 0)))
  const m = useMemo(() => new THREE.Matrix4(), []), a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), [])
  const place = (dt: number) => {
    for (let k = 0; k < MODEL.ions; k++) {
      const to = k < inCathode ? 1 : 0, d = to - u.current[k]
      u.current[k] = Math.abs(d) < dt / 1.5 ? to : u.current[k] + Math.sign(d) * dt / 1.5
      const t = u.current[k], e = t * t * (3 - 2 * t)
      a.set(...site(k, false)); b.set(...site(k, true)); a.lerp(b, e)
      a.y += Math.sin(e * Math.PI) * 0.012 * (k % 2 ? 1 : -1)
      for (const [im, s] of [[inst.current, 0.021], [halo.current, 0.034]] as const) { if (!im) continue; m.makeScale(s, s, s).setPosition(a); im.setMatrixAt(k, m); im.instanceMatrix.needsUpdate = true }
    }
  }
  useLayoutEffect(() => place(0))
  useFrame((_, dt) => place(Math.min(dt, 1 / 30)))
  return <>
    <instancedMesh ref={inst} args={[undefined, undefined, MODEL.ions]} frustumCulled={false} renderOrder={5}><sphereGeometry args={[1, 18, 14]} /><meshBasicMaterial color="#d9ffe8" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={halo} args={[undefined, undefined, MODEL.ions]} frustumCulled={false} renderOrder={6}><sphereGeometry args={[1, 18, 14]} /><meshBasicMaterial color={COL.li} toneMapped={false} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></instancedMesh>
  </>
}

/** circuit：外电路接着什么；inCathode：正极里有几个锂离子；flow：电子在不在流（+1 放电方向，−1 充电方向，0 不流） */
export function Rig1({ circuit = 'open', inCathode = MODEL.ions - MODEL.full, flow = 0 }: { circuit?: Circuit; inCathode?: number; flow?: number }) {
  const layers = useMemo(() => [0, 1, 2, 3, 4, 5].map(i => R1.y0 + i * R1.dy), [])
  const sep = useMemo(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#f2f0e8'; g.fillRect(0, 0, 64, 256); g.fillStyle = 'rgba(0,0,0,0)'; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let y = 8; y < 256; y += 16) for (let x = 8; x < 64; x += 16) { g.beginPath(); g.arc(x + ((y / 16) % 2) * 4, y, 3.4, 0, 7); g.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2.2); return t }, [])
  const w = R1.an[1] - R1.an[0], H = 0.6, yc = R1.y0 + H / 2 - 0.035
  return <group position={[ST.l1, 0, ZS]}>
    {/* 展台：深色台身、浅色台面、踢脚 */}
    <RoundedBox args={[2.5, R1.top - 0.06, 1.0]} radius={0.03} position={[0, (R1.top - 0.06) / 2, 0]} castShadow receiveShadow><meshStandardMaterial color="#262b31" roughness={0.6} metalness={0.2} /></RoundedBox>
    <RoundedBox args={[2.6, 0.06, 1.1]} radius={0.02} position={[0, R1.top - 0.03, 0]} castShadow receiveShadow><meshPhysicalMaterial color="#7f888d" roughness={0.4} clearcoat={0.4} /></RoundedBox>
    {/* 模型的底座和罩子 */}
    <RoundedBox args={[1.72, 0.07, 0.46]} radius={0.016} position={[0, R1.top + 0.035, 0]} castShadow><meshStandardMaterial color="#1c2024" roughness={0.5} metalness={0.4} /></RoundedBox>
    <mesh position={[0, yc, 0]} renderOrder={8}><boxGeometry args={[1.6, H + 0.04, 0.36]} /><meshPhysicalMaterial color="#eaf4f8" transparent opacity={0.06} roughness={0.03} clearcoat={1} depthWrite={false} /><Edges color="#b9c6cc" /></mesh>
    {/* 电解液 */}
    <mesh position={[0, yc - 0.03, 0]} renderOrder={4}><boxGeometry args={[1.5, H - 0.06, 0.32]} /><meshStandardMaterial color="#f1e4a0" transparent opacity={0.07} depthWrite={false} roughness={0.2} /></mesh>
    {/* 集流体：铜箔、铝箔，各带一片极耳 */}
    <mesh position={[-0.76, yc, 0]} castShadow><boxGeometry args={[0.03, H, 0.3]} /><Metal kind="copper" grain="brushed" /></mesh>
    <mesh position={[0.76, yc, 0]} castShadow><boxGeometry args={[0.03, H, 0.3]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <mesh position={[-0.77, 1.44, 0]}><boxGeometry args={[0.012, 0.16, 0.1]} /><Metal kind="copper" grain="brushed" /></mesh>
    <mesh position={[0.77, 1.44, 0]}><boxGeometry args={[0.012, 0.16, 0.1]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    {/* 石墨：六层深灰的薄片；钴酸锂：六层蓝紫色的厚片 */}
    {layers.map(y => <group key={y}>
      <RoundedBox args={[w, 0.02, 0.3]} radius={0.006} position={[(R1.an[0] + R1.an[1]) / 2, y, 0]} castShadow><meshStandardMaterial color="#1b1d20" roughness={0.42} metalness={0.4} /></RoundedBox>
      <RoundedBox args={[w, 0.036, 0.3]} radius={0.008} position={[(R1.ca[0] + R1.ca[1]) / 2, y, 0]} castShadow><meshPhysicalMaterial color="#4352b8" roughness={0.4} clearcoat={0.3} /></RoundedBox>
    </group>)}
    {/* 隔膜：白色多孔的薄片 */}
    <mesh position={[0, yc, 0]}><boxGeometry args={[0.022, H, 0.31]} /><meshStandardMaterial map={sep} alphaTest={0.4} transparent roughness={0.8} side={THREE.DoubleSide} /></mesh>
    <Ions inCathode={inCathode} />
    {/* 外电路：一圈铜导线，中间接一台小设备 */}
    <Cable pts={WIRE.slice(0, 3)} r={0.011} color="#c97a4a" metal />
    <Cable pts={WIRE.slice(3)} r={0.011} color="#c97a4a" metal />
    <RoundedBox args={[0.46, 0.2, 0.2]} radius={0.02} position={[0, R1.wire, 0]} castShadow><meshPhysicalMaterial color={circuit === 'charge' ? '#e9edef' : '#31373d'} roughness={0.4} clearcoat={0.4} /></RoundedBox>
    <Screen lines={[[circuit === 'load' ? '负载' : circuit === 'charge' ? '充电机' : '断开', circuit === 'open' ? '#8a949b' : circuit === 'load' ? '#ffd34d' : '#7dffb0']]} w={0.36} h={0.12} size={64} position={[0, R1.wire, 0.101]} />
    <mesh position={[0, R1.wire + 0.15, 0]}><sphereGeometry args={[0.05, 20, 16]} /><meshStandardMaterial color="#fff6d8" emissive="#ffd880" emissiveIntensity={circuit === 'load' && flow ? 2.4 : 0} transparent opacity={0.9} roughness={0.2} toneMapped={false} /></mesh>
    <mesh position={[0, R1.wire + 0.105, 0]}><cylinderGeometry args={[0.03, 0.036, 0.03, 20]} /><Metal kind="brass" grain="turned" /></mesh>
    <Flow pts={WIRE} n={14} speed={flow * 0.5} color={COL.e} size={0.017} on={flow !== 0} />
    {flow !== 0 && <ForceArrow tip={[flow > 0 ? -0.5 : 0.5, R1.wire + 0.1, 0] as V3} dir={[-flow, 0, 0]} len={0.24} color={COL.cur} thick={0.4} />}
    {/* 旁边立着一只真的电芯 */}
    <group position={[0.66, R1.top, 0.4]} rotation-y={-0.22}><Prismatic /></group>
  </group>
}
