// 拓展课的器材：训练井里的橙色提升袋（开口朝下，袋顶一只放气阀，下面吊着一只铸铁配重）；
// 减压舱里和舱外各一瓶汽水；充气站旁边给气瓶降温的冷水机（方形机箱、风扇格栅、进出两根水管，旁边一只保温水箱）。
// 只画样子：提升袋的深度和体积、汽水冒泡的多少、压缩机开没开，都由这一课传进来。
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { ForceArrow, Led, Metal, disc, lathe, shell } from '@/lab-kit'
import { BAY, COL, HALL, WELL } from './layout'
import { Bubbles, Hose, glass, once, paint, plastic, rubber } from './gear'
import { signTex } from './mats'
import { CH } from './station5'

/** 提升袋在井里的位置（x、z），深度 h 时袋口的高度 */
export const BAG_AT = { x: WELL.x - 1.6, z: WELL.z - 1.2 }
export const bagY = (h: number) => WELL.water - Math.max(0.9, h)
const BAGG = once(() => {
  // 袋子：开口朝下的灯泡形，单位大小（体积约 1），用时按体积缩放
  const p: [number, number][] = [[0.34, 0], [0.42, 0.08], [0.5, 0.3], [0.52, 0.55], [0.48, 0.78], [0.36, 0.95], [0.18, 1.04], [0, 1.06]]
  return { bag: shell(p, 0.01, { segs: 40 }), weight: disc(0.12, 0.1, { chamfer: 0.015 }) }
})

/** 提升袋：V 是袋里气体的体积（L），vent 时袋顶放气阀冒泡；下面吊着配重 */
export function LiftBag({ h, V, vent }: { h: number; V: number; vent: boolean }) {
  const G = BAGG(), k = Math.cbrt(V / 10) * 0.34, y = bagY(h)
  return <group position={[BAG_AT.x, y, BAG_AT.z]}>
    <group scale={[k, k * 1.25, k]}>
      <mesh geometry={G.bag} castShadow><meshPhysicalMaterial color="#ff7a1a" roughness={0.55} clearcoat={0.3} side={THREE.DoubleSide} /></mesh>
      {[0, 1, 2, 3].map(i => <mesh key={i} position={[Math.cos(i * Math.PI / 2) * 0.5, 0.5, Math.sin(i * Math.PI / 2) * 0.5]} rotation-y={-i * Math.PI / 2}><boxGeometry args={[0.02, 1.0, 0.06]} />{plastic('#2b2f33', 0.7)}</mesh>)}
    </group>
    {/* 袋里的气：袋口下面一层亮的气液分界面 */}
    <mesh position-y={0.02} rotation-x={-Math.PI / 2}><circleGeometry args={[0.33 * k, 32]} /><meshStandardMaterial color="#dff6ff" transparent opacity={0.5} emissive="#bfe8ff" emissiveIntensity={0.3} /></mesh>
    <mesh position-y={1.06 * k * 1.25 + 0.03}><cylinderGeometry args={[0.02, 0.024, 0.05, 16]} /><Metal kind="brass" grain="turned" /></mesh>
    {/* 吊带和配重 */}
    {[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2, r = 0.33 * k; const p0 = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), p1 = new THREE.Vector3(0, -0.55, 0), d = p1.clone().sub(p0); return <mesh key={i} position={p0.clone().add(p1).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())}><cylinderGeometry args={[0.006, 0.006, d.length(), 6]} />{plastic('#2b2f33', 0.7)}</mesh> })}
    <mesh geometry={G.weight} position-y={-0.68} castShadow><Metal kind="iron" grain="cast" /></mesh>
    <mesh position-y={-0.57}><torusGeometry args={[0.03, 0.008, 8, 16]} /><Metal kind="steel" /></mesh>
    <Bubbles at={[0, 1.06 * k * 1.25 + 0.06, 0]} on={vent} rate={18} size={0.014} rise={1.6} speed={0.8} spread={0.01} />
    <ForceArrow tip={[0.55 * k + 0.2, 0.25 + V * 0.012 + 0.3, 0]} dir={[0, 1, 0]} len={0.25 + V * 0.012} color={COL.V} thick={0.35} />
  </group>
}

// ---------- 汽水 ----------
const SODA = once(() => ({
  bottle: lathe([[0, 0], [0.028, 0], [0.032, 0.006], [0.032, 0.14], [0.026, 0.17], [0.012, 0.2], [0.011, 0.215]], { segs: 32 }),
  liquid: lathe([[0, 0.004], [0.029, 0.004], [0.029, 0.14], [0.024, 0.165], [0.012, 0.185], [0, 0.185]], { segs: 32, closed: false }),
}))
/** 一瓶汽水：open 时瓶盖拿掉；fizz 是冒泡的多少（0–1） */
export function Soda({ open, fizz }: { open: boolean; fizz: number }) {
  const G = SODA()
  return <group>
    <mesh geometry={G.bottle} renderOrder={4}>{glass(0.25, '#d8f0e0')}</mesh>
    <mesh geometry={G.liquid} renderOrder={3}><meshPhysicalMaterial color="#c58a3a" transparent opacity={0.6} roughness={0.1} depthWrite={false} /></mesh>
    <mesh position-y={0.098} renderOrder={5}><cylinderGeometry args={[0.0325, 0.0325, 0.06, 32, 1, true]} /><meshStandardMaterial color="#c8372d" roughness={0.5} side={THREE.DoubleSide} /></mesh>
    {!open && <mesh position-y={0.222}><cylinderGeometry args={[0.014, 0.014, 0.014, 20]} /><Metal kind="aluminum" grain="brushed" /></mesh>}
    <Bubbles at={[0, 0.01, 0]} on={open && fizz > 0.02} rate={4 + fizz * 90} size={0.0025} rise={0.17} speed={0.18} spread={0.018} max={160} />
    {open && fizz > 0.5 && <Bubbles at={[0, 0.2, 0]} on rate={fizz * 20} size={0.004} rise={0.05} speed={0.06} spread={0.006} max={30} color="#ffffff" />}
  </group>
}

