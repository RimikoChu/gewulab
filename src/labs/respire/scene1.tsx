// 酶和细胞呼吸 · 第 1 课的器材：化验室左格。试管架上四支装着过氧化氢溶液的试管；左边三脚架上一杯水，酒精灯在下面烧（2 号的水浴）；
// 右边两只滴瓶（氯化铁溶液、肝脏研磨液）；一只戴手套的手用镊子夹着卫生香。动作的进度从 run 里读，每帧摆位置。
import { useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AlcoholLamp, Beaker, Contact, DropBottle, Glove, Incense, TUBE, TestTube, Tripod, TubeRack, slot } from './gear'
import { bubbles, type Tube } from './physics'
import { clamp, smooth, type V3 } from './kit'
import { M } from './layout'

export const RACK: V3 = [0.02 * M, 0, 0.06 * M]           // 试管架（相对本课原点）
export const BATH: V3 = [-0.17 * M, 0, -0.01 * M]          // 三脚架和烧杯
export const DROPS: V3[] = [[0.16 * M, 0, -0.02 * M], [0.215 * M, 0, -0.035 * M]]
const PITCH = 0.034
/** 第 i 号试管在架上时的管底位置 */
export const tubeAt = (i: Tube): V3 => { const s = slot(i - 1, 4, PITCH); return [RACK[0] + s[0], RACK[1] + s[1], RACK[2] + s[2]] }
/** 2 号放进水浴后管底的位置 */
const IN_BATH: V3 = [BATH[0], (0.206 + 0.012) * M, BATH[2]]
/** 卫生香停在试管口上方时香头的位置 */
export const mouth = (i: Tube): V3 => { const p = tubeAt(i); return [p[0], p[1] + (TUBE.h + 0.012) * M, p[2]] }

