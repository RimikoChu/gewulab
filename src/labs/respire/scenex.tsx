// 酶和细胞呼吸 · 拓展课画的会动的东西：酸奶罐压力表的指针、跑道上跑步的人（半透明，腿部肌肉按乳酸的多少亮起）、冷库里墙上气体浓度表的屏。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Led } from '@/lab-kit'
import { ST } from './layout'
import { COLD, RUN, YOG } from './plant'

/** 两只酸奶罐压力表的指针：rise 0–1 是指针转过的比例 */
export function Needles({ rise }: { rise: [number, number] }) {
  const refs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], cur = useRef([0, 0])
  useFrame((_, dt) => { refs.forEach((r, i) => { cur.current[i] += (rise[i] - cur.current[i]) * (1 - Math.exp(-Math.min(dt, 1 / 30) / 0.8)); if (r.current) r.current.rotation.z = 2.2 - cur.current[i] * 3.6 }) })
  return <group>{YOG.xs.map((x, i) => <group key={x} position={[x, YOG.h + 1.62, YOG.z + 0.08]}>
    <group ref={refs[i]}><mesh position-y={0.13}><boxGeometry args={[0.02, 0.26, 0.01]} /><meshBasicMaterial color="#c0392b" /></mesh></group>
    {Array.from({ length: 9 }, (_, k) => { const a = 2.2 - k * 0.45; return <mesh key={k} position={[-Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0]} rotation-z={a}><boxGeometry args={[0.012, 0.05, 0.005]} /><meshBasicMaterial color="#2a2f33" /></mesh> })}
  </group>)}</group>
}
/** 冷库墙上气体浓度表的读数 */
export function ColdMeter({ text }: { text: string }) {
  return <Led text={text} w={1.0} h={0.42} position={[COLD.x + COLD.w / 2 - 1.3, 4.95, COLD.z - COLD.d / 2 + 0.52]} />
}

/** 跑步的人：半透明的身体，大腿前侧的肌肉按乳酸的多少变红变亮；speed 0 站着、1 慢跑、2 冲刺 */
export function Runner({ speed, acid }: { speed: number; acid: number }) {
  const root = useRef<THREE.Group>(null), legs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], shins = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], arms = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  const muscle = useRef<THREE.MeshStandardMaterial[]>([]), st = useRef({ x: ST.run - 4, dir: 1, ph: 0, sp: 0, a: 0 })
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#bcd6e6', transparent: true, opacity: 0.42, roughness: 0.25, clearcoat: 0.6, depthWrite: false }), [])
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), S = st.current
    S.sp += (speed - S.sp) * (1 - Math.exp(-dt / 0.6)); S.a += (acid - S.a) * (1 - Math.exp(-dt / 1.2))
    const v = S.sp * 3.2, f = 1.4 + S.sp * 1.2
    // 在跑道上来回跑：跑到头转身
    S.x += v * dt * S.dir; if (S.x > ST.run + 6) S.dir = -1; if (S.x < ST.run - 6) S.dir = 1
    S.ph += dt * f * Math.PI * 2 * (S.sp > 0.05 ? 1 : 0)
    const amp = Math.min(1, S.sp) * (0.5 + S.sp * 0.2)
    if (root.current) { root.current.position.set(S.x, Math.abs(Math.sin(S.ph)) * 0.12 * Math.min(1, S.sp), RUN.z); root.current.rotation.set(0, S.dir > 0 ? 0 : Math.PI, -S.sp * 0.08) }
    legs.forEach((l, i) => { if (l.current) l.current.rotation.z = Math.sin(S.ph + i * Math.PI) * amp })
    shins.forEach((l, i) => { if (l.current) l.current.rotation.z = -Math.max(0, Math.sin(S.ph + i * Math.PI + 1.2)) * amp * 1.4 })
    arms.forEach((l, i) => { if (l.current) l.current.rotation.z = -Math.sin(S.ph + i * Math.PI) * amp * 0.9 })
    for (const m of muscle.current) if (m) { m.color.set('#c97a6a').lerp(new THREE.Color('#ff3b2a'), S.a); m.emissiveIntensity = 0.1 + S.a * 1.1 }
  })
  const cap = (r: number, l: number) => <capsuleGeometry args={[r, l, 6, 14]} />
  let k = 0
  const mus = (pos: [number, number, number], r: number, l: number) => <mesh position={pos}>{cap(r, l)}<meshStandardMaterial ref={m => { muscle.current[k++] = m! }} color="#c97a6a" emissive="#ff3b2a" emissiveIntensity={0.1} roughness={0.5} /></mesh>
  return <group ref={root} scale={1.05}>
    {/* 躯干、头 */}
    <mesh position-y={4.9} material={skin}>{cap(0.55, 1.6)}</mesh>
    <mesh position-y={6.55} material={skin}><sphereGeometry args={[0.48, 24, 18]} /></mesh>
    {/* 两条腿：大腿（里面一块股四头肌）、小腿；髋在 y = 3.75 */}
    {[0, 1].map(i => <group key={i} ref={legs[i]} position={[0, 3.75, i ? -0.3 : 0.3]}>
      <mesh position-y={-0.95} material={skin}>{cap(0.3, 1.3)}</mesh>
      {mus([0.12, -0.95, 0], 0.2, 1.0)}
      <group ref={shins[i]} position-y={-1.9}>
        <mesh position-y={-0.85} material={skin}>{cap(0.22, 1.3)}</mesh>
        {mus([-0.08, -0.6, 0], 0.15, 0.6)}
        <mesh position={[0.18, -1.78, 0]} material={skin}><boxGeometry args={[0.6, 0.18, 0.3]} /></mesh>
      </group>
    </group>)}
    {[0, 1].map(i => <group key={i} ref={arms[i]} position={[0, 5.75, i ? -0.72 : 0.72]}>
      <mesh position-y={-0.8} material={skin}>{cap(0.17, 1.2)}</mesh>
    </group>)}
  </group>
}
