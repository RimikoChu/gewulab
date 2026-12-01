// 物质进出细胞 · 拓展课的器材：实验台最右端三只培养皿（清水、生理盐水、浓盐水），每只上方悬一个放大圈，里面一个红细胞；
// 旁边三盆绿萝（浇清水、浇适量肥水、浇过量肥水）。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Beam, Dish, Lens, Pothos } from './gear'
import { clamp, ease } from './kit'
import type { Bath, Feed } from './physics'
import { M } from './world'

/** 三只培养皿和放大圈的位置（相对这一格的原点） */
export const DISHES: { bath: Bath; x: number; name: string; liquid: string }[] = [
  { bath: 'water', x: -4.6, name: '清水', liquid: '#d8ecf2' },
  { bath: 'saline', x: -3.2, name: '0.9% 氯化钠溶液', liquid: '#dfe9ee' },
  { bath: 'brine', x: -1.8, name: '浓盐水', liquid: '#e9eee6' },
]
export const LENS_Y = 0.98, LENS_R = 0.55
export const POTS: { feed: Feed; x: number; name: string }[] = [{ feed: 'water', x: 3.6, name: '浇清水' }, { feed: 'some', x: 4.9, name: '适量肥水' }, { feed: 'much', x: 6.2, name: '过量肥水' }]

/** 红细胞的截面：两面凹的圆饼（Evans–Fung 的形状），r 从 0 到 1 */
const biconcave = (r: number) => { const s = Math.max(0, 1 - r * r); return 0.5 * Math.sqrt(s) * (0.207 + 2.003 * r * r - 1.123 * r ** 4) }
/** 一个红细胞：fate 是它会变成什么样；k 是变化的进度（0–1，每帧读） */
function Rbc({ fate, k }: { fate: 'burst' | 'normal' | 'shrink'; k: MutableRefObject<number> }) {
  const { geo, base, sphere } = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 64, 40), p = g.attributes.position, base = new Float32Array(p.count * 3), sphere = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), h = biconcave(Math.min(1, r)) * Math.sign(y || 1)
      base.set([x, h + (Math.abs(y) < 1e-6 ? 0 : 0), z], i * 3); sphere.set([x * 0.82, y * 0.82, z * 0.82], i * 3)
    }
    return { geo: g, base, sphere }
  }, [])
  const mesh = useRef<THREE.Mesh>(null), mat = useRef<THREE.MeshPhysicalMaterial>(null), last = useRef(-1)
  useFrame(({ clock }) => {
    const t = k.current, p = geo.attributes.position as THREE.BufferAttribute
    if (Math.abs(t - last.current) < 1e-4 && fate !== 'burst') return
    last.current = t
    const a = fate === 'burst' ? ease(clamp(t / 0.7)) : 0, c = fate === 'shrink' ? ease(t) : 0
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2]
      let x = bx + (sphere[i * 3] - bx) * a, y = by + (sphere[i * 3 + 1] - by) * a, z = bz + (sphere[i * 3 + 2] - bz) * a
      if (c > 0) { const ang = Math.atan2(z, x), spike = 1 + 0.12 * c * Math.max(0, Math.sin(ang * 11) * Math.sin(y * 9 + ang * 3)); const s = 1 - 0.22 * c; x *= s * spike; y *= s * (1 + 0.3 * c); z *= s * spike }
      p.setXYZ(i, x, y, z)
    }
    p.needsUpdate = true; geo.computeVertexNormals()
    if (mesh.current && mat.current) {
      // 涨到球形以后破掉：膜变透明、散开
      const burst = fate === 'burst' ? clamp((t - 0.72) / 0.2) : 0
      mesh.current.scale.setScalar(1 + 0.18 * a + burst * 0.25)
      mat.current.opacity = 1 - burst * 0.68; mat.current.color.set(burst > 0 ? '#e89a92' : '#c8322c')
      mesh.current.rotation.y = clock.elapsedTime * 0.2
    }
  })
  return <mesh ref={mesh} geometry={geo} rotation-x={1.05}><meshPhysicalMaterial ref={mat} color="#c8322c" roughness={0.35} sheen={0.8} sheenColor="#ffb0a0" clearcoat={0.4} transparent emissive="#5a0a08" emissiveIntensity={0.35} /></mesh>
}

export function BenchX({ rbc, droop }: { rbc: MutableRefObject<number>; droop: number }) {
  return <group>
    {DISHES.map(d => <group key={d.bath} position={[d.x, 0, 0.3]}>
      <group scale={1.5}><Dish color={d.liquid} skin="#b8322c" lid={false} /></group>
      <Beam from={[0, 0.09 * M, 0]} to={[0, LENS_Y - 0.1, -0.35]} r0={0.05} r1={LENS_R * 0.85} opacity={0.05} />
      <group position={[0, LENS_Y, 0]} rotation-x={-0.18}><Lens r={LENS_R} tint="#e6eef2"><group position-z={0.02} scale={0.36}><Rbc fate={d.bath === 'water' ? 'burst' : d.bath === 'saline' ? 'normal' : 'shrink'} k={rbc} /></group></Lens></group>
    </group>)}
    {POTS.map(p => <group key={p.feed} position={[p.x, 0, 0.1]} rotation-y={p.x * 0.7}><Pothos droop={p.feed === 'much' ? droop : 0} /></group>)}
  </group>
}
