// 几根并排的柱子：立在沙盘上比大小。负数往下伸不进沙盘，改成红色的矮柱，顶上是空心的框，一眼看出是倒赔。
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export function Bars({ x, z, y, items, per, w = 0.4, show = true }: { x: number; z: number; y: number; items: { v: number; c: string }[]; per: number; w?: number; show?: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]), cur = useRef<number[]>([])
  useFrame((_, dt) => { const k = 1 - Math.exp(-Math.min(dt, 1 / 30) * 5); items.forEach((s, i) => { const to = show ? Math.max(0.06, Math.abs(s.v) * per) : 0; cur.current[i] = (cur.current[i] ?? 0) + (to - (cur.current[i] ?? 0)) * k; const m = refs.current[i]; if (!m) return; m.visible = cur.current[i] > 0.01; m.scale.y = Math.max(0.001, cur.current[i]); m.position.y = 0.03 + cur.current[i] / 2 }) })
  const n = items.length, gap = w * 1.35
  return <group position={[x, y, z]}>
    <mesh position-y={0.015} receiveShadow><boxGeometry args={[gap * n + 0.2, 0.05, w + 0.24]} /><meshStandardMaterial color="#e9e6de" roughness={0.45} /></mesh>
    {items.map((s, i) => <mesh key={i} ref={m => { refs.current[i] = m }} position-x={(i - (n - 1) / 2) * gap} castShadow><boxGeometry args={[w, 1, w]} /><meshPhysicalMaterial color={s.v < 0 ? '#d8392c' : s.c} emissive={s.v < 0 ? '#d8392c' : s.c} emissiveIntensity={0.25} roughness={0.25} clearcoat={0.6} transparent opacity={s.v < 0 ? 0.55 : 1} wireframe={false} /></mesh>)}
  </group>
}
