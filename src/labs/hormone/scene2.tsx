// 激素调节和稳态 · 第 2 课的场景：检验室的滴定台。三只烧杯（自来水、缓冲液、肝匀浆）、两只滴瓶、后面的架子上放着 pH 计和一条 pH 色带，指针跟着读数走。
// 器材画成实物的三倍左右，好看清液面和滴管。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, type Label } from '@/lab-kit'
import { Beaker, DropBottle, Dropper, Electrode, Hand, PhMeter } from './gear'
import { clamp, lerp, smooth, type V3 } from './kit'
import { canvasTex } from './mats'
import type { Kind, Stuff } from './physics'
import { curveOf } from './sdf'
import { Room, TOP, X } from './world'

const K = 0.37, B = 0.27          // 1 cm 画成多少
const O: V3 = [X.two, TOP, 0]
const BX: Record<Stuff, number> = { water: -3.1, buffer: -1.1, liver: 0.9 }
const BZ = 0.35
const LOOK: Record<Stuff, { color: string; opacity: number; cloudy?: boolean; name: string }> = { water: { color: '#cfe8f2', opacity: 0.35, name: '自来水' }, buffer: { color: '#bfe3e8', opacity: 0.42, name: '缓冲液' }, liver: { color: '#b0705c', opacity: 0.93, cloudy: true, name: '肝匀浆' } }
const BOT: Record<Kind, number> = { acid: 2.72, base: 3.95 }, BOTZ = 0.9
const SW = 4.3, SY = 4.15, SX = 1.75, SH = 3.12, MX = -2.6
export const STRIP = ['#d5263a', '#e4502f', '#f07c2c', '#f5a92f', '#f2cf3d', '#cfd94a', '#8ccb52', '#3fae63', '#2a9d87', '#2c86a8', '#2f69b8', '#3d4fb5', '#5140a6', '#5d3590', '#57286f']
const strip = () => canvasTex(1120, 200, g => {
  const q = g.createLinearGradient(0, 0, 1120, 0); STRIP.forEach((c, i) => q.addColorStop(i / 14, c)); g.fillStyle = q; g.fillRect(0, 0, 1120, 200)
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.font = '700 58px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  for (let i = 0; i <= 14; i++) { const x = 18 + i * 1084 / 14; g.fillRect(x - 2, 0, 4, i % 7 ? 34 : 56); if (i % 2 === 0 || i === 7) g.fillText(String(i), clamp(x, 34, 1086), 112) }
})
/** p：这一轮滴加进行到哪（0–1，0 表示没在滴）；drops：已经滴了几滴 */
interface Props { stuff: Stuff; kind: Kind; drops: Record<Stuff, number>; p: number; value: number; text: string; onBottle: (k: Kind) => void }
function Bench({ stuff, kind, drops, p, value, text, onBottle }: Props) {
  const tex = useMemo(strip, []), needle = useRef<THREE.Group>(null), v = useRef(value), el = useRef<THREE.Group>(null), hand = useRef<THREE.Group>(null), drop = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null)
  const cable = useRef<THREE.Mesh>(null), lastX = useRef(99)
  const bx = BX[stuff], moving = p > 0 && p < 1
  useFrame((_, dt) => {
    const h = Math.min(dt, 0.05); v.current += (value - v.current) * (1 - Math.exp(-h / 0.18))
    if (needle.current) needle.current.position.x = SX - SW / 2 + SW * (18 + 1084 * v.current / 14) / 1120
    // 电极跟着走到选中的那一杯：先提起来，平移，再放下
    const e = el.current
    if (e) {
      const d = bx - e.position.x, far = Math.abs(d) > 0.02
      e.position.y += ((far ? 2.0 : 0.16) - e.position.y) * (1 - Math.exp(-h / 0.16)); if (e.position.y > 1.5 || !far) e.position.x += d * (1 - Math.exp(-h / 0.22))
      if (cable.current && Math.abs(e.position.x + e.position.y * 7 - lastX.current) > 0.02) { lastX.current = e.position.x + e.position.y * 7; const a: V3 = [e.position.x - 0.28, e.position.y + 3.28, BZ - 0.15]; cable.current.geometry.dispose(); cable.current.geometry = new THREE.TubeGeometry(curveOf([a, [a[0] + 0.12, a[1] + 0.04, BZ - 0.3], [lerp(a[0], MX + 1.7, 0.5), SH - 0.42, -0.4], [MX + 1.75, SH - 0.12, -0.55], [MX + 1.6, SH + 0.3, -1.1], [MX + 1.05, SH + 0.5, -1.7]]), 60, 0.035, 8) }
    }
    const g = hand.current
    if (g) {
      // 手拿着滴管：从滴瓶上方到烧杯上方，滴完回去
      const go = smooth(0, 0.2, p), bk = smooth(0.84, 1, p), k = go * (1 - bk)
      g.position.set(lerp(BOT[kind], bx + 0.32, k), lerp(0.3, 2.75, smooth(0, 0.1, p) * (1 - smooth(0.92, 1, p))) + 0.25 * Math.sin(k * Math.PI), lerp(BOTZ, BZ + 0.25, k))
    }
    const on = p > 0.24 && p < 0.82, q = on ? ((p - 0.24) / 0.58 * 10) % 1 : 0
    if (drop.current) { drop.current.visible = on; const top = 2.72, bot = 0.2 + 3.4 * K; drop.current.position.set(bx + 0.32, top - (top - bot) * q * q, BZ + 0.25); drop.current.scale.setScalar(q < 0.95 ? 1 : 0.01) }
    if (ring.current) { ring.current.visible = on; const s = 0.1 + q * 0.42; ring.current.position.set(bx + 0.32, 0.19 + 3.3 * K, BZ + 0.25); ring.current.scale.set(s, s, s); (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - q) }
  })
  const squeeze = moving && p > 0.24 && p < 0.82 ? 0.5 + 0.5 * Math.sin(p * 108) : 0
  return <group position={O}>
      {/* 白瓷托盘 */}
      <RoundedBox args={[6.2, 0.14, 2.6]} radius={0.06} smoothness={3} position={[-1.1, 0.07, BZ]} castShadow receiveShadow><meshPhysicalMaterial color="#e9ebe6" roughness={0.3} clearcoat={0.6} /></RoundedBox>
      {(Object.keys(BX) as Stuff[]).map(k => <group key={k} position={[BX[k], 0.14, BZ]} scale={K}><Beaker level={3.2 + drops[k] * 0.05 / 13} color={LOOK[k].color} opacity={LOOK[k].opacity} cloudy={LOOK[k].cloudy} /></group>)}
      {(['acid', 'base'] as Kind[]).map(k => <group key={k} position={[BOT[k], 0, BOTZ]} scale={B} onClick={e => { e.stopPropagation(); onBottle(k) }}>
        <DropBottle title={k === 'acid' ? 'HCl' : 'NaOH'} sub="0.1 mol/L" bg={k === 'acid' ? '#f6d9cf' : '#cfdcf4'} out={moving && k === kind} />
        {k === kind && !moving && <mesh position-y={0.1} rotation-x={-Math.PI / 2}><ringGeometry args={[2.3, 2.6, 48]} /><meshBasicMaterial color="#7fe3d4" toneMapped={false} /></mesh>}
      </group>)}
      <group position={[MX, SH, -1.6]} rotation-y={0.06} scale={0.155}><PhMeter text={text} sub="pH" /></group>
      {/* 后面的架子：两块侧板撑一块搁板，pH 计和色带都放在上面 */}
      <RoundedBox args={[8.7, 0.14, 1.7]} radius={0.05} smoothness={3} position={[0.1, SH - 0.07, -1.6]} castShadow receiveShadow><meshStandardMaterial color="#dfe4e2" roughness={0.45} /></RoundedBox>
      {[-4.05, 4.25].map(x => <RoundedBox key={x} args={[0.14, SH - 0.14, 1.6]} radius={0.04} position={[x, (SH - 0.14) / 2, -1.6]} castShadow receiveShadow><meshStandardMaterial color="#c9d0cf" roughness={0.5} /></RoundedBox>)}
      <group ref={el} position={[bx, 0.16, 0]}><group position={[-0.28, 0.12, BZ - 0.15]} scale={0.21}><Electrode /></group></group>
      <mesh ref={cable}><bufferGeometry /><meshStandardMaterial color="#16191c" roughness={0.6} /></mesh>
      {/* pH 色带 */}
      <group position={[SX, SY, -1.35]}>
        <RoundedBox args={[SW + 0.24, 0.92, 0.16]} radius={0.07} smoothness={3} castShadow><meshStandardMaterial color="#f0f1ec" roughness={0.5} /></RoundedBox>
        <mesh position-z={0.1}><planeGeometry args={[SW, 0.77]} /><meshStandardMaterial map={tex} roughness={0.5} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.28} /></mesh>
        {[-1.7, 1.7].map(x => <mesh key={x} position={[x, (SH - SY) / 2, -0.15]} castShadow><cylinderGeometry args={[0.05, 0.05, SY - SH, 14]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
      </group>
      <group ref={needle} position={[SX, SY, -1.2]}><mesh position-y={0.5} rotation-x={Math.PI}><coneGeometry args={[0.12, 0.28, 3]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh><mesh><boxGeometry args={[0.04, 0.86, 0.03]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh></group>
      {/* 手和滴管 */}
      <group ref={hand} visible={moving} position={[BOT[kind], 0.3, BOTZ]}><group scale={B}><Dropper fill={clamp(0.75 - p * 0.6)} squeeze={squeeze} /></group><group position-y={9.5 * B} scale={0.276}><Hand /></group></group>
      <mesh ref={drop} visible={false}><sphereGeometry args={[0.06, 16, 12]} /><meshPhysicalMaterial color="#d9f0f6" roughness={0.05} clearcoat={1} /></mesh>
      <mesh ref={ring} visible={false} rotation-x={-Math.PI / 2} renderOrder={9}><ringGeometry args={[0.82, 1, 40]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} depthWrite={false} /></mesh>
    </group>
}
export default function Scene2(q: Props) {
  const { stuff, value, text } = q
  const at = (a: V3): V3 => [O[0] + a[0], O[1] + a[1], O[2] + a[2]]
  const labels: Label[] = [
    ...(Object.keys(BX) as Stuff[]).map(k => ({ id: k, at: at([BX[k], -0.02, BZ + 1.1]), ax: 0.5, className: `scene-tag ${k === stuff ? 'key' : ''}`, children: <><small className="max-lg:hidden">25 mL</small>{LOOK[k].name}</> })),
    { id: 'v', at: at([SX - SW / 2 + SW * (18 + 1084 * value / 14) / 1120, SY + 0.86, -1.2]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>pH</small>{text}</> },
    { id: 'n', at: at([MX - 0.1, SH + 1.75, -1.6]), ax: 0.5, name: true, className: 'scene-name', children: 'pH 计' },
  ]
  return <Room at="two" labels={labels}><Bench {...q} /></Room>
}