/** 减压舱里的长凳上和舱外小桌上各一瓶汽水 */
export const SODA_AT = { inX: CH.x - 0.55, inY: CH.y - CH.r * 0.62 + 0.27, inZ: CH.z - 0.55, outX: CH.x - 0.05, outZ: CH.z + 1.45 }
export function SodaPair({ inOpen = false, outOpen = false, inFizz = 0, outFizz = 0 }: { inOpen?: boolean; outOpen?: boolean; inFizz?: number; outFizz?: number }) {
  return <group>
    <group position={[SODA_AT.inX, SODA_AT.inY, SODA_AT.inZ]}><Soda open={inOpen} fizz={inFizz} /></group>
    <group position={[SODA_AT.outX, 0, SODA_AT.outZ]}>
      <mesh position-y={0.36}><cylinderGeometry args={[0.025, 0.025, 0.72, 12]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position-y={0.01}><cylinderGeometry args={[0.2, 0.22, 0.02, 32]} /><Metal kind="steel" grain="brushed" /></mesh>
      <mesh position-y={0.735} castShadow receiveShadow><cylinderGeometry args={[0.28, 0.28, 0.03, 40]} />{paint('#e7e9e6', 0.45)}</mesh>
      <group position-y={0.75}><Soda open={outOpen} fizz={outFizz} /></group>
    </group>
  </group>
}

// ---------- 冷水机 ----------
export const CHILL_AT = { x: BAY.fill.x + 3.3, z: HALL.z0 + 1.5 }
/** 冷水机和保温水箱。on：压缩机在转；flow：热流箭头的显示 */
export function Chiller({ on = false, flow = false }: { on?: boolean; flow?: boolean }) {
  const fan = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (fan.current && on) fan.current.rotation.z += Math.min(d, 0.05) * 14 })
  return <group position={[CHILL_AT.x, 0, CHILL_AT.z]}>
    {/* 机箱：不锈钢方箱，正面风扇格栅 */}
    <RoundedBox args={[0.7, 0.8, 0.6]} radius={0.02} smoothness={2} position-y={0.48} castShadow receiveShadow><Metal kind="stainless" grain="brushed" rough={0.4} /></RoundedBox>
    <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.74, 0.08, 0.64]} />{paint('#2f3a44', 0.6)}</mesh>
    <group position={[0, 0.55, 0.302]}>
      <mesh><circleGeometry args={[0.26, 40]} /><meshStandardMaterial color="#14181b" roughness={0.8} /></mesh>
      <group ref={fan} position-z={-0.02}>{[0, 1, 2, 3, 4].map(i => <mesh key={i} rotation-z={i * 1.2566}><boxGeometry args={[0.06, 0.44, 0.01]} />{plastic('#3a4148', 0.5)}</mesh>)}</group>
      {[0.08, 0.15, 0.22, 0.26].map(r => <mesh key={r} position-z={0.004}><torusGeometry args={[r, 0.004, 6, 48]} /><Metal kind="chrome" /></mesh>)}
      {[-1, 1].map(s => <mesh key={s} position-z={0.004} rotation-z={s * Math.PI / 4}><boxGeometry args={[0.52, 0.008, 0.008]} /><Metal kind="chrome" /></mesh>)}
    </group>
    <group position={[0.2, 0.2, 0.302]}><RoundedBox args={[0.2, 0.1, 0.02]} radius={0.005} smoothness={2}>{plastic('#1d2326', 0.45)}</RoundedBox><Led text={on ? 'RUN' : 'OFF'} w={0.14} h={0.05} position-z={0.011} /></group>
    {/* 水管：一进一出，接到旁边的保温水箱 */}
    <Hose pts={[[-0.36, 0.3, 0.1], [-0.6, 0.3, 0.15], [-0.85, 0.35, 0.1]]} r={0.022} color="#2b5f93" />
    <Hose pts={[[-0.36, 0.62, 0.1], [-0.6, 0.66, 0.15], [-0.85, 0.7, 0.1]]} r={0.022} color="#c8372d" />
    <group position={[-1.0, 0, 0.05]}>
      <mesh position-y={0.5} castShadow><cylinderGeometry args={[0.3, 0.3, 1.0, 40]} />{paint('#e7e9e6', 0.4)}</mesh>
      <mesh position-y={1.01}><cylinderGeometry args={[0.31, 0.31, 0.03, 40]} /><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position={[0, 0.72, 0.302]}><planeGeometry args={[0.3, 0.1]} /><meshStandardMaterial map={signTex(['冷水'], '#2b5f93', '#eef3f6', 256, 80)} roughness={0.6} /></mesh>
    </group>
    {/* 热流：从冷水里搬走的热（蓝），压缩机做的功（黄），排到空气里的热（橙） */}
    {flow && <>
      <ForceArrow tip={[-0.38, 0.47, 0.25]} dir={[1, 0, 0]} len={0.35} color={COL.Qout} thick={0.5} />
      <ForceArrow tip={[0, 0.88, 0.1]} dir={[0, -1, 0]} len={0.28} color={COL.W} thick={0.32} />
      <ForceArrow tip={[0.45, 0.95, 0.75]} dir={[0.5, 0.45, 0.75]} len={0.55} color={COL.Qin} thick={0.62} />
    </>}
    <mesh position={[0.18, 0.92, 0.1]}><cylinderGeometry args={[0.012, 0.012, 0.1, 8]} />{rubber()}</mesh>
  </group>
}