export interface Run1 { heat: MutableRefObject<number>; drip: MutableRefObject<number>; splint: MutableRefObject<number> }
/** heated、dripped、splinted：哪些动作已经做完；sel：点亮的试管 */
export function Bench1({ run, heated, dripped, splinted, sel, onPick }: { run: Run1; heated: boolean; dripped: boolean; splinted: boolean; sel: Tube | null; onPick: (t: Tube) => void }) {
  const t2 = useRef<THREE.Group>(null), hand = useRef<THREE.Group>(null), drop = useRef<THREE.Group>(null), droplet = useRef<THREE.Mesh>(null)
  const flare = useRef({ v: 0 })
  useFrame(() => {
    // 2 号：从架上提起来，平移到烧杯上方，放进水里
    const h = heated ? 1 : run.heat.current
    if (t2.current) {
      const a = tubeAt(2), up = 0.2 * M, k1 = smooth(0, 0.3, h), k2 = smooth(0.3, 0.65, h), k3 = smooth(0.65, 0.9, h)
      t2.current.position.set(a[0] + (IN_BATH[0] - a[0]) * k2, a[1] + up * k1 + (IN_BATH[1] - a[1] - up) * k3, a[2] + (IN_BATH[2] - a[2]) * k2)
    }
    // 滴管：从 3.5% 氯化铁那只瓶子提起来，移到 3 号上方滴两滴，再换研磨液的滴管到 4 号
    const d = dripped ? 1 : run.drip.current
    if (drop.current) {
      const first = d < 0.5, q = first ? d * 2 : (d - 0.5) * 2, from = DROPS[first ? 0 : 1], to = mouth(first ? 3 : 4)
      const lift = smooth(0, 0.2, q) * (1 - smooth(0.8, 1, q)), go = smooth(0.15, 0.4, q) * (1 - smooth(0.7, 0.9, q))
      drop.current.visible = d > 0 && d < 1
      // 提起来 14 cm，平移到管口上方 3 cm 处
      drop.current.position.set(from[0] + (to[0] - from[0]) * go, from[1] + 0.07 * M + lift * 0.14 * M + go * ((to[1] + 0.03 * M) - (from[1] + 0.21 * M)), from[2] + (to[2] - from[2]) * go)
      if (droplet.current) { const f = clamp((q - 0.45) / 0.25) * 2 % 1; droplet.current.visible = q > 0.45 && q < 0.7; droplet.current.position.y = -0.065 * M - f * 0.08 * M }
    }
    // 卫生香：先到 3 号口上方，再到 4 号
    const s = splinted ? 1 : run.splint.current
    if (hand.current) {
      const at = s < 0.5 ? 3 : 4, q = s < 0.5 ? s * 2 : (s - 0.5) * 2, to = mouth(at as Tube), home: V3 = [0.32 * M, TUBE.h * M + 0.1 * M, 0.1 * M]
      const go = s >= 1 ? 1 : at === 3 ? smooth(0, 0.35, q) : 1
      const from = at === 3 ? home : mouth(3)
      const k = at === 3 ? go : smooth(0, 0.3, q)
      hand.current.position.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k)
      hand.current.visible = s > 0 || splinted
      flare.current.v = s >= 1 ? 1 : at === 3 ? smooth(0.4, 0.7, q) * 0.45 : 0.45 + smooth(0.3, 0.6, q) * 0.55
    }
  })
  const level = (t: Tube) => t === 1 ? 0 : t === 2 ? (heated ? bubbles(2).level : 0) : dripped ? bubbles(t).level : 0
  const tube = (t: Tube) => <TestTube no={`${t}`} bubbles={level(t)} foam={t === 4 && dripped ? 0.04 : t === 3 && dripped ? 0.006 : 0}
    color={t === 3 && dripped ? '#e6dca8' : t === 4 && dripped ? '#e3cfc0' : '#e3f0f3'} glow={sel === t ? 0.25 : 0} />
  return <group>
    {/* 三脚架、陶土网、烧杯（水浴）、酒精灯 */}
    <group position={BATH}>
      <Tripod h={0.2} r={0.055} />
      <group position-y={0.206 * M}><Beaker r={0.036} h={0.095} fill={0.8} color="#d5e8ee" opacity={0.28} /></group>
      <AlcoholLamp lit={heated || run.heat.current > 0} />
      <Contact w={0.2} d={0.2} />
    </group>
    {/* 试管架和试管 */}
    <group position={RACK}>
      <TubeRack n={4} pitch={PITCH} />
      <Contact w={0.2} d={0.1} />
    </group>
    {([1, 3, 4] as Tube[]).map(t => <group key={t} position={tubeAt(t)} onClick={e => { e.stopPropagation(); onPick(t) }}>{tube(t)}</group>)}
    <group ref={t2} position={tubeAt(2)} onClick={e => { e.stopPropagation(); onPick(2) }}>{tube(2)}</group>
    {/* 两只滴瓶 */}
    <group position={DROPS[0]}><DropBottle label="氯化铁|3.5%" liquid="#c98d2a" amber={false} /></group>
    <group position={DROPS[1]}><DropBottle label="肝脏|研磨液" liquid="#7a2f24" amber /></group>
    {/* 正在用的滴管（拿在手里） */}
    <group ref={drop} visible={false}>
      <mesh position-y={-0.02 * M}><cylinderGeometry args={[0.0028 * M, 0.0016 * M, 0.06 * M, 12]} /><meshPhysicalMaterial color="#cfe0e4" transparent opacity={0.35} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position-y={0.018 * M}><capsuleGeometry args={[0.0075 * M, 0.014 * M, 6, 16]} /><meshPhysicalMaterial color="#1f2224" roughness={0.45} clearcoat={0.4} /></mesh>
      <mesh ref={droplet}><sphereGeometry args={[0.0022 * M, 10, 8]} /><meshPhysicalMaterial color="#b87a3a" roughness={0.1} clearcoat={1} /></mesh>
      <group position={[0, 0.035 * M, -0.006 * M]}><Glove /></group>
    </group>
    {/* 卫生香和拿着它的手 */}
    <group ref={hand} visible={false} rotation-z={-0.95}>
      <IncenseRef flare={flare} />
      <group position={[0, 0.24 * M, -0.006 * M]}><Glove /></group>
    </group>
  </group>
}
function IncenseRef({ flare }: { flare: MutableRefObject<{ v: number }> }) {
  const tip = useRef<THREE.Mesh>(null), fl = useRef<THREE.Mesh>(null), light = useRef<THREE.PointLight>(null)
  useFrame(st => {
    const v = flare.current.v, t = st.clock.elapsedTime, big = Math.max(0, (v - 0.3) / 0.7)
    if (tip.current) (tip.current.material as THREE.MeshBasicMaterial).color.setRGB(1.2 + v * 2.2, 0.35 + v * 0.8, 0.1)
    if (fl.current) fl.current.scale.set(0.0035 * M * big + 1e-4, 0.013 * M * big * (1 + Math.sin(t * 14) * 0.15) + 1e-4, 0.0035 * M * big + 1e-4)
    if (light.current) light.current.intensity = 0.2 + v * 1.8
  })
  return <group>
    <Incense lit={0} flare={0} />
    <mesh ref={tip}><sphereGeometry args={[0.0024 * M, 10, 8]} /><meshBasicMaterial color="#ff5a1a" toneMapped={false} /></mesh>
    <mesh ref={fl} position={[0.004 * M, 0.002 * M, 0]} rotation-z={0.95}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color="#ffb347" transparent opacity={0.7} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    <pointLight ref={light} intensity={0.2} distance={1.4} decay={2} color="#ff8a3c" />
  </group>
}
