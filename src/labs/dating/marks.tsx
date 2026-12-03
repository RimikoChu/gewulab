// 岩壁上的标记：可以点的粗网格（真岩壁点太多，鼠标一动就算一遍太慢）、沿表面走的亮线、标尺。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { S, onWall, wallZ } from './geo'

/** 点岩壁：返回点到的 x、高度（m） */
export function PickWall({ x0, x1, onPick }: { x0: number; x1: number; onPick: (x: number, y: number) => void }) {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry((x1 - x0) * S, 15, 40, 20), p = g.attributes.position; g.translate((x0 + x1) / 2 * S, 7.5, 0); for (let i = 0; i < p.count; i++) p.setZ(i, wallZ(p.getX(i) / S, p.getY(i) / S) + 0.3); return g }, [x0, x1])
  return <mesh geometry={geo} onClick={e => { if (e.delta > 6) return; e.stopPropagation(); onPick(e.point.x / S, e.point.y / S) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
}
/** 岩壁上一条亮线：沿岩石表面走，点按米 */
export function Trace({ pts, color = '#ffe27a', r = 0.05, pulse = true }: { pts: [number, number][]; color?: string; r?: number; pulse?: boolean }) {
  const key = JSON.stringify(pts), geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(...onWall(x, y, 0.16)))), pts.length * 6, r, 8), [key, r]), m = useRef<THREE.MeshBasicMaterial>(null)   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(s => { if (m.current) m.current.opacity = pulse ? 0.75 + 0.25 * Math.sin(s.clock.elapsedTime * 4) : 1 })
  return <mesh geometry={geo} renderOrder={5}><meshBasicMaterial ref={m} color={color} transparent toneMapped={false} depthTest={false} /></mesh>
}
/** 立在岩壁前的标尺：每 100 m 一格，红白相间 */
export function Staff({ x }: { x: number }) {
  const z = useMemo(() => Math.max(...[0, 60, 120, 240].map(y => wallZ(x, y))) + 0.9, [x])
  return <group position={[x * S, 0, z]}>
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position-y={(i + 0.5) * 100 * S} castShadow><cylinderGeometry args={[0.04, 0.04, 100 * S, 12]} /><meshStandardMaterial color={i % 2 ? '#f2efe6' : '#c8402f'} roughness={0.5} /></mesh>)}
  </group>
}
