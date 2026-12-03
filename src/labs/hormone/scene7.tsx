// 激素调节和稳态 · 第 7 课的场景：圆凳上坐着半透明的受检者；他身边悬着放大的下丘脑—垂体，再过去是放大的肾单位和一段剖开的集合管，下面一只带刻度的集尿瓶。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, lathe, type Label, type RY } from '@/lab-kit'
import { SIT_Y, Seated } from './body'
import { Cup, Cylinder } from './gear'
import { HypoPit, KC, Nephron } from './kidney'
import { clamp, rng, type V3 } from './kit'
import { clearGlass } from './mats'
import type { Drink } from './physics'
import { Beam, inBody } from './scene4'
import { Room, X } from './world'

const P: V3 = [X.seven - 5.5, 0, -0.4], ROT = 0.72, HP: V3 = [X.seven - 1.75, 9.6, 0.2]
function Stool() {
  const g = useMemo(() => ({ seat: lathe([[0, 0], [1.75, 0], [1.95, 0.12], [2.0, 0.36], [1.9, 0.56], [1.6, 0.62], [0, 0.64]] as RY[], { segs: 64 }), base: lathe([[0, 0], [2.0, 0], [2.05, 0.1], [1.7, 0.26], [0.5, 0.42], [0.34, 0.6], [0.34, 3.1], [0, 3.1]] as RY[], { segs: 56 }) }), [])
  return <group position-z={0.5}><mesh geometry={g.seat} position-y={3.08} castShadow receiveShadow><meshPhysicalMaterial color="#c98a3c" roughness={0.5} clearcoat={0.3} /></mesh><mesh geometry={g.base} castShadow receiveShadow><Metal kind="chrome" rough={0.2} /></mesh></group>
}
/** 一小碟咸菜 */
const Dish = () => { const g = useMemo(() => ({ d: lathe([[0, 0], [0.3, 0], [0.62, 0.22], [0.66, 0.26], [0.6, 0.24], [0.3, 0.07], [0, 0.07]] as RY[], { segs: 40 }), b: (() => { const r = rng(4); return Array.from({ length: 14 }, () => [r() * 0.6 - 0.3, 0.14 + r() * 0.16, r() * 0.6 - 0.3, r() * 3] as const) })() }), []); return <group><mesh geometry={g.d} castShadow><meshPhysicalMaterial color="#f2f2ee" roughness={0.25} clearcoat={0.6} side={THREE.DoubleSide} /></mesh>{g.b.map((p, i) => <mesh key={i} position={[p[0], p[1], p[2]]} rotation={[p[3], p[3], 0]}><capsuleGeometry args={[0.05, 0.2, 4, 8]} /><meshStandardMaterial color={i % 3 ? '#8c6b24' : '#b98a2e'} roughness={0.45} /></mesh>)}</group> }
const Drops = ({ k }: { k: number }) => { const ref = useRef<THREE.Group>(null); const at = useMemo<V3[]>(() => [[-0.4, 7.5, 0.82], [0.3, 7.65, 0.78], [0.55, 7.2, 0.72], [-0.6, 6.9, 0.65], [0.05, 7.3, 0.95], [-1.0, 4.2, 0.95], [0.9, 3.9, 1.2], [0.1, 3.2, 1.25], [-0.6, 2.4, 1.2], [0.8, 2.2, 1.15], [-1.3, 3.2, 0.95]], []); useFrame(({ clock }) => ref.current?.children.forEach((c, i) => { const u = (clock.elapsedTime * 0.25 + i * 0.31) % 1; c.position.y = at[i][1] - u * 0.6; c.scale.setScalar(Math.max(0.001, k * Math.min(1, u * 4, (1 - u) * 4))) })); return <group ref={ref}>{at.map((p, i) => <mesh key={i} position={p} renderOrder={10}><sphereGeometry args={[0.085, 12, 9]} /><meshPhysicalMaterial color="#d8f2ff" emissive="#8fd2ff" emissiveIntensity={0.6} roughness={0.05} /></mesh>)}</group> }

