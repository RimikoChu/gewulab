// 疾控中心大厅里的玻璃水柜：不锈钢底座上的方形玻璃柜，一人高，柜角有铝包角和螺栓，正面贴 0 到 10 万的刻度条，柜顶一块铭牌。
// 两柜之间是一段不锈钢管，管上一只手轮阀和一只圆表盘的流量表，管上的箭头只朝右（水只能从易感流到感染、再流到康复）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, bolts, disc } from '@/lab-kit'
import { FONT } from './board'
import { canvasTex } from './parts'

export const TANK = { w: 1.7, h: 2.5, d: 1.2, base: 0.32, gap: 1.1 }
const IN = TANK.h - 0.12
/** 刻度条：0 到 10 万，每 1 万一格 */
function makeScale() {
  return canvasTex(128, 1024, g => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 1024)
    g.fillStyle = '#1d2327'; g.font = `700 34px ${FONT}`; g.textAlign = 'right'; g.textBaseline = 'middle'
    for (let k = 0; k <= 50; k++) { const y = 1012 - k * (1000 / 50); g.fillRect(0, y - 1.5, k % 5 === 0 ? 46 : 22, 3); if (k % 10 === 0 && k > 0) g.fillText(`${k / 5}万`, 124, y) }
    g.fillText('0', 124, 1000)
  })
}
function makePlate(s: string, col: string) {
  return canvasTex(512, 128, g => {
    g.fillStyle = '#d9dcdc'; g.fillRect(0, 0, 512, 128); g.fillStyle = col; g.fillRect(0, 0, 18, 128)
    g.fillStyle = '#1d2327'; g.font = `700 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 266, 66)
  })
}

/** 一只水柜：原点在底座底面中心，正面朝 +z。frac 是水位（占满柜的几成） */
export function Tank({ name, color, frac, glow = false }: { name: string; color: string; frac: number; glow?: boolean }) {
  const scale = useMemo(makeScale, []), plate = useMemo(() => makePlate(name, color), [name, color])
  const ring = useMemo(() => bolts(1, 0, 0.03), [])
  const w = TANK.w, d = TANK.d, h = TANK.h, b = TANK.base
  const lvl = Math.max(0.004, Math.min(1, frac)) * IN
  const water = useMemo(() => new THREE.Color(color), [color])
  return (
    <group>
      {/* 不锈钢底座：带倒角，四个调平脚 */}
      <RoundedBox args={[w + 0.16, b, d + 0.16]} radius={0.03} position={[0, b / 2 + 0.05, 0]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <mesh key={i} position={[x * (w / 2 - 0.02), 0.025, z * (d / 2 - 0.02)]}><cylinderGeometry args={[0.05, 0.06, 0.05, 16]} /><Metal kind="steel" grain="turned" /></mesh>)}
      <group position={[0, b + 0.05, 0]}>
        {/* 玻璃：五块板，有厚度 */}
        {[[0, h / 2, d / 2, w, h, 0.02], [0, h / 2, -d / 2, w, h, 0.02], [w / 2, h / 2, 0, 0.02, h, d], [-w / 2, h / 2, 0, 0.02, h, d]].map(([x, y, z, a, bb, c], i) => (
          <mesh key={i} position={[x, y, z]} renderOrder={6}><boxGeometry args={[a, bb, c]} /><meshStandardMaterial color="#d8eef2" transparent opacity={0.08} roughness={0.02} metalness={0.1} envMapIntensity={1.4} depthWrite={false} /></mesh>
        ))}
        <mesh position={[0, 0.03, 0]}><boxGeometry args={[w - 0.04, 0.06, d - 0.04]} /><meshStandardMaterial color="#e6eaec" roughness={0.4} /></mesh>
        {/* 水：颜色就是这一群人的颜色 */}
        <mesh position={[0, 0.06 + lvl / 2, 0]} renderOrder={4}><boxGeometry args={[w - 0.05, lvl, d - 0.05]} /><meshStandardMaterial color={water} transparent opacity={0.88} roughness={0.12} emissive={water} emissiveIntensity={glow ? 0.45 : 0.35} /></mesh>
        <mesh position={[0, 0.062 + lvl, 0]} rotation-x={-Math.PI / 2} renderOrder={5}><planeGeometry args={[w - 0.05, d - 0.05]} /><meshStandardMaterial color={water} roughness={0.05} metalness={0.2} transparent opacity={0.9} /></mesh>
        {/* 铝包角、上下框、螺栓 */}
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <mesh key={i} position={[x * w / 2, h / 2, z * d / 2]} castShadow><boxGeometry args={[0.07, h + 0.04, 0.07]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
        {[0, h].map(y => [[0, d / 2, w, 0.06], [0, -d / 2, w, 0.06], [w / 2, 0, 0.06, d], [-w / 2, 0, 0.06, d]].map(([x, z, a, c], i) => <mesh key={`${y}${i}`} position={[x, y, z]}><boxGeometry args={[a + 0.04, 0.07, c + 0.04]} /><Metal kind="aluminum" grain="brushed" /></mesh>))}
        {[-1, 1].map(x => [0.2, h / 2, h - 0.2].map(y => <mesh key={`${x}${y}`} geometry={ring} position={[x * w / 2, y, d / 2 + 0.035]} rotation-x={Math.PI / 2} scale={[1, 0.5, 1]}><Metal kind="steel" grain="turned" /></mesh>))}
        {/* 刻度条、铭牌 */}
        <mesh position={[-w / 2 + 0.11, 0.06 + IN / 2, d / 2 + 0.012]}><planeGeometry args={[0.13, IN]} /><meshStandardMaterial map={scale} roughness={0.6} /></mesh>
        <mesh position={[0, h + 0.2, d / 2 - 0.05]} castShadow><boxGeometry args={[0.9, 0.26, 0.03]} /><Metal kind="stainless" grain="brushed" /></mesh>
        <mesh position={[0, h + 0.2, d / 2 - 0.033]}><planeGeometry args={[0.84, 0.2]} /><meshStandardMaterial map={plate} roughness={0.5} metalness={0.3} /></mesh>
        {[-0.4, 0.4].map(x => <mesh key={x} position={[x, h + 0.04, d / 2 - 0.05]}><boxGeometry args={[0.03, 0.12, 0.03]} /><Metal kind="stainless" /></mesh>)}
      </group>
    </group>
  )
}

/** 两柜之间的管段：法兰、手轮阀、流量表。rate 是这一段的流量（人/天），max 是表盘满格；spin 为真时手轮转着 */
export function Valve({ len, rate, max, spin }: { len: number; rate: number; max: number; spin: boolean }) {
  const wheel = useRef<THREE.Group>(null), needle = useRef<THREE.Group>(null), ang = useRef(-0.75 * Math.PI)
  const flange = useMemo(() => disc(0.075, 0.025, { hole: 0.03 }), [])
  const nb = useMemo(() => bolts(6, 0.058, 0.016), [])
  const dial = useMemo(() => canvasTex(256, 256, g => {
    g.fillStyle = '#f3f2ec'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill()
    g.strokeStyle = '#1d2327'; g.lineWidth = 4
    for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.75 + 1.5 * k / 10); g.beginPath(); g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.lineTo(128 + Math.cos(a) * (k % 5 ? 108 : 116), 128 + Math.sin(a) * (k % 5 ? 108 : 116)); g.stroke() }
    g.fillStyle = '#1d2327'; g.font = `700 30px ${FONT}`; g.textAlign = 'center'; g.fillText('人/天', 128, 190)
  }), [])
  useFrame((_, dt) => {
    const k = Math.max(0, Math.min(1, rate / max)), target = -(0.75 + 1.5 * k) * Math.PI   // 表盘刻度从左下转到右下
    ang.current += (target - ang.current) * Math.min(1, dt * 6)
    if (needle.current) needle.current.rotation.z = ang.current
    if (wheel.current && spin) wheel.current.rotation.y += dt * 3
  })
  const y = 0.42
  return (
    <group>
      <mesh position={[0, y, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.04, 0.04, len, 20]} /><Metal kind="stainless" grain="brushed" /></mesh>
      {[-len / 2 + 0.02, len / 2 - 0.045, -0.24, 0.215].map((x, i) => <group key={i} position={[x, y, 0]} rotation-z={-Math.PI / 2}><mesh geometry={flange}><Metal kind="stainless" grain="turned" /></mesh><mesh geometry={nb} position={[0, 0.025, 0]}><Metal kind="steel" /></mesh></group>)}
      {/* 阀体和手轮 */}
      <mesh position={[0, y, 0]} castShadow><sphereGeometry args={[0.085, 20, 14]} /><Metal kind="brass" grain="cast" /></mesh>
      <mesh position={[0, y + 0.12, 0]}><cylinderGeometry args={[0.018, 0.018, 0.16, 10]} /><Metal kind="steel" /></mesh>
      <group ref={wheel} position={[0, y + 0.2, 0]}>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.09, 0.012, 10, 32]} /><meshStandardMaterial color="#b3261e" roughness={0.45} /></mesh>
        {[0, 1, 2].map(i => <mesh key={i} rotation-y={i * Math.PI / 3}><boxGeometry args={[0.18, 0.012, 0.012]} /><meshStandardMaterial color="#b3261e" roughness={0.45} /></mesh>)}
      </group>
      {/* 流量表：立在管子上，表盘朝前 */}
      <group position={[0.38, y + 0.2, 0]}>
        <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.02, 0.02, 0.18, 10]} /><Metal kind="stainless" /></mesh>
        <mesh rotation-x={Math.PI / 2} position={[0, 0.06, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.05, 32]} /><Metal kind="chrome" /></mesh>
        <mesh position={[0, 0.06, 0.026]}><circleGeometry args={[0.088, 32]} /><meshStandardMaterial map={dial} roughness={0.4} /></mesh>
        <group ref={needle} position={[0, 0.06, 0.03]}><mesh position={[0.035, 0, 0]}><boxGeometry args={[0.07, 0.006, 0.004]} /><meshBasicMaterial color="#d22" /></mesh></group>
      </group>
      {/* 管上的箭头：只朝右 */}
      <mesh position={[-0.5, y, 0.045]} rotation-z={-Math.PI / 2}><coneGeometry args={[0.03, 0.08, 3]} /><meshBasicMaterial color="#f5c542" toneMapped={false} /></mesh>
    </group>
  )
}