export interface Props7 { kind: Drink | null; adh: number; ald: number; d: number; urine: number; sum: number; raise: number; cup: number; zoom: boolean; picked: (0 | 1)[]; onPick: (i: 0 | 1) => void }
function Drip({ rate }: { rate: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => ref.current?.children.forEach((c, i) => { const u = (clock.elapsedTime * (0.6 + 0.35 * rate) + i / 6) % 1; c.position.y = 3.75 - 1.35 * u * u; c.visible = i < 1 + rate }))
  return <group ref={ref}>{[0, 1, 2, 3, 4, 5].map(i => <mesh key={i}><sphereGeometry args={[0.11, 12, 9]} /><meshPhysicalMaterial color={KC.urine} emissive="#b98a14" emissiveIntensity={0.4} roughness={0.1} clearcoat={1} /></mesh>)}</group>
}
export default function Scene7(q: Props7) {
  const open = clamp(0.04 + 0.96 * (q.adh - 20) / 230), up = (p: V3): V3 => [X.seven + p[0], p[1], p[2]]
  const thirst = q.d > 0.8, head = inBody([0.1, 7.5, 0.7], P, ROT, SIT_Y), brain = inBody([0.1, 6.8, 0.2], P, ROT, SIT_Y)
  const glass = useMemo(() => clearGlass(0.06, 0.5), [])
  const kid = inBody([0.8, 1.2, -0.3], P, ROT, SIT_Y)
  const labels: Label[] = q.zoom ? [
    { id: 'ch', at: up([4.0, 8.95, 1.2]), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>管壁上的水通道</small>{open > 0.6 ? '开得多' : open < 0.2 ? '关掉大半' : '开一部分'}</> },
    { id: 'cap', at: up([2.2, 4.9, 1.2]), ax: 0.8, className: 'scene-tag -translate-y-1/2', children: '毛细血管' },
    { id: 'lum', at: up([4.0, 5.9, 1.5]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>集合管里</small>{q.urine > 2 ? '水直接流走' : '剩下的尿'}</> },
  ] : [
    { id: 'h', at: [HP[0] - 0.2, HP[1] + 4.75, 0.6], ax: 0.5, className: `scene-tag -translate-y-1/2 ${q.picked.includes(0) ? 'key' : ''}`, children: q.picked.includes(0) ? <><small>下丘脑</small>分泌</> : '下丘脑' },
    { id: 'p', at: [HP[0] - 1.1, HP[1] - 1.15, 1], ax: 0.6, className: `scene-tag -translate-y-1/2 ${q.picked.includes(1) ? 'key' : ''}`, children: q.picked.includes(1) ? <><small>垂体</small>释放</> : '垂体' },
    { id: 'n', at: up([1.0, 3.55, 0.6]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: '肾小管' },
    { id: 'c', at: up([4.0, 7.4, 1.4]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: '集合管' },
    { id: 'u', at: up([5.4, 1.9, 0.8]), ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>尿</small>{q.sum.toFixed(0)} mL</> },
    { id: 'thirst', at: [head[0] - 0.9, head[1] + 0.2, head[2] + 0.5], ax: 1, className: 'scene-tag pop -translate-y-1/2', style: { opacity: thirst ? 1 : 0, background: '#ffd86b', color: '#4a3400' }, children: '渴' },
    { id: 'ald', at: [kid[0] - 0.4, kid[1] + 0.75, kid[2] + 1.6], ax: 0.8, className: 'scene-tag key -translate-y-1/2', style: { opacity: q.ald > 110 ? 1 : 0 }, children: '醛固酮增加' },
  ]
  const toH = useMemo<V3>(() => [HP[0] - 0.3, HP[1] + 1.8, HP[2] - 0.6], []), toK = useMemo<V3>(() => [X.seven + 1.8, 7.6, -0.8], [])
  return <Room at={q.zoom ? 'duct' : 'seven'} labels={labels}>
    <group position={P} rotation-y={ROT}><Stool /></group>
    <Seated position={[P[0], P[1] + SIT_Y, P[2]]} rotation={ROT} look={{ show: ['brain', 'hypo', 'pit', 'kidney', 'adr', 'bladder', 'stomach', 'heart'], dim: 0.4, hi: { hypo: 0.9, pit: 0.7, kidney: 0.5, brain: thirst ? 0.8 : 0, adr: q.ald > 110 ? 1 : 0, stomach: q.raise > 0 ? 0.5 : 0, bladder: clamp(q.sum / 200) }, raise: q.raise, tint: '#ffb39a', tintK: q.kind === 'sweat' && q.raise >= 0 && q.ald > 101 ? 0.35 : 0 }}
      inHand={q.kind === 'salty' ? <Dish /> : <Cup fill={q.cup} color={q.kind === 'saline' ? '#dbe6ea' : '#9fd6f2'} r={0.46} h={1.5} />}>
      <Drops k={q.kind === 'sweat' ? clamp((q.ald - 100) / 40) : 0} />
    </Seated>
    <Beam from={brain} to={toH} r={1.9} color="#e3d0ff" /><Beam from={kid} to={toK} r={4.4} color="#ffd9c2" />
    <group position={HP}><HypoPit adh={q.adh} sel={q.picked} onPick={q.onPick} /></group>
    <group position={[X.seven, 0, 0]}>
      <Nephron open={open} urine={q.urine} na={clamp((q.ald - 100) / 80)} adh={q.adh} dark={clamp((q.adh - 60) / 190)} />
      <group position={[4.0, 0, 0.4]}><Drip rate={q.urine} /><RoundedBox args={[3.4, 0.9, 2.6]} radius={0.12} position={[0, 0.45, 0]} castShadow receiveShadow><meshStandardMaterial color="#d5dad7" roughness={0.5} /></RoundedBox><group position-y={0.92}><Cylinder r={1.05} h={2.1} fill={0.04 + q.sum / 300} color={q.adh > 150 ? '#e3a92c' : '#f5e08a'} label="300 mL" ticks={6} /></group></group>
      <mesh position={[4.0, 3.68, 0.3]} material={glass} renderOrder={7}><cylinderGeometry args={[1.15, 0.35, 0.5, 40, 1, true]} /></mesh>
    </group>
  </Room>
}
